from decimal import Decimal
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q
import uuid




class Wallet(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="wallet",
    )
    balance = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(balance__gte=Decimal("0.00")),
                name="wallet_balance_non_negative",
            )
        ]

    def __str__(self):
        return f"{self.user} - Wallet (₹{self.balance})"


import uuid
from decimal import Decimal
from django.core.validators import MinValueValidator
from django.db import models
from django.db.models import Q


class WalletTransaction(models.Model):

    class TransactionType(models.TextChoices):
        CREDIT = "credit", "Credit"
        DEBIT = "debit", "Debit"

    class Purpose(models.TextChoices):
        REFUND = "refund", "Refund"
        ORDER_PAYMENT = "order_payment", "Order Payment"
        CANCELLATION_REFUND = "cancellation_refund", "Order Cancellation Refund"

    wallet = models.ForeignKey(
        "Wallet",
        on_delete=models.PROTECT,
        related_name="transactions",
    )
    transaction_type = models.CharField(
        max_length=10,
        choices=TransactionType.choices,
    )
    purpose = models.CharField(
        max_length=20,
        choices=Purpose.choices,
    )
    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    reference = models.UUIDField(
        default=uuid.uuid4,
        unique=True,
        editable=False,
    )
    order = models.ForeignKey(
        "orders.Order",
        on_delete=models.PROTECT,
        related_name="wallet_transactions",
    )
    order_item = models.OneToOneField(
        "orders.OrderItem",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="wallet_transaction",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
        # 1. Transaction amount must be positive.
        models.CheckConstraint(
            condition=Q(amount__gt=Decimal("0.00")),
            name="wallet_transaction_amount_gt_0"
        ),

        # 2. Only valid transaction type and purpose combinations.
        models.CheckConstraint(
            condition=(
                Q(
                    transaction_type="credit",
                    purpose="refund",
                    order_item__isnull=False
                )
                |
                Q(
                    transaction_type="credit",
                    purpose="cancellation_refund",
                    order_item__isnull=True
                )
                |
                Q(
                    transaction_type="debit",
                    purpose="order_payment",
                    order_item__isnull=True
                )
            ),
            name="wallet_transaction_valid_combination"
            ),
        ]

    def __str__(self):
        return f"{self.get_transaction_type_display()} of {self.amount} ({self.get_purpose_display()})"
