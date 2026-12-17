from decimal import Decimal
from django.db.models import Sum
from rest_framework.exceptions import NotFound, ValidationError
from orders.models import Order, OrderItem
from django.db import transaction
from django.utils import timezone
from wallet.models import WalletTransaction
from django.db import IntegrityError


def lock_and_validate_refund(*, user, amount, order, order_item):

    # 1. Validate refund amount.
    if (
        not isinstance(amount, Decimal)
        or not amount.is_finite()
        or amount <= Decimal("0.00")
        or amount != amount.quantize(Decimal("0.01"))
    ):
        raise ValidationError({
            "refund_amount": "Refund amount must be a valid positive decimal."
        })

    # 2. Lock the parent order.
    locked_order = Order.objects.select_for_update().filter(
        pk=order.pk
    ).first()

    if locked_order is None:
        raise NotFound("Order not found.")

    # 3. Verify customer ownership.
    if locked_order.user_id != user.pk:
        raise ValidationError({
            "order": "Order does not belong to the supplied customer."
        })

    # 4. Lock the order item.
    locked_item = OrderItem.objects.select_for_update().filter(
        pk=order_item.pk,
        order=locked_order
    ).first()

    if locked_item is None:
        raise NotFound("Order item not found.")

    # 5. Verify return status.
    if locked_item.status != OrderItem.Status.RETURNED:
        raise ValidationError({
            "status": "Only returned items can be refunded."
        })

    # 6. Verify physical receipt.
    if locked_item.return_received_at is None:
        raise ValidationError({
            "return_received_at": "Returned product has not been received."
        })

    # 7. Prevent duplicate refunds.
    if (
        locked_item.refund_processed_at is not None
        or locked_item.refund_amount > Decimal("0.00")
        or locked_item.refund_reference
        or locked_item.refund_method is not None
    ):
        raise ValidationError({
            "refund": "A refund has already been processed for this item."
        })

    # 8. Verify payment collection.
    if locked_order.payment_status not in (
        Order.PaymentStatus.PAID,
        Order.PaymentStatus.PARTIALLY_REFUNDED
    ):
        raise ValidationError({
            "payment_status": "This order is not eligible for a refund."
        })

    # 9. Check individual item refund limit.
    item_value = locked_item.unit_price * locked_item.quantity

    if amount > item_value:
        raise ValidationError({
            "refund_amount": "Refund exceeds the original item value."
        })

    # 10. Check cumulative refund limit.
    previous_refunds = OrderItem.objects.filter(
        order=locked_order
    ).aggregate(
        total=Sum("refund_amount")
    )["total"] or Decimal("0.00")

    if previous_refunds + amount > locked_order.total_amount:
        raise ValidationError({
            "refund_amount": "Total refunds cannot exceed the order amount."
        })

    return locked_order, locked_item



@transaction.atomic
def process_direct_refund(
    *,
    user,
    amount,
    order,
    order_item,
    refund_reference
):
    # 1. Validate the external transaction reference.
    if not isinstance(refund_reference, str):
        raise ValidationError({
            "refund_reference": "A valid transaction reference is required."
        })

    cleaned_reference = refund_reference.strip()

    if not cleaned_reference or len(cleaned_reference) > 100:
        raise ValidationError({
            "refund_reference": "Transaction reference must contain 1–100 characters."
        })

    # 2. Run shared refund validation and acquire locks.
    locked_order, locked_item = lock_and_validate_refund(
        user=user,
        amount=amount,
        order=order,
        order_item=order_item
    )

    # 3. Prevent conflicts with existing wallet transactions.
    if WalletTransaction.objects.filter(
        order_item=locked_item
    ).exists():
        raise ValidationError({
            "refund": "A wallet refund transaction already exists."
        })

    # 4. Prevent reuse of an existing refund reference.
    if OrderItem.objects.filter(
        refund_reference=cleaned_reference
    ).exclude(
        pk=locked_item.pk
    ).exists():
        raise ValidationError({
            "refund_reference": "This transaction reference has already been used."
        })


    # 5. Record the direct refund.
    locked_item.refund_method = OrderItem.RefundMethod.DIRECT
    locked_item.refund_amount = amount
    locked_item.refund_processed_at = timezone.now()
    locked_item.refund_reference = cleaned_reference

    try:
        with transaction.atomic():
            locked_item.save(update_fields=[
            "refund_method",
            "refund_amount",
            "refund_processed_at",
            "refund_reference",
            "updated_at"
            ])

    except IntegrityError as exc:
        cause = exc.__cause__

        error_code = (
        cause.args[0]
        if cause is not None and cause.args
        else None
        )

        if error_code == 1062:
            raise ValidationError({"refund_reference": ("This transaction reference has already been used.")}) from exc

        raise

    # 6. Calculate the total refunded amount.
    total_refunded = OrderItem.objects.filter(
        order=locked_order
    ).aggregate(
        total=Sum("refund_amount")
    )["total"] or Decimal("0.00")

    # 7. Update parent order payment status.
    if total_refunded >= locked_order.total_amount:
        locked_order.payment_status = Order.PaymentStatus.REFUNDED
    else:
        locked_order.payment_status = Order.PaymentStatus.PARTIALLY_REFUNDED

    locked_order.save(update_fields=[
        "payment_status",
        "updated_at"
    ])

    return locked_item, locked_order