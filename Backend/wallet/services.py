from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from rest_framework.exceptions import ValidationError

from orders.models import Order, OrderItem
from orders.services import lock_and_validate_refund
from wallet.models import Wallet, WalletTransaction


@transaction.atomic
def credit_wallet(*, user, amount, order, order_item):

    # 1. Run shared refund validation and acquire locks.
    locked_order, locked_item = lock_and_validate_refund(
        user=user,
        amount=amount,
        order=order,
        order_item=order_item
    )

    # 2. Additional wallet-ledger duplicate check.
    if WalletTransaction.objects.filter(
        order_item=locked_item
    ).exists():
        raise ValidationError({
            "refund": "A wallet refund transaction already exists."
        })

    # 3. Get and lock the customer's wallet.
    wallet, _ = Wallet.objects.get_or_create(
        user_id=locked_order.user_id
    )

    wallet = Wallet.objects.select_for_update().get(
        pk=wallet.pk
    )

    # 4. Ensure the new balance fits the database field.
    maximum_balance = Decimal("9999999999.99")

    if wallet.balance + amount > maximum_balance:
        raise ValidationError({
            "wallet": "This refund would exceed the maximum wallet balance."
        })

    # 5. Credit the wallet.
    wallet.balance += amount

    wallet.save(update_fields=[
        "balance",
        "updated_at"
    ])

    # 6. Create the wallet transaction.
    wallet_transaction = WalletTransaction.objects.create(
        wallet=wallet,
        transaction_type=WalletTransaction.TransactionType.CREDIT,
        purpose=WalletTransaction.Purpose.REFUND,
        amount=amount,
        order=locked_order,
        order_item=locked_item
    )

    # 7. Record refund details against the order item.
    locked_item.refund_method = OrderItem.RefundMethod.WALLET
    locked_item.refund_amount = amount
    locked_item.refund_processed_at = timezone.now()
    locked_item.refund_reference = str(wallet_transaction.reference)

    locked_item.save(update_fields=[
        "refund_amount",
        "refund_processed_at",
        "refund_reference",
        "refund_method",
        "updated_at"
    ])

    # 8. Calculate the total refunded amount.
    total_refunded = OrderItem.objects.filter(
        order=locked_order
    ).aggregate(
        total=Sum("refund_amount")
    )["total"] or Decimal("0.00")

    # 9. Update order payment status.
    if total_refunded >= locked_order.total_amount:
        locked_order.payment_status = Order.PaymentStatus.REFUNDED
    else:
        locked_order.payment_status = Order.PaymentStatus.PARTIALLY_REFUNDED

    locked_order.save(update_fields=[
        "payment_status",
        "updated_at"
    ])

    return wallet, wallet_transaction, locked_item, locked_order


@transaction.atomic
def debit_wallet(*, user, order):

    # 1. Lock and refresh the order.
    locked_order = Order.objects.select_for_update().get(
        pk=order.pk
    )

    # 2. Verify order ownership.
    if locked_order.user_id != user.id:
        raise ValidationError({
            "order": "This order does not belong to this customer."
        })

    # 3. Verify order status.
    if locked_order.status != Order.Status.PENDING:
        raise ValidationError({
            "order": "Only pending orders can be paid using the wallet."
        })

    # 4. Verify payment method.
    if locked_order.payment_method != Order.PaymentMethod.WALLET:
        raise ValidationError({
            "payment": "This order is not using wallet payment."
        })

    # 5. Verify the order is awaiting payment.
    if locked_order.payment_status != Order.PaymentStatus.PENDING:
        raise ValidationError({
            "payment": "This order is not awaiting payment."
        })

    # 6. Get and lock the customer's wallet.
    wallet, _ = Wallet.objects.get_or_create(
        user=user
    )

    wallet = Wallet.objects.select_for_update().get(
        pk=wallet.pk
    )

    # 7. Prevent duplicate wallet payments for the same order.
    existing_transaction = WalletTransaction.objects.filter(
        wallet=wallet,
        order=locked_order,
        transaction_type=WalletTransaction.TransactionType.DEBIT,
        purpose=WalletTransaction.Purpose.ORDER_PAYMENT,
    ).exists()

    if existing_transaction:
        raise ValidationError({
            "payment": "This order has already been paid using the wallet."
        })

    # 8. Get the amount from the saved order.
    amount = locked_order.total_amount

    if amount <= Decimal("0.00"):
        raise ValidationError({
            "payment": "Order amount must be greater than zero."
        })

    # 9. Check available balance.
    if wallet.balance < amount:
        raise ValidationError({
            "wallet": "Insufficient wallet balance."
        })

    # 10. Deduct the amount.
    wallet.balance -= amount

    wallet.save(update_fields=[
        "balance",
        "updated_at"
    ])

    # 11. Record the debit transaction.
    wallet_transaction = WalletTransaction.objects.create(
        wallet=wallet,
        transaction_type=WalletTransaction.TransactionType.DEBIT,
        purpose=WalletTransaction.Purpose.ORDER_PAYMENT,
        amount=amount,
        order=locked_order,
    )

    # 12. Mark the order as paid.
    locked_order.payment_status = Order.PaymentStatus.PAID

    locked_order.save(update_fields=[
        "payment_status",
        "updated_at"
    ])

    return wallet, wallet_transaction, locked_order





@transaction.atomic
def refund_wallet_for_order_cancellation(*, user, order):

    # 1. Lock and refresh the order.
    locked_order = Order.objects.select_for_update().filter(
        pk=order.pk
    ).first()

    if locked_order is None:
        raise ValidationError({
            "order": "Order not found."
        })

    # 2. Verify ownership.
    if locked_order.user_id != user.pk:
        raise ValidationError({
            "order": "This order does not belong to this customer."
        })

    # 3. Verify cancellation eligibility.
    if locked_order.status not in (
        Order.Status.PENDING,
        Order.Status.CONFIRMED,
    ):
        raise ValidationError({
            "status": "This order can no longer be cancelled."
        })

    # 4. Verify that wallet payment was successfully collected.
    if (
        locked_order.payment_method != Order.PaymentMethod.WALLET
        or locked_order.payment_status != Order.PaymentStatus.PAID
    ):
        raise ValidationError({
            "payment": "This order is not eligible for a wallet cancellation refund."
        })

    amount = locked_order.total_amount

    if amount <= Decimal("0.00"):
        raise ValidationError({
            "refund": "The order amount must be greater than zero."
        })

    # 5. Prevent duplicate cancellation refunds.
    existing_refund = WalletTransaction.objects.filter(
        order=locked_order,
        transaction_type=WalletTransaction.TransactionType.CREDIT,
        purpose=WalletTransaction.Purpose.CANCELLATION_REFUND,
    ).exists()

    if existing_refund:
        raise ValidationError({
            "refund": "A cancellation refund already exists for this order."
        })

    # 6. Lock the customer's wallet.
    wallet, _ = Wallet.objects.get_or_create(
        user_id=locked_order.user_id
    )

    wallet = Wallet.objects.select_for_update().get(
        pk=wallet.pk
    )

    # 7. Check the maximum supported balance.
    maximum_balance = Decimal("9999999999.99")

    if wallet.balance + amount > maximum_balance:
        raise ValidationError({
            "wallet": "This refund would exceed the maximum wallet balance."
        })

    # 8. Credit the full order amount.
    wallet.balance += amount

    wallet.save(update_fields=[
        "balance",
        "updated_at"
    ])

    # 9. Create the cancellation refund ledger entry.
    wallet_transaction = WalletTransaction.objects.create(
        wallet=wallet,
        transaction_type=WalletTransaction.TransactionType.CREDIT,
        purpose=WalletTransaction.Purpose.CANCELLATION_REFUND,
        amount=amount,
        order=locked_order,
        order_item=None,
    )

    # 10. Update the order payment status.
    locked_order.payment_status = Order.PaymentStatus.REFUNDED

    locked_order.save(update_fields=[
        "payment_status",
        "updated_at"
    ])

    return wallet, wallet_transaction, locked_order
