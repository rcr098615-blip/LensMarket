from django.db import transaction
from django.db.models import CharField, Prefetch, Value
from django.db.models.functions import Cast, Replace
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsActiveCustomer
from catalog.models import ProductVariant
from cart.models import Cart, CartItem
from cart.serializers import CartSerializer
from orders.models import Order, OrderItem, OrderStatusHistory
from decimal import Decimal
from orders.serializers import (
    PlaceOrderSerializer,
    OrderHistorySerializer,
    CancelOrderSerializer,
    AdminOrderDetailSerializer,
    AdminOrderStatusSerializer,
    ReturnRequestSerializer,
    AdminReturnReviewSerializer,
    AdminReturnReceiptSerializer,
    AdminOrderListSerializer,
    AdminRefundProcessSerializer,
    OrderDetailSerializer,
    AdminReturnRequestListSerializer,
)
from rest_framework.exceptions import NotFound
from django.utils import timezone
from rest_framework import generics
from rest_framework.filters import SearchFilter
from accounts.permissions import IsLensMarketAdmin
from accounts.pagination import AdminCustomerPagination
from orders.services import process_direct_refund
from wallet.services import (
    credit_wallet,
    debit_wallet,
    refund_wallet_for_order_cancellation,
)
from orders.email_service import send_order_confirmation_email
from orders.email_service import (
    send_order_confirmation_email,
    send_order_status_email,
)

from django.http import FileResponse
from django.shortcuts import get_object_or_404

from orders.invoice import generate_order_invoice_pdf






class CheckoutPreviewView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        cart, _ = Cart.objects.get_or_create(user=request.user)

        cart = Cart.objects.prefetch_related(
            Prefetch(
                "items",
                queryset=CartItem.objects.select_related(
                    "variant",
                    "variant__product",
                    "variant__product__category"
                )
            )
        ).get(pk=cart.pk)

        cart_items = list(cart.items.all())
        issues = []

        if not cart_items:
            issues.append({
                "code": "empty_cart",
                "message": "Your cart is empty."
            })

        for item in cart_items:
            variant = item.variant
            product = variant.product
            category = product.category

            if (
                not variant.is_active
                or not product.is_active
                or not product.is_published
                or product.deleted_at is not None
                or category.deleted_at is not None
            ):
                issues.append({
                    "cart_item_id": item.id,
                    "variant_id": variant.id,
                    "code": "unavailable",
                    "message": f"{product.name} is currently unavailable."
                })
                continue

            if item.quantity > variant.stock:
                issues.append({
                    "cart_item_id": item.id,
                    "variant_id": variant.id,
                    "code": "insufficient_stock",
                    "requested_quantity": item.quantity,
                    "available_stock": variant.stock,
                    "message": (
                        f"Only {variant.stock} unit(s) of "
                        f"{product.name} are available."
                    )
                })

        return Response({
            "cart": CartSerializer(cart).data,
            "can_checkout": bool(cart_items) and not issues,
            "issues": issues
        })


class PlaceOrderView(APIView):
    permission_classes = [IsActiveCustomer]

    def post(self, request):
        serializer = PlaceOrderSerializer(
            data=request.data,
            context={"request": request}
        )
        serializer.is_valid(raise_exception=True)

        address = serializer.validated_data["address"]
        payment_method = serializer.validated_data["payment_method"]

        with transaction.atomic():

            # 1. Lock the customer's cart first.
            cart = Cart.objects.select_for_update().filter(
                user=request.user
            ).first()

            if cart is None:
                raise ValidationError({
                    "cart": "Your cart is empty."
                })

            # 2. Read variant IDs.
            variant_ids = list(
                CartItem.objects.filter(
                    cart=cart
                ).order_by("variant_id").values_list(
                    "variant_id",
                    flat=True
                )
            )

            if not variant_ids:
                raise ValidationError({
                    "cart": "Your cart is empty."
                })

            # 3. Lock variants in ascending ID order.
            locked_variants = list(
                ProductVariant.objects.select_for_update().filter(
                    pk__in=variant_ids
                ).order_by("pk")
            )

            variants_by_id = {
                variant.pk: variant
                for variant in locked_variants
            }

            # 3.1 Verify every variant was found.
            if len(variants_by_id) != len(set(variant_ids)):
                raise ValidationError({
                    "cart": (
                        "One or more products are no longer available. "
                        "Please refresh your cart."
                    )
                })

            # 4. Lock cart items.
            cart_items = list(
                CartItem.objects.select_for_update().filter(
                    cart=cart
                ).order_by("variant_id")
            )

            # Validate availability and calculate the current subtotal.
            subtotal = Decimal("0.00")

            for item in cart_items:
                variant = variants_by_id[item.variant_id]
                product = variant.product

                if (
                    not variant.is_active
                    or not product.is_active
                    or not product.is_published
                    or product.deleted_at is not None
                    or product.category.deleted_at is not None
                ):
                    raise ValidationError({
                        "product": f"{product.name} is currently unavailable."
                    })

                if item.quantity > variant.stock:
                    raise ValidationError({
                        "stock": (
                            f"Only {variant.stock} unit(s) of "
                            f"{product.name} are available."
                        )
                    })

                subtotal += variant.price * item.quantity

            # Calculate order total.
            discount = Decimal("0.00")
            shipping_fee = Decimal("0.00")
            total = subtotal - discount + shipping_fee

            # Create the order with an address snapshot.
            order = Order.objects.create(
                user=request.user,
                payment_method=payment_method,

                recipient_name=address.recipient_name,
                phone=address.phone,
                address_line1=address.address_line1,
                address_line2=address.address_line2,
                area=address.area,
                landmark=address.landmark,
                city=address.city,
                district=address.district,
                state=address.state,
                postal_code=address.postal_code,
                country=address.country,

                subtotal=subtotal,
                discount_amount=discount,
                shipping_fee=shipping_fee,
                total_amount=total,
            )

            # Record the initial order status.
            OrderStatusHistory.objects.create(
                order=order,
                previous_status=None,
                status=order.status,
                changed_by=request.user,
                note="Order placed successfully.",
            )

            created_items = []

            # Create order items and deduct stock.
            for item in cart_items:
                variant = variants_by_id[item.variant_id]
                product = variant.product

                order_item = OrderItem.objects.create(
                    order=order,
                    variant=variant,
                    product_name=product.name,
                    brand=product.brand,
                    variant_name=variant.name,
                    sku=variant.sku,
                    condition=variant.condition,
                    condition_grade=variant.condition_grade,
                    unit_price=variant.price,
                    quantity=item.quantity,
                )

                created_items.append(order_item)

                variant.stock -= item.quantity
                variant.save(update_fields=["stock", "updated_at"])

            # Process wallet payment within the checkout transaction.
            if payment_method == Order.PaymentMethod.WALLET:
                _, _, order = debit_wallet(
                    user=request.user,
                    order=order
                )
            # Clear the cart only after order creation succeeds.
            CartItem.objects.filter(cart=cart).delete()

            cart.save(update_fields=["updated_at"])

            # Send confirmation only after the order commits.
            transaction.on_commit(
                lambda order_id=order.pk: send_order_confirmation_email(order_id)
            )

        return Response({
            "order_id": order.id,
            "order_number": str(order.order_number),
            "status": order.status,
            "payment_method": order.payment_method,
            "payment_status": order.payment_status,
            "subtotal": format(order.subtotal, ".2f"),
            "discount_amount": format(order.discount_amount, ".2f"),
            "shipping_fee": format(order.shipping_fee, ".2f"),
            "total_amount": format(order.total_amount, ".2f"),
            "items": [
                {
                    "product_name": item.product_name,
                    "variant_name": item.variant_name,
                    "sku": item.sku,
                    "quantity": item.quantity,
                    "unit_price": format(item.unit_price, ".2f"),
                    "line_total": format(
                        item.unit_price * item.quantity, ".2f"
                    ),
                }
                for item in created_items
            ],
        }, status=status.HTTP_201_CREATED)


class OrderHistoryView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        orders = Order.objects.filter(
            user=request.user
        ).prefetch_related(
            "items"
        )

        serializer = OrderHistorySerializer(
            orders,
            many=True
        )

        return Response(serializer.data)


class OrderDetailView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request, order_id):

        order = Order.objects.filter(
            pk=order_id,
            user=request.user
        ).prefetch_related(
            "items",
            "status_history"
        ).first()

        if order is None:
            raise NotFound("Order not found.")

        serializer = OrderDetailSerializer(order)

        return Response(serializer.data)


class OrderInvoiceView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request, order_id):

        # Only retrieve an order owned by the authenticated customer.
        order = get_object_or_404(
            Order.objects.select_related("user").prefetch_related("items"),
            pk=order_id,
            user=request.user,
        )

        # Generate the invoice in memory.
        pdf_buffer = generate_order_invoice_pdf(order)

        filename = (
            f"LensMarket-Invoice-{order.order_number}.pdf"
        )

        response = FileResponse(
            pdf_buffer,
            as_attachment=True,
            filename=filename,
            content_type="application/pdf",
        )

        # Prevent private invoices from being cached publicly.
        response["Cache-Control"] = "private, no-store"
        response["X-Content-Type-Options"] = "nosniff"

        return response

    
class OrderCancelView(APIView):
    permission_classes = [IsActiveCustomer]

    def post(self, request, order_id):
        serializer = CancelOrderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data["reason"]

        with transaction.atomic():

            # 1. Find and lock the customer's order.
            order = Order.objects.select_for_update().filter(
                pk=order_id,
                user=request.user
            ).first()

            if order is None:
                raise NotFound("Order not found.")

            old_status = order.status

            # 2. Only allow cancellation before shipping.
            if order.status not in (
                Order.Status.PENDING,
                Order.Status.CONFIRMED,
            ):
                raise ValidationError({
                    "status": "This order can no longer be cancelled."
                })

            # 3. Lock the order items.
            order_items = list(
                OrderItem.objects.select_for_update().filter(
                    order=order
                ).order_by("variant_id")
            )

            if not order_items:
                raise ValidationError({
                    "order": "This order has no items to cancel."
                })

            if any(
                item.status != OrderItem.Status.ACTIVE
                for item in order_items
            ):
                raise ValidationError({
                    "order": "This order contains items that cannot be cancelled together."
                })

            # 4. Lock variants in ascending ID order.
            variant_ids = {
                item.variant_id for item in order_items
            }

            variants = ProductVariant.objects.select_for_update().filter(
                pk__in=variant_ids
            ).order_by("pk")

            variants_by_id = {
                variant.pk: variant for variant in variants
            }

            if len(variants_by_id) != len(variant_ids):
                raise ValidationError({
                    "order": "One or more product variants could not be found."
                })

            # 5. Restore stock and cancel individual items.
            for item in order_items:
                variant = variants_by_id[item.variant_id]

                variant.stock += item.quantity
                variant.save(update_fields=[
                    "stock",
                    "updated_at"
                ])

                item.status = OrderItem.Status.CANCELLED
                item.cancellation_reason = reason
                item.cancelled_at = timezone.now()

                item.save(update_fields=[
                    "status",
                    "cancellation_reason",
                    "cancelled_at",
                    "updated_at"
                ])

            # 6. Process a full wallet refund when applicable.
            if order.payment_method == Order.PaymentMethod.WALLET:

                if order.payment_status != Order.PaymentStatus.PAID:
                    raise ValidationError({
                        "payment_status": (
                            "This wallet order is not marked as paid. "
                            "Please contact support before cancelling."
                        )
                    })

                refund_wallet_for_order_cancellation(
                    user=request.user,
                    order=order
                )

            # 7. Cancel the overall order.
            order.status = Order.Status.CANCELLED

            order.save(update_fields=[
                "status",
                "updated_at"
            ])

            # 8. Record customer cancellation.
            OrderStatusHistory.objects.create(
                order=order,
                previous_status=old_status,
                status=Order.Status.CANCELLED,
                changed_by=request.user,
                note=f"Order cancelled by customer. Reason: {reason}"
            )

            # 8. Notify the customer after successful commit.
            transaction.on_commit(
                lambda order_id=order.pk,
                previous_status=old_status,
                current_status=Order.Status.CANCELLED:
                send_order_status_email(
                    order_id,
                    previous_status,
                    current_status
                )
            )

        # 9. Fetch updated order details, including status history.
        order = Order.objects.prefetch_related(
            "items",
            "status_history"
        ).get(pk=order.pk)

        return Response(OrderDetailSerializer(order).data)



class AdminOrderListView(generics.ListAPIView):

    serializer_class = AdminOrderListSerializer
    permission_classes = [IsLensMarketAdmin]

    pagination_class = AdminCustomerPagination

    filter_backends = [SearchFilter]

    search_fields = [
        "user__first_name",
        "user__last_name",
        "user__email",
    ]

    def get_queryset(self):

        queryset = Order.objects.select_related(
            "user"
        ).order_by("-created_at", "-id")

        order_status = self.request.query_params.get("status")

        if order_status:
            if order_status not in Order.Status.values:
                raise ValidationError({
                    "status": "Invalid order status."
                })

            queryset = queryset.filter(status=order_status)

        order_number = self.request.query_params.get("order_number")

        if order_number is not None:
            search_term = order_number.strip().replace("-", "")

            if not search_term:
                raise ValidationError({
                    "order_number": "Enter an order number to search."
                })

            queryset = queryset.annotate(
                order_number_text=Replace(
                    Cast(
                        "order_number",
                        output_field=CharField(),
                    ),
                    Value("-"),
                    Value(""),
                )
            ).filter(
                order_number_text__icontains=search_term
            )

        return queryset


class AdminReturnRequestListView(generics.ListAPIView):

    serializer_class = AdminReturnRequestListSerializer
    permission_classes = [IsLensMarketAdmin]
    pagination_class = AdminCustomerPagination

    def get_queryset(self):

        return OrderItem.objects.select_related(
            "order",
            "order__user"
        ).filter(
            status=OrderItem.Status.RETURN_REQUESTED
        ).order_by(
            "-return_requested_at",
            "-id"
        )

class AdminOrderDetailView(APIView):
    permission_classes = [IsLensMarketAdmin]

    def get(self, request, order_id):

        order = Order.objects.select_related(
            "user"
        ).prefetch_related(
            "items",
            "status_history"
        ).filter(
            pk=order_id
        ).first()

        if order is None:
            raise NotFound("Order not found.")

        serializer = AdminOrderDetailSerializer(order)

        return Response(serializer.data)




class AdminOrderStatusView(APIView):
    permission_classes = [IsLensMarketAdmin]

    def patch(self, request, order_id):

        with transaction.atomic():

            # 1. Lock the order.
            order = Order.objects.select_for_update().filter(
                pk=order_id
            ).first()

            if order is None:
                raise NotFound("Order not found.")

            # 2. Capture the previous status.
            old_status = order.status

            # 3. Validate the requested transition.
            serializer = AdminOrderStatusSerializer(
                order,
                data=request.data
            )

            serializer.is_valid(raise_exception=True)

            # 4. Save the new status.
            updated_order = serializer.save()
            new_status = updated_order.status

            # 5. Record the transition only when the status changes.
            if old_status != new_status:

                old_display = dict(Order.Status.choices).get(
                    old_status,
                    old_status
                )

                new_display = updated_order.get_status_display()

                OrderStatusHistory.objects.create(
                    order=updated_order,
                    previous_status=old_status,
                    status=new_status,
                    changed_by=request.user,
                    note=(
                        f"Order status changed from "
                        f"{old_display} to {new_display}."
                    )
                )

                # 6. Send notification after transaction commits.
                transaction.on_commit(
                    lambda order_id=updated_order.pk,
                    previous_status=old_status,
                    current_status=new_status:
                    send_order_status_email(
                        order_id,
                        previous_status,
                        current_status
                    )
                )

        # 7. Return updated order details.
        updated_order = Order.objects.select_related(
            "user"
        ).prefetch_related(
            "items"
        ).get(pk=updated_order.pk)

        return Response(
            AdminOrderDetailSerializer(updated_order).data
        )



class ReturnRequestView(APIView):
    permission_classes = [IsActiveCustomer]

    def post(self, request, item_id):

        serializer = ReturnRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reason = serializer.validated_data["reason"]

        with transaction.atomic():

            # 1. Find the customer's order item.
            item_reference = OrderItem.objects.filter(
                pk=item_id,
                order__user=request.user
            ).values("order_id").first()

            if item_reference is None:
                raise NotFound("Order item not found.")

            # 2. Lock the order first.
            order = Order.objects.select_for_update().filter(
                pk=item_reference["order_id"],
                user=request.user
            ).first()

            if order is None:
                raise NotFound("Order not found.")

            # 3. Lock the individual order item.
            order_item = OrderItem.objects.select_for_update().filter(
                pk=item_id,
                order=order
            ).first()

            if order_item is None:
                raise NotFound("Order item not found.")

            # 4. Only delivered orders can be returned.
            if order.status != Order.Status.DELIVERED:
                raise ValidationError({
                    "order": "Only delivered orders can be returned."
                })

            # 5. Prevent duplicate or invalid return requests.
            if order_item.status != OrderItem.Status.ACTIVE:
                raise ValidationError({
                    "status": "This item is not eligible for a return request."
                })

            # 6. Record the return request.
            order_item.status = OrderItem.Status.RETURN_REQUESTED
            order_item.return_reason = reason
            order_item.return_requested_at = timezone.now()

            order_item.save(update_fields=[
                "status",
                "return_reason",
                "return_requested_at",
                "updated_at"
            ])

        order = Order.objects.prefetch_related("items").get(pk=order.pk)

        return Response(OrderHistorySerializer(order).data)


class AdminReturnReviewView(APIView):
    permission_classes = [IsLensMarketAdmin]

    def patch(self, request, item_id):

        with transaction.atomic():

            # 1. Find the order containing this item.
            item_reference = OrderItem.objects.filter(
                pk=item_id
            ).values("order_id").first()

            if item_reference is None:
                raise NotFound("Order item not found.")

            # 2. Lock the parent order first.
            order = Order.objects.select_for_update().filter(
                pk=item_reference["order_id"]
            ).first()

            if order is None:
                raise NotFound("Order not found.")

            # 3. Lock the individual order item.
            order_item = OrderItem.objects.select_for_update().filter(
                pk=item_id,
                order=order
            ).first()

            if order_item is None:
                raise NotFound("Order item not found.")

            # 4. Validate and save the admin decision.
            serializer = AdminReturnReviewSerializer(
                order_item,
                data=request.data
            )

            serializer.is_valid(raise_exception=True)
            serializer.save()

        return Response({
            "order_id": order.id,
            "order_item_id": order_item.id,
            "decision": order_item.status,
            "admin_return_note": order_item.admin_return_note,
            "return_reviewed_at": order_item.return_reviewed_at,
        })


class AdminReturnReceiptView(APIView):
    permission_classes = [IsLensMarketAdmin]

    def post(self, request, item_id):

        with transaction.atomic():

            # 1. Find the order containing this item.
            item_reference = OrderItem.objects.filter(
                pk=item_id
            ).values("order_id", "variant_id").first()

            if item_reference is None:
                raise NotFound("Order item not found.")

            # 2. Lock the parent order.
            order = Order.objects.select_for_update().filter(
                pk=item_reference["order_id"]
            ).first()

            if order is None:
                raise NotFound("Order not found.")

            # 3. Lock the order item.
            order_item = OrderItem.objects.select_for_update().filter(
                pk=item_id,
                order=order
            ).first()

            if order_item is None:
                raise NotFound("Order item not found.")

            # 4. Validate the inspection details.
            serializer = AdminReturnReceiptSerializer(
                order_item,
                data=request.data
            )

            serializer.is_valid(raise_exception=True)

            is_resalable = serializer.validated_data["is_resalable"]
            inspection_note = serializer.validated_data["inspection_note"]

            # 5. Restore stock only if the product is resalable.
            stock_restored = False

            if is_resalable:

                variant = ProductVariant.objects.select_for_update().filter(
                    pk=order_item.variant_id
                ).first()

                if variant is None:
                    raise ValidationError({
                        "variant": "Product variant could not be found."
                    })

                variant.stock += order_item.quantity

                variant.save(update_fields=[
                    "stock",
                    "updated_at"
                ])

                stock_restored = True

            # 6. Record physical receipt and inspection.
            order_item.status = OrderItem.Status.RETURNED
            order_item.return_received_at = timezone.now()
            order_item.return_is_resalable = is_resalable
            order_item.return_inspection_note = inspection_note

            order_item.save(update_fields=[
                "status",
                "return_received_at",
                "return_is_resalable",
                "return_inspection_note",
                "updated_at"
            ])

        return Response({
            "order_id": order.id,
            "order_item_id": order_item.id,
            "status": order_item.status,
            "return_received_at": order_item.return_received_at,
            "return_is_resalable": order_item.return_is_resalable,
            "return_inspection_note": order_item.return_inspection_note,
            "stock_restored": stock_restored,
        })


class AdminRefundProcessView(APIView):
    permission_classes = [IsLensMarketAdmin]

    def post(self, request, item_id):

        # 1. Validate incoming refund details.
        serializer = AdminRefundProcessSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        refund_method = serializer.validated_data["refund_method"]
        refund_amount = serializer.validated_data["refund_amount"]
        refund_reference = serializer.validated_data["refund_reference"]

        # 2. Find the order containing this item.
        item_reference = OrderItem.objects.filter(
            pk=item_id
        ).values("order_id").first()

        if item_reference is None:
            raise NotFound("Order item not found.")

        # 3. Retrieve the order and its customer.
        order = Order.objects.select_related("user").filter(
            pk=item_reference["order_id"]
        ).first()

        if order is None:
            raise NotFound("Order not found.")

        # 4. Retrieve the order item.
        order_item = OrderItem.objects.filter(
            pk=item_id,
            order=order
        ).first()

        if order_item is None:
            raise NotFound("Order item not found.")

        # 5. Process the selected refund method.
        wallet = None
        wallet_transaction = None

        if refund_method == OrderItem.RefundMethod.WALLET:

            wallet, wallet_transaction, updated_item, updated_order = credit_wallet(
                user=order.user,
                amount=refund_amount,
                order=order,
                order_item=order_item
            )

        else:

            updated_item, updated_order = process_direct_refund(
                user=order.user,
                amount=refund_amount,
                order=order,
                order_item=order_item,
                refund_reference=refund_reference
            )

        # 6. Prepare the response.
        response_data = {
            "order_id": updated_order.id,
            "order_item_id": updated_item.id,
            "status": updated_item.status,
            "refund_method": updated_item.refund_method,
            "refund_amount": format(
                updated_item.refund_amount, ".2f"
            ),
            "refund_processed_at": updated_item.refund_processed_at,
            "refund_reference": updated_item.refund_reference,
            "payment_status": updated_order.payment_status,
        }

        if wallet is not None:
            response_data["wallet_balance"] = format(
                wallet.balance, ".2f"
            )
            response_data["wallet_transaction_reference"] = str(
                wallet_transaction.reference
            )

        return Response(
            response_data,
            status=status.HTTP_200_OK
        )