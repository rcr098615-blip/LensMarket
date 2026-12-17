
import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string

from orders.models import Order
from wallet.models import WalletTransaction

logger = logging.getLogger(__name__)


def send_order_confirmation_email(order_id):
    """
    Send an order confirmation email to the customer.

    This function should be called only after the order
    transaction has successfully committed.
    """

    try:
        order = Order.objects.select_related(
            "user"
        ).prefetch_related(
            "items"
        ).get(pk=order_id)

        recipient_email = order.user.email

        if not recipient_email:
            logger.warning(
                "Order confirmation skipped: "
                "no email address for order ID %s.",
                order_id,
            )
            return False

        order_items = []

        for item in order.items.all():
            order_items.append({
                "product_name": item.product_name,
                "variant_name": item.variant_name,
                "sku": item.sku,
                "quantity": item.quantity,
                "unit_price": item.unit_price,
                "line_total": item.unit_price * item.quantity,
            })

        context = {
            "customer_name": (
                order.user.first_name or order.recipient_name
            ),
            "order": order,
            "items": order_items,
            "payment_method": order.get_payment_method_display(),
            "payment_status": order.get_payment_status_display(),
        }

        text_content = render_to_string(
            "orders/emails/order_confirmation.txt",
            context,
        )

        html_content = render_to_string(
            "orders/emails/order_confirmation.html",
            context,
        )

        email = EmailMultiAlternatives(
            subject=f"LensMarket - Order Confirmed #{str(order.order_number)[:8]}",
            body=text_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient_email],
        )

        email.attach_alternative(html_content, "text/html")

        sent_count = email.send(fail_silently=False)

        if sent_count != 1:
            logger.warning(
                "Order confirmation email was not sent "
                "for order ID %s.",
                order_id,
            )
            return False

        logger.info(
            "Order confirmation email sent for order ID %s.",
            order_id,
        )

        return True

    except Exception:
        logger.exception(
            "Failed to send order confirmation email "
            "for order ID %s.",
            order_id,
        )
        return False


def send_order_status_email(order_id, old_status, new_status):
    """
    Notify the customer when an order status changes.
    """

    try:
        order = Order.objects.select_related(
            "user"
        ).get(pk=order_id)

        cancellation_refund = None
        cancellation_payment_message = ""

        if new_status == Order.Status.CANCELLED:

            if (
                order.payment_method == Order.PaymentMethod.COD
                and order.payment_status == Order.PaymentStatus.PENDING
                ):
                cancellation_payment_message = (
                    "No payment was collected for this Cash on Delivery "
                    "order, so no refund is necessary."
                    )

            elif order.payment_method == Order.PaymentMethod.WALLET:

                cancellation_refund = WalletTransaction.objects.filter(
                    order=order,
                    transaction_type=WalletTransaction.TransactionType.CREDIT,
                    purpose=WalletTransaction.Purpose.CANCELLATION_REFUND,
                    ).first()

                if cancellation_refund:
                    cancellation_payment_message = (
                        f"₹{cancellation_refund.amount:.2f} has been "
                        "credited back to your LensMarket Wallet."
                        )
                else:
                    cancellation_payment_message = (
                        "Your order has been cancelled. "
                        "Please contact LensMarket support regarding your refund."
                    )

            else:
                cancellation_payment_message = (
                    "Your order has been cancelled. Any applicable refund "
                    "will be processed according to the payment method."
                )

        recipient_email = order.user.email

        if not recipient_email:
            logger.warning(
                "Status notification skipped: no email for order ID %s.",
                order_id,
            )
            return False

        status_messages = {
            Order.Status.CONFIRMED:
                "Your order has been confirmed and is being prepared.",

            Order.Status.SHIPPED:
                "Your order has been shipped and is on its way!",

            Order.Status.OUT_FOR_DELIVERY:
                "Your order is out for delivery. Get ready to receive it!",

            Order.Status.DELIVERED:
                "Your order has been delivered. Happy shooting!",

            Order.Status.CANCELLED:
                "Your order has been cancelled.",
        }

        context = {
            "customer_name": (
                order.user.first_name or order.recipient_name
            ),
            "order": order,
            "old_status": dict(Order.Status.choices).get(
                old_status, old_status
            ),
            "new_status": order.get_status_display(),
            "status_message": status_messages.get(
                new_status,
                "Your order status has been updated.",
            ),
            "payment_method": order.get_payment_method_display(),
            "cancellation_refund": cancellation_refund,
            "cancellation_payment_message": cancellation_payment_message,
        }

        text_content = render_to_string(
            "orders/emails/order_status_update.txt",
            context,
        )

        html_content = render_to_string(
            "orders/emails/order_status_update.html",
            context,
        )

        email = EmailMultiAlternatives(
            subject=(
                f"LensMarket - Order Update "
                f"#{str(order.order_number)[:8]}"
            ),
            body=text_content,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient_email],
        )

        email.attach_alternative(html_content, "text/html")

        sent_count = email.send(fail_silently=False)

        if sent_count != 1:
            logger.warning(
                "Status notification was not sent for order ID %s.",
                order_id,
            )
            return False

        logger.info(
            "Order status email sent for order ID %s: %s -> %s",
            order_id,
            old_status,
            new_status,
        )

        return True

    except Exception:
        logger.exception(
            "Failed to send status notification for order ID %s.",
            order_id,
        )
        return False
