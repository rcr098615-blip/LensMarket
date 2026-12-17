from django.db import models
from decimal import Decimal
import uuid
from django.conf import settings
from django.core.validators import MinValueValidator
from catalog.models import ProductVariant
from django.db.models import F,Q



class Order(models.Model):

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        SHIPPED = "shipped", "Shipped"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for Delivery"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

        

    class PaymentMethod(models.TextChoices):
        COD = "cod", "Cash on Delivery"
        ONLINE = "online", "Online Payment"
        WALLET = "wallet", "Wallet"

    class PaymentStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"
        PARTIALLY_REFUNDED = "partially_refunded", "Partially Refunded"

    order_number = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False
    )

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="orders"
    )

    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.PENDING
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices
    )

    payment_status = models.CharField(
        max_length=30,
        choices=PaymentStatus.choices,
        default=PaymentStatus.PENDING
    )

    # Delivery address snapshot
    recipient_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=16)
    address_line1 = models.CharField(max_length=255)
    address_line2 = models.CharField(max_length=255, blank=True)
    area = models.CharField(max_length=150, blank=True)
    landmark = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=100)
    district = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=100, default="India")

    # Financial snapshot
    subtotal = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))]
    )

    discount_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))]
    )

    shipping_fee = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))]
    )

    total_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))]
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(subtotal__gte=0),
                name="order_subtotal_nonnegative"
            ),
            models.CheckConstraint(
                condition=Q(discount_amount__gte=0),
                name="order_discount_nonnegative"
            ),
            models.CheckConstraint(
                condition=Q(shipping_fee__gte=0),
                name="order_shipping_nonnegative"
            ),
            models.CheckConstraint(
                condition=Q(total_amount__gte=0),
                name="order_total_nonnegative"
            ),
            models.CheckConstraint(
                condition=Q(discount_amount__lte=F("subtotal")),
                name="order_discount_not_over_subtotal"
            ),
        ]

    def __str__(self):
        return str(self.order_number)


class OrderItem(models.Model):

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CANCELLED = "cancelled", "Cancelled"
        RETURN_REQUESTED = "return_requested", "Return Requested"
        RETURN_APPROVED = "return_approved", "Return Approved"
        RETURN_REJECTED = "return_rejected", "Return Rejected"
        RETURNED = "returned", "Returned"

    class RefundMethod(models.TextChoices):
        WALLET = "wallet", "LensMarket Wallet"
        DIRECT = "direct", "Direct Bank/UPI Transfer"
    

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items"
    )

    variant = models.ForeignKey(
        ProductVariant,
        on_delete=models.PROTECT,
        related_name="order_items"
    )

    # Product details at the time of purchase
    product_name = models.CharField(max_length=200)
    brand = models.CharField(max_length=120)
    variant_name = models.CharField(max_length=150)
    sku = models.CharField(max_length=64)

    condition = models.CharField(max_length=20)
    condition_grade = models.CharField(max_length=20, blank=True)

    # Purchase price snapshot
    unit_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    quantity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )

    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.ACTIVE
    )
    cancellation_reason = models.TextField(blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    return_reason = models.TextField(blank=True)
    admin_return_note = models.TextField(blank=True)

    return_requested_at = models.DateTimeField(null=True, blank=True)
    return_reviewed_at = models.DateTimeField(null=True, blank=True)

    return_received_at = models.DateTimeField(
    null=True,
    blank=True
    )

    return_inspection_note = models.TextField(blank=True)

    return_is_resalable = models.BooleanField(
    null=True,
    blank=True
    )

    refund_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))]
    )

    refund_method = models.CharField(
        max_length=20,
        choices=RefundMethod.choices,
        null=True,
        blank=True
    )

    refund_processed_at = models.DateTimeField(
    null=True,
    blank=True
    )

    refund_reference = models.CharField(
    max_length=100,
    null=True,
    blank=True,
    unique=True
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    
    class Meta:
        ordering = ["created_at", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["order", "variant"],
                name="unique_variant_per_order"
            ),
            models.CheckConstraint(
                condition=Q(quantity__gt=0),
                name="order_item_quantity_positive"
            ),
            models.CheckConstraint(
                condition=Q(unit_price__gt=0),
                name="order_item_price_positive"
            ),
            models.CheckConstraint(
                condition=Q(refund_amount__gte=0),
                name="order_item_refund_nonnegative"
            ),
            models.CheckConstraint(
                condition=Q(
                refund_amount__lte=F("unit_price") * F("quantity")
            ),
                name="order_item_refund_within_item_value"
            ),
        ]

    def __str__(self):
        return f"{self.product_name} - {self.order.order_number}"




class OrderStatusHistory(models.Model):

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="status_history",
    )

    previous_status = models.CharField(
        max_length=30,
        choices=Order.Status.choices,
        null=True,
        blank=True,
    )

    status = models.CharField(
        max_length=30,
        choices=Order.Status.choices,
    )

    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="order_status_history",
    )

    note = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

        indexes = [
            models.Index(
                fields=["order", "created_at"],
                name="order_status_history_idx",
            ),
        ]

    def __str__(self):
        return (
            f"{self.order.order_number}: "
            f"{self.previous_status or 'New'} -> {self.status}"
        )
