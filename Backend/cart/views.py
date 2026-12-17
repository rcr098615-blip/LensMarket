from django.db import transaction
from django.db.models import Prefetch
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from accounts.permissions import IsActiveCustomer
from cart.models import Cart, CartItem
from cart.serializers import CartSerializer, AddCartItemSerializer,UpdateCartItemSerializer
from catalog.models import ProductVariant


class CartDetailView(APIView):

    permission_classes = [IsActiveCustomer]

    def get(self, request):

        cart, created = Cart.objects.get_or_create(
            user=request.user
        )

        cart = Cart.objects.prefetch_related(
            Prefetch(
                "items",
                queryset=CartItem.objects.select_related(
                    "variant",
                    "variant__product"
                )
            )
        ).get(pk=cart.pk)

        serializer = CartSerializer(cart)

        return Response(serializer.data)


class CartItemCreateView(APIView):
    permission_classes = [IsActiveCustomer]

    def post(self, request):
        serializer = AddCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        variant_id = serializer.validated_data["variant_id"]
        quantity = serializer.validated_data["quantity"]

        with transaction.atomic():

        # 1. Lock the customer's cart first.
            cart, _ = Cart.objects.get_or_create(
            user=request.user
        )

            cart = Cart.objects.select_for_update().get(
            pk=cart.pk
        )

        # 2. Lock the variant after locking the cart.
            try:
                variant = ProductVariant.objects.select_for_update().select_related(
                "product",
                "product__category"
            ).get(pk=variant_id)

            except ProductVariant.DoesNotExist:
                raise ValidationError({
                "variant_id": "Selected product variant does not exist."
            })

            product = variant.product

        # 3. Recheck product availability.
            if (
            not variant.is_active
            or not product.is_active
            or not product.is_published
            or product.deleted_at is not None
            or product.category.deleted_at is not None
        ):
                raise ValidationError({
                "variant_id": "This product is currently unavailable."
            })

        # 4. Find an existing cart item.
            cart_item = CartItem.objects.select_for_update().filter(
            cart=cart,
            variant=variant
        ).first()

            existing_quantity = cart_item.quantity if cart_item else 0
            new_quantity = existing_quantity + quantity

        # 5. Check combined quantity against current stock.
            if new_quantity > variant.stock:
                raise ValidationError({
                "quantity": (
                    f"Only {variant.stock} unit(s) are currently available. "
                    f"You already have {existing_quantity} in your cart."
                )
            })

        # 6. Update existing item or create a new one.
            if cart_item:
                cart_item.quantity = new_quantity
                cart_item.save(update_fields=["quantity"])
            else:
                CartItem.objects.create(
                cart=cart,
                variant=variant,
                quantity=quantity
            )

            cart.save(update_fields=["updated_at"])

        # 7. Fetch the updated cart.
            cart = Cart.objects.prefetch_related(
            Prefetch(
                "items",
                queryset=CartItem.objects.select_related(
                    "variant",
                    "variant__product"
                )
            )
        ).get(pk=cart.pk)

        return Response(CartSerializer(cart).data,status=status.HTTP_201_CREATED)


class CartItemDetailView(APIView):
    permission_classes = [IsActiveCustomer]

    def patch(self, request, item_id):
        serializer = UpdateCartItemSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_quantity = serializer.validated_data["quantity"]

        with transaction.atomic():

        # 1. Find the customer's cart item.
            item_reference = CartItem.objects.filter(
            pk=item_id,
            cart__user=request.user
        ).values("variant_id", "cart_id").first()

            if item_reference is None:
                raise NotFound("Cart item not found.")

        # 2. Lock the customer's cart first.
            cart = Cart.objects.select_for_update().filter(
            pk=item_reference["cart_id"],
            user=request.user
        ).first()

            if cart is None:
                raise NotFound("Cart item not found.")

        # 3. Lock the variant.
            variant = ProductVariant.objects.select_for_update().select_related(
            "product",
            "product__category"
        ).get(pk=item_reference["variant_id"])

        # 4. Lock the cart item.
            cart_item = CartItem.objects.select_for_update().filter(
            pk=item_id,
            cart=cart
        ).first()

            if cart_item is None:
                raise NotFound("Cart item not found.")

            product = variant.product

            if (
            not variant.is_active
            or not product.is_active
            or not product.is_published
            or product.deleted_at is not None
            or product.category.deleted_at is not None
        ):
                raise ValidationError({
                "variant_id": "This product is currently unavailable."
            })

            if new_quantity > variant.stock:
                raise ValidationError({
                "quantity": (
                    f"Only {variant.stock} unit(s) are currently available."
                )
            })

        # 5. Update the quantity.
            cart_item.quantity = new_quantity
            cart_item.save(update_fields=["quantity"])

            cart.save(update_fields=["updated_at"])

        # 6. Fetch the updated cart.
            cart = Cart.objects.prefetch_related(
            Prefetch(
                "items",
                queryset=CartItem.objects.select_related(
                    "variant",
                    "variant__product"
                )
            )
        ).get(pk=cart.pk)

        return Response(CartSerializer(cart).data)


    def delete(self, request, item_id):
        with transaction.atomic():

        # 1. Find the cart reference.
            item_reference = CartItem.objects.filter(
            pk=item_id,
            cart__user=request.user
        ).values("cart_id").first()

            if item_reference is None:
                raise NotFound("Cart item not found.")

        # 2. Lock the customer's cart first.
            cart = Cart.objects.select_for_update().filter(
            pk=item_reference["cart_id"],
            user=request.user
        ).first()

            if cart is None:
                raise NotFound("Cart item not found.")

        # 3. Lock the cart item.
            cart_item = CartItem.objects.select_for_update().filter(
            pk=item_id,
            cart=cart
        ).first()

            if cart_item is None:
                raise NotFound("Cart item not found.")

        # 4. Delete the item.
            cart_item.delete()

            cart.save(update_fields=["updated_at"])

        # 5. Fetch the updated cart.
            cart = Cart.objects.prefetch_related(
            Prefetch(
                "items",
                queryset=CartItem.objects.select_related(
                    "variant",
                    "variant__product"
                )
            )
        ).get(pk=cart.pk)

        return Response(CartSerializer(cart).data)