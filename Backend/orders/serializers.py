from rest_framework import serializers
from accounts.models import Address
from orders.models import Order, OrderItem,OrderStatusHistory
from django.utils import timezone
from decimal import Decimal


class PlaceOrderSerializer(serializers.Serializer):

    address_id = serializers.PrimaryKeyRelatedField(
        source="address",
        queryset=Address.objects.none()
    )

    payment_method = serializers.ChoiceField(
        choices=Order.PaymentMethod.choices
    )

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)

        request = self.context.get("request")

        if request and request.user.is_authenticated:
            self.fields["address_id"].queryset = Address.objects.filter(
                user=request.user
            )


    def validate_payment_method(self, value):

        allowed_methods = [
        Order.PaymentMethod.COD,
        Order.PaymentMethod.WALLET,
        ]

        if value not in allowed_methods:
            raise serializers.ValidationError(
            "Only Cash on Delivery and LensMarket Wallet are currently available."
        )

        return value


class OrderItemHistorySerializer(serializers.ModelSerializer):

    line_total = serializers.SerializerMethodField()

    def get_line_total(self, obj):
        return format(obj.unit_price * obj.quantity, ".2f")

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product_name",
            "brand",
            "variant_name",
            "sku",
            "condition",
            "condition_grade",
            "unit_price",
            "quantity",
            "line_total",
            "status",
        ]


class AdminOrderItemDetailSerializer(OrderItemHistorySerializer):

    class Meta(OrderItemHistorySerializer.Meta):
        fields = OrderItemHistorySerializer.Meta.fields + [
            "return_reason",
            "return_requested_at",
            "return_reviewed_at",
            "admin_return_note",
            "return_received_at",
            "return_inspection_note",
            "return_is_resalable",
            "refund_amount",
            "refund_method",
            "refund_processed_at",
            "refund_reference",
        ]


class OrderHistorySerializer(serializers.ModelSerializer):

    items = OrderItemHistorySerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "status",
            "payment_method",
            "payment_status",
            "subtotal",
            "discount_amount",
            "shipping_fee",
            "total_amount",
            "created_at",
            "items",
        ]


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = [
            "id",
            "previous_status",
            "status",
            "note",
            "created_at",
        ]
        read_only_fields = fields

class OrderDetailSerializer(OrderHistorySerializer):
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)
    class Meta(OrderHistorySerializer.Meta):
        fields = OrderHistorySerializer.Meta.fields + [
            "recipient_name",
            "phone",
            "address_line1",
            "address_line2",
            "area",
            "landmark",
            "city",
            "district",
            "state",
            "postal_code",
            "country",
            "status_history",
        ]


class CancelOrderSerializer(serializers.Serializer):

    reason = serializers.CharField(
        max_length=500,
        trim_whitespace=True
    )

class AdminOrderListSerializer(serializers.ModelSerializer):

    customer_name = serializers.SerializerMethodField()

    customer_email = serializers.EmailField(
        source="user.email",
        read_only=True
    )

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_email",
            "status",
            "payment_method",
            "payment_status",
            "total_amount",
            "created_at",
        ]

    def get_customer_name(self, obj):
        full_name = obj.user.get_full_name().strip()

        return full_name or obj.user.email


class AdminReturnRequestListSerializer(serializers.ModelSerializer):

    order_id = serializers.IntegerField(
        source="order.id",
        read_only=True
    )

    order_number = serializers.UUIDField(
        source="order.order_number",
        read_only=True
    )

    customer_name = serializers.SerializerMethodField()

    customer_email = serializers.EmailField(
        source="order.user.email",
        read_only=True
    )

    line_total = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = [
            "id",
            "order_id",
            "order_number",
            "customer_name",
            "customer_email",
            "product_name",
            "brand",
            "variant_name",
            "sku",
            "quantity",
            "unit_price",
            "line_total",
            "status",
            "return_reason",
            "return_requested_at",
            "admin_return_note",
            "return_reviewed_at",
        ]

    def get_customer_name(self, obj):
        full_name = obj.order.user.get_full_name().strip()
        return full_name or obj.order.user.email

    def get_line_total(self, obj):
        return format(
            obj.unit_price * obj.quantity,
            ".2f"
        )



class AdminOrderDetailSerializer(serializers.ModelSerializer):

    customer_name = serializers.SerializerMethodField()

    customer_email = serializers.EmailField(
        source="user.email",
        read_only=True
    )

    items = AdminOrderItemDetailSerializer(
        many=True,
        read_only=True
    )

    status_history = OrderStatusHistorySerializer(
    many=True,
    read_only=True
    )

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "customer_name",
            "customer_email",
            "status",
            "payment_method",
            "payment_status",
            "recipient_name",
            "phone",
            "address_line1",
            "address_line2",
            "area",
            "landmark",
            "city",
            "district",
            "state",
            "postal_code",
            "country",
            "subtotal",
            "discount_amount",
            "shipping_fee",
            "total_amount",
            "created_at",
            "items",
            "status_history",
        ]

    def get_customer_name(self, obj):
        full_name = obj.user.get_full_name().strip()
        return full_name or obj.user.email

class AdminOrderStatusSerializer(serializers.Serializer):

    status = serializers.ChoiceField(
        choices=Order.Status.choices
    )
    cod_cash_collected = serializers.BooleanField(
    required=False,
    default=False,
    write_only=True
    )

    def validate_status(self, value):

        allowed_transitions = {
            Order.Status.PENDING: [
                Order.Status.CONFIRMED
            ],
            Order.Status.CONFIRMED: [
                Order.Status.SHIPPED
            ],
            Order.Status.SHIPPED: [
                Order.Status.OUT_FOR_DELIVERY
            ],
            Order.Status.OUT_FOR_DELIVERY: [
                Order.Status.DELIVERED
            ],
        }

        current_status = self.instance.status

        if value not in allowed_transitions.get(current_status, []):
            raise serializers.ValidationError(
                f"Order cannot transition from "
                f"'{current_status}' to '{value}'."
            )

        return value

    def validate(self, attrs):

        target_status = attrs["status"]
        cash_collected = attrs.get("cod_cash_collected", False)

        if (
            target_status == Order.Status.DELIVERED
            and self.instance.payment_method == Order.PaymentMethod.COD
            and not cash_collected
        ):
            raise serializers.ValidationError({
                "cod_cash_collected": (
                    "Confirm that COD payment was collected "
                    "before marking the order as delivered."
                )
            })

        if cash_collected and (
            self.instance.payment_method != Order.PaymentMethod.COD
            or target_status != Order.Status.DELIVERED
        ):
            raise serializers.ValidationError({
                "cod_cash_collected": (
                    "This confirmation is only valid for delivered COD orders."
                )
            })

        return attrs

    def update(self, instance, validated_data):

        instance.status = validated_data["status"]

        cash_collected = validated_data.get("cod_cash_collected", False)

        update_fields = ["status", "updated_at"]

        if (instance.status == Order.Status.DELIVERED and instance.payment_method == Order.PaymentMethod.COD and cash_collected):
            instance.payment_status = Order.PaymentStatus.PAID
            update_fields.append("payment_status")

        instance.save(update_fields=update_fields)

        return instance 


class ReturnRequestSerializer(serializers.Serializer):

    reason = serializers.CharField(
        min_length=5,
        max_length=1000,
        trim_whitespace=True,
    )

    def validate_reason(self, value):
        if not any(character.isalpha() for character in value):
            raise serializers.ValidationError(
                "Please provide a valid return reason using text."
            )
        return value


class AdminReturnReviewSerializer(serializers.Serializer):

    decision = serializers.ChoiceField(
        choices=[
            (
                OrderItem.Status.RETURN_APPROVED,
                "Approve Return"
            ),
            (
                OrderItem.Status.RETURN_REJECTED,
                "Reject Return"
            ),
        ]
    )

    admin_return_note = serializers.CharField(
        max_length=1000,
        trim_whitespace=True
    )

    def validate(self, attrs):

        if self.instance.status != OrderItem.Status.RETURN_REQUESTED:
            raise serializers.ValidationError({
                "status": "This item has no pending return request."
            })

        return attrs

    def update(self, instance, validated_data):

        instance.status = validated_data["decision"]

        instance.admin_return_note = validated_data["admin_return_note"]

        instance.return_reviewed_at = timezone.now()

        instance.save(update_fields=[
            "status",
            "admin_return_note",
            "return_reviewed_at",
            "updated_at"
        ])

        return instance


class AdminReturnReceiptSerializer(serializers.Serializer):

    is_resalable = serializers.BooleanField()

    inspection_note = serializers.CharField(
        max_length=1000,
        trim_whitespace=True
    )

    def validate(self, attrs):

        if self.instance.status != OrderItem.Status.RETURN_APPROVED:
            raise serializers.ValidationError({
                "status": "Only approved returns can be received and inspected."
            })

        if self.instance.return_received_at is not None:
            raise serializers.ValidationError({
                "status": "This returned item has already been received."
            })

        return attrs


class AdminRefundProcessSerializer(serializers.Serializer):

    refund_method = serializers.ChoiceField(
        choices=OrderItem.RefundMethod.choices
    )

    refund_amount = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        min_value=Decimal("0.01")
    )

    refund_reference = serializers.CharField(
        max_length=100,
        required=False,
        allow_blank=True,
        trim_whitespace=True
    )

    def validate(self, attrs):

        refund_method = attrs["refund_method"]
        refund_reference = attrs.get("refund_reference", "")

        # Direct refunds require an external transaction reference.
        if refund_method == OrderItem.RefundMethod.DIRECT:

            if not refund_reference:
                raise serializers.ValidationError({
                    "refund_reference": (
                        "A transaction reference is required "
                        "for direct refunds."
                    )
                })

        # Wallet refunds must not contain an external reference.
        elif refund_method == OrderItem.RefundMethod.WALLET:

            if refund_reference:
                raise serializers.ValidationError({
                    "refund_reference": (
                        "An external refund reference must not "
                        "be provided for wallet refunds."
                    )
                })

            attrs["refund_reference"] = ""

        return attrs