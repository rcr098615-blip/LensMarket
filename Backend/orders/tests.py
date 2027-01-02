from decimal import Decimal

from django.utils import timezone
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User, Address
from catalog.models import Category, Product, ProductVariant
from cart.models import Cart, CartItem
from orders.models import Order,OrderItem
from wallet.models import Wallet, WalletTransaction
from rest_framework.exceptions import ValidationError
from unittest.mock import patch
from django.core import mail
from django.core.mail import get_connection
from django.test import override_settings

from orders.email_service import send_order_status_email
from wallet.services import refund_wallet_for_order_cancellation
from orders.serializers import ReturnRequestSerializer
from django.db import transaction
from django.test import TransactionTestCase
from rest_framework.test import APIClient




class PlaceOrderWalletCheckoutTests(APITestCase):

    def setUp(self):

        # Create customer.
        self.customer = User.objects.create_user(
            email="checkout-test@example.com",
            password="TestPassword123",
            phone="9000000007",
        )

        self.client.force_authenticate(
            user=self.customer
        )

        # Create delivery address.
        self.address = Address.objects.create(
            user=self.customer,
            recipient_name="Test Customer",
            phone="9000000007",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
        )

        # Create product category.
        self.category = Category.objects.create(
            name="Checkout Test Cameras"
        )

        # Create published product.
        self.product = Product.objects.create(
            category=self.category,
            name="Checkout Test Camera",
            brand="LensMarket Test",
            is_published=True,
        )

        # Create product variant.
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="CHECKOUT-TEST-001",
            price=Decimal("200.00"),
            stock=5,
        )

        # Create customer cart.
        self.cart = Cart.objects.create(
            user=self.customer
        )

        CartItem.objects.create(
            cart=self.cart,
            variant=self.variant,
            quantity=1,
        )

        # Create customer wallet.
        self.wallet = Wallet.objects.create(
            user=self.customer,
            balance=Decimal("500.00"),
        )

        self.url = reverse("place-order")

        self.payload = {
            "address_id": self.address.id,
            "payment_method": Order.PaymentMethod.WALLET,
        }

    def test_successful_wallet_checkout(self):

        response = self.client.post(
            self.url,
            self.payload,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(
            response.data["payment_method"],
            Order.PaymentMethod.WALLET
        )

        self.assertEqual(
            response.data["payment_status"],
            Order.PaymentStatus.PAID
        )

        # Verify wallet deduction.
        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("300.00")
        )

        # Verify transaction ledger.
        wallet_transaction = WalletTransaction.objects.get(
            wallet=self.wallet
        )

        self.assertEqual(
            wallet_transaction.amount,
            Decimal("200.00")
        )

        self.assertEqual(
            wallet_transaction.transaction_type,
            WalletTransaction.TransactionType.DEBIT
        )

        # Verify stock deduction.
        self.variant.refresh_from_db()

        self.assertEqual(self.variant.stock, 4)

        # Verify cart is empty.
        self.assertEqual(
            CartItem.objects.filter(cart=self.cart).count(),
            0
        )

    def test_insufficient_balance_rolls_back_checkout(self):

        self.wallet.balance = Decimal("100.00")
        self.wallet.save()

        response = self.client.post(
            self.url,
            self.payload,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST
        )

        # No order should remain.
        self.assertEqual(
            Order.objects.filter(user=self.customer).count(),
            0
        )

        # Wallet remains unchanged.
        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("100.00")
        )

        # No transaction should be created.
        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )

        # Stock must be restored.
        self.variant.refresh_from_db()

        self.assertEqual(self.variant.stock, 5)

        # Cart must remain untouched.
        self.assertEqual(
            CartItem.objects.filter(cart=self.cart).count(),
            1
        )

    def test_cod_checkout_still_works(self):

        payload = {
            "address_id": self.address.id,
            "payment_method": Order.PaymentMethod.COD,
        }

        response = self.client.post(
            self.url,
            payload,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED
        )

        self.assertEqual(
            response.data["payment_method"],
            Order.PaymentMethod.COD
        )

        self.assertEqual(
            response.data["payment_status"],
            Order.PaymentStatus.PENDING
        )

        # COD must not deduct wallet balance.
        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00")
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )

        # Normal stock and cart processing must continue.
        self.variant.refresh_from_db()

        self.assertEqual(self.variant.stock, 4)

        self.assertEqual(
            CartItem.objects.filter(cart=self.cart).count(),
            0
        )

    def test_online_payment_is_still_rejected(self):

        payload = {
            "address_id": self.address.id,
            "payment_method": Order.PaymentMethod.ONLINE,
        }

        response = self.client.post(
            self.url,
            payload,
            format="json"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST
        )

        self.assertEqual(
            Order.objects.filter(user=self.customer).count(),
            0
        )


class OrderCancellationRefundTests(APITestCase):

    def setUp(self):

        self.customer = User.objects.create_user(
            email="cancel-test@example.com",
            password="TestPassword123",
            phone="9000000008",
        )

        self.client.force_authenticate(
            user=self.customer
        )

        self.category = Category.objects.create(
            name="Cancellation Test Cameras"
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Cancellation Test Camera",
            brand="LensMarket Test",
            is_published=True,
        )

        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="CANCEL-TEST-001",
            price=Decimal("200.00"),
            stock=4,
        )

        self.wallet = Wallet.objects.create(
            user=self.customer,
            balance=Decimal("500.00"),
        )

    def create_order(
        self,
        payment_method=Order.PaymentMethod.COD,
        payment_status=Order.PaymentStatus.PENDING,
    ):

        order = Order.objects.create(
            user=self.customer,
            payment_method=payment_method,
            payment_status=payment_status,

            recipient_name="Test Customer",
            phone="9000000008",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",

            subtotal=Decimal("200.00"),
            total_amount=Decimal("200.00"),
        )

        order_item = OrderItem.objects.create(
            order=order,
            variant=self.variant,
            product_name=self.product.name,
            brand=self.product.brand,
            variant_name=self.variant.name,
            sku=self.variant.sku,
            condition="new",
            unit_price=Decimal("200.00"),
            quantity=1,
        )

        return order, order_item

    def create_paid_wallet_order(self):

        # Simulate an order that was already paid.
        self.wallet.balance = Decimal("300.00")
        self.wallet.save(update_fields=["balance"])

        order, order_item = self.create_order(
            payment_method=Order.PaymentMethod.WALLET,
            payment_status=Order.PaymentStatus.PAID,
        )

        # Record the original wallet payment.
        WalletTransaction.objects.create(
            wallet=self.wallet,
            transaction_type=WalletTransaction.TransactionType.DEBIT,
            purpose=WalletTransaction.Purpose.ORDER_PAYMENT,
            amount=Decimal("200.00"),
            order=order,
        )

        return order, order_item

    def cancel_order(self, order):

        return self.client.post(
            reverse(
                "order-cancel",
                kwargs={"order_id": order.id}
            ),
            {
                "reason": "Testing order cancellation."
            },
            format="json",
        )

    def test_cod_cancellation_restores_stock_without_refund(self):

        order, order_item = self.create_order()

        response = self.cancel_order(order)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        order.refresh_from_db()
        order_item.refresh_from_db()
        self.variant.refresh_from_db()
        self.wallet.refresh_from_db()

        self.assertEqual(
            order.status,
            Order.Status.CANCELLED
        )

        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PENDING
        )

        self.assertEqual(
            order_item.status,
            OrderItem.Status.CANCELLED
        )

        self.assertEqual(self.variant.stock, 5)

        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00")
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )

    def test_wallet_cancellation_refunds_full_order_amount(self):

        order, order_item = self.create_paid_wallet_order()

        response = self.cancel_order(order)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        order.refresh_from_db()
        order_item.refresh_from_db()
        self.wallet.refresh_from_db()
        self.variant.refresh_from_db()

        self.assertEqual(
            order.status,
            Order.Status.CANCELLED
        )

        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.REFUNDED
        )

        self.assertEqual(
            order_item.status,
            OrderItem.Status.CANCELLED
        )

        # Original balance was 300.
        # Cancellation refund adds 200.
        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00")
        )

        # Original debit + cancellation credit.
        self.assertEqual(
            WalletTransaction.objects.count(),
            2
        )

        refund = WalletTransaction.objects.get(
            purpose=WalletTransaction.Purpose.CANCELLATION_REFUND
        )

        self.assertEqual(
            refund.transaction_type,
            WalletTransaction.TransactionType.CREDIT
        )

        self.assertEqual(
            refund.amount,
            Decimal("200.00")
        )

        self.assertIsNone(refund.order_item)

        self.assertEqual(self.variant.stock, 5)

    def test_duplicate_wallet_cancellation_does_not_refund_twice(self):

        order, _ = self.create_paid_wallet_order()

        # First cancellation succeeds.
        first_response = self.cancel_order(order)

        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK
        )

        self.wallet.refresh_from_db()
        balance_after_refund = self.wallet.balance

        transaction_count_after_refund = (
            WalletTransaction.objects.count()
        )

        self.variant.refresh_from_db()
        stock_after_cancellation = self.variant.stock

        # Second cancellation must be rejected.
        second_response = self.cancel_order(order)

        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST
        )

        self.wallet.refresh_from_db()
        self.variant.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            balance_after_refund
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            transaction_count_after_refund
        )

        self.assertEqual(
            self.variant.stock,
            stock_after_cancellation
        )

    @patch(
        "orders.views.refund_wallet_for_order_cancellation",
        side_effect=ValidationError("Simulated refund failure.")
    )
    def test_refund_failure_rolls_back_cancellation_and_stock(
        self,
        mock_refund,
    ):

        order, order_item = self.create_paid_wallet_order()

        response = self.cancel_order(order)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST
        )

        order.refresh_from_db()
        order_item.refresh_from_db()
        self.variant.refresh_from_db()
        self.wallet.refresh_from_db()

        # Order must remain pending.
        self.assertEqual(
            order.status,
            Order.Status.PENDING
        )

        # Payment must remain paid.
        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PAID
        )

        # Item must remain active.
        self.assertEqual(
            order_item.status,
            OrderItem.Status.ACTIVE
        )

        # Stock restoration must roll back.
        self.assertEqual(self.variant.stock, 4)

        # Wallet must remain unchanged.
        self.assertEqual(
            self.wallet.balance,
            Decimal("300.00")
        )

        # Only original debit remains.
        self.assertEqual(
            WalletTransaction.objects.count(),
            1
        )

        mock_refund.assert_called_once()


    
    def test_cod_cancellation_email_contains_no_refund_message(self):

        order, _ = self.create_order()

        order.status = Order.Status.CANCELLED
        order.save(update_fields=["status", "updated_at"])

        with override_settings(
            MAILERS={
                "default": {
                    "BACKEND": "django.core.mail.backends.locmem.EmailBackend",
                }
            }
        ):

            get_connection()
            mail.outbox.clear()

            result = send_order_status_email(
                order_id=order.id,
                old_status=Order.Status.PENDING,
                new_status=Order.Status.CANCELLED,
            )

            self.assertTrue(result)
            self.assertEqual(len(mail.outbox), 1)

            email = mail.outbox[0]

            self.assertIn("No payment was collected", email.body)

            html_content = email.alternatives[0][0]

            self.assertIn("No payment was collected", html_content)


    def test_wallet_cancellation_email_contains_refund_details(self):

        order, _ = self.create_paid_wallet_order()

        order.status = Order.Status.CONFIRMED
        order.save(update_fields=["status", "updated_at"])

        # Process the actual cancellation refund.
        wallet, refund, order = refund_wallet_for_order_cancellation(
            user=self.customer,
            order=order,
        )

        order.status = Order.Status.CANCELLED
        order.save(update_fields=["status", "updated_at"])

        with override_settings(
            MAILERS={
                "default": {
                    "BACKEND": "django.core.mail.backends.locmem.EmailBackend",
                }
            }
        ):

            get_connection()
            mail.outbox.clear()

            result = send_order_status_email(
                order_id=order.id,
                old_status=Order.Status.CONFIRMED,
                new_status=Order.Status.CANCELLED,
            )

            self.assertTrue(result)
            self.assertEqual(len(mail.outbox), 1)

            email = mail.outbox[0]

            self.assertIn(
                "₹200.00 has been credited back",
                email.body,
            )

            self.assertIn(
                str(refund.reference),
                email.body,
            )

            html_content = email.alternatives[0][0]

            self.assertIn(
                str(refund.reference),
                html_content,
            )

            self.assertEqual(
                wallet.balance,
                Decimal("500.00"),
            )


    def test_email_failure_does_not_undo_cod_cancellation(self):

        order, _ = self.create_order()

        with override_settings(
            MAILERS={
                "default": {
                    "BACKEND": "django.core.mail.backends.locmem.EmailBackend",
                }
            }
        ):

            with patch(
                "orders.email_service.EmailMultiAlternatives.send",
                side_effect=ConnectionError("Simulated SMTP failure."),
            ):

                with self.captureOnCommitCallbacks(
                    execute=True
                ):

                    response = self.cancel_order(order)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        order.refresh_from_db()
        self.variant.refresh_from_db()

        self.assertEqual(
            order.status,
            Order.Status.CANCELLED,
        )

        self.assertEqual(self.variant.stock, 5)



class OrderCancellationRollbackEmailTests(TransactionTestCase):

    def setUp(self):

        self.customer = User.objects.create_user(
            email="rollback-test@example.com",
            password="TestPassword123",
            phone="9000000009",
        )

        self.client = APIClient()
        self.client.force_authenticate(user=self.customer)

        self.category = Category.objects.create(
            name="Rollback Test Cameras"
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Rollback Test Camera",
            brand="LensMarket Test",
            is_published=True,
        )

        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="ROLLBACK-TEST-001",
            price=Decimal("200.00"),
            stock=4,
        )

        self.order = Order.objects.create(
            user=self.customer,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            recipient_name="Test Customer",
            phone="9000000009",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
            subtotal=Decimal("200.00"),
            total_amount=Decimal("200.00"),
        )

        self.order_item = OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name=self.product.name,
            brand=self.product.brand,
            variant_name=self.variant.name,
            sku=self.variant.sku,
            condition="new",
            unit_price=Decimal("200.00"),
            quantity=1,
        )

    @patch("orders.views.send_order_status_email")
    def test_rolled_back_cancellation_does_not_send_email(
        self,
        mock_status_email,
    ):

        # Create an outer transaction.
        with transaction.atomic():

            response = self.client.post(
                reverse(
                    "order-cancel",
                    kwargs={"order_id": self.order.id}
                ),
                {
                    "reason": "Testing transaction rollback."
                },
                format="json",
            )

            self.assertEqual(
                response.status_code,
                status.HTTP_200_OK
            )

            # Changes are temporarily visible inside the transaction.
            self.order.refresh_from_db()

            self.assertEqual(
                self.order.status,
                Order.Status.CANCELLED
            )

            # Deliberately roll back the outer transaction.
            transaction.set_rollback(True)

        # Verify that everything was rolled back.
        self.order.refresh_from_db()
        self.order_item.refresh_from_db()
        self.variant.refresh_from_db()

        self.assertEqual(
            self.order.status,
            Order.Status.PENDING
        )

        self.assertEqual(
            self.order_item.status,
            OrderItem.Status.ACTIVE
        )

        self.assertEqual(
            self.variant.stock,
            4
        )

        # The on_commit callback must never have executed.
        mock_status_email.assert_not_called()


class ReturnReasonValidationTests(APITestCase):

    def test_rejects_numeric_only_reason(self):
        serializer = ReturnRequestSerializer(
            data={"reason": "123456789"}
        )
        self.assertFalse(serializer.is_valid())
        self.assertIn("reason", serializer.errors)

    def test_rejects_symbols_only_reason(self):
        serializer = ReturnRequestSerializer(
            data={"reason": "!!!!!!!!"}
        )
        self.assertFalse(serializer.is_valid())

    def test_rejects_too_short_reason(self):
        serializer = ReturnRequestSerializer(
            data={"reason": "bad"}
        )
        self.assertFalse(serializer.is_valid())

    def test_accepts_valid_text_reason(self):
        serializer = ReturnRequestSerializer(
            data={"reason": "Product arrived damaged"}
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)


class AdminOrderNumberSearchTests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser(
            email="order-search-admin@example.com",
            password="TestPassword123!",
            phone="9000000050",
        )
        self.customer = User.objects.create_user(
            email="order-search-customer@example.com",
            password="TestPassword123!",
            phone="9000000051",
        )
        self.client.force_authenticate(user=self.admin)
        self.order = Order.objects.create(
            user=self.customer,
            payment_method=Order.PaymentMethod.COD,
            recipient_name="Test Customer",
            phone="9000000051",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
        )

    def assert_search_finds_order(self, search_term):
        response = self.client.get(
            reverse("admin-order-list"),
            {"order_number": search_term},
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            str(response.data["results"][0]["order_number"]),
            str(self.order.order_number),
        )

    def test_partial_order_number_search(self):
        self.assert_search_finds_order(str(self.order.order_number)[:8])

    def test_full_hyphenated_order_number_search(self):
        self.assert_search_finds_order(str(self.order.order_number))

    def test_full_unhyphenated_order_number_search(self):
        self.assert_search_finds_order(
            str(self.order.order_number).replace("-", "")
        )

    def test_separator_only_search_is_rejected(self):
        response = self.client.get(
            reverse("admin-order-list"),
            {"order_number": "---"},
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )


class AdminRefundProcessTests(APITestCase):

    def setUp(self):
        self.admin = User.objects.create_superuser(
            email="refund-admin@example.com",
            password="TestPassword123!",
            phone="9000000060",
        )
        self.customer = User.objects.create_user(
            email="refund-customer@example.com",
            password="TestPassword123!",
            phone="9000000061",
        )
        self.client.force_authenticate(user=self.admin)

        self.category = Category.objects.create(
            name="Refund Test Cameras"
        )
        self.product = Product.objects.create(
            category=self.category,
            name="Refund Test Camera",
            brand="LensMarket Test",
            is_published=True,
        )
        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="REFUND-TEST-001",
            price=Decimal("200.00"),
            stock=5,
        )
        self.wallet = Wallet.objects.create(
            user=self.customer,
            balance=Decimal("500.00"),
        )
        self.order = Order.objects.create(
            user=self.customer,
            status=Order.Status.DELIVERED,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PAID,
            recipient_name="Test Customer",
            phone="9000000061",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
            subtotal=Decimal("200.00"),
            total_amount=Decimal("200.00"),
        )
        self.order_item = OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name=self.product.name,
            brand=self.product.brand,
            variant_name=self.variant.name,
            sku=self.variant.sku,
            condition="new",
            unit_price=Decimal("200.00"),
            quantity=1,
            status=OrderItem.Status.RETURNED,
            return_received_at=timezone.now(),
            return_is_resalable=True,
            return_inspection_note="Product inspected successfully.",
        )
        self.refund_url = reverse(
            "admin-refund-process",
            kwargs={"item_id": self.order_item.id},
        )

    def process_wallet_refund(self):
        return self.client.post(
            self.refund_url,
            {
                "refund_method": OrderItem.RefundMethod.WALLET,
                "refund_amount": "200.00",
                "refund_reference": "",
            },
            format="json",
        )

    def test_wallet_refund_credits_balance_and_creates_transaction(self):
        response = self.process_wallet_refund()
        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
            response.data,
        )

        self.wallet.refresh_from_db()
        self.order_item.refresh_from_db()
        self.assertEqual(self.wallet.balance, Decimal("700.00"))

        transaction_record = WalletTransaction.objects.get(
            order_item=self.order_item
        )
        self.assertEqual(
            transaction_record.transaction_type,
            WalletTransaction.TransactionType.CREDIT,
        )
        self.assertEqual(
            transaction_record.purpose,
            WalletTransaction.Purpose.REFUND,
        )
        self.assertEqual(transaction_record.amount, Decimal("200.00"))
        self.assertEqual(
            self.order_item.refund_method,
            OrderItem.RefundMethod.WALLET,
        )
        self.assertEqual(
            self.order_item.refund_amount,
            Decimal("200.00"),
        )

    def test_duplicate_wallet_refund_does_not_credit_twice(self):
        first_response = self.process_wallet_refund()
        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK,
            first_response.data,
        )
        self.wallet.refresh_from_db()
        balance_after_first_refund = self.wallet.balance

        second_response = self.process_wallet_refund()
        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.wallet.refresh_from_db()
        self.assertEqual(
            self.wallet.balance,
            balance_after_first_refund,
        )
        self.assertEqual(
            WalletTransaction.objects.filter(
                order_item=self.order_item
            ).count(),
            1,
        )

    def test_unpaid_cod_order_cannot_be_refunded(self):
        self.order.payment_status = Order.PaymentStatus.PENDING
        self.order.save(update_fields=["payment_status"])

        response = self.process_wallet_refund()
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.wallet.refresh_from_db()
        self.assertEqual(self.wallet.balance, Decimal("500.00"))
        self.assertFalse(
            WalletTransaction.objects.filter(
                order_item=self.order_item
            ).exists()
        )


class OrderInvoiceDownloadTests(APITestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="invoice-customer@example.com",
            password="TestPassword123",
            phone="9000000070",
        )

        self.other_customer = User.objects.create_user(
            email="invoice-other@example.com",
            password="TestPassword123",
            phone="9000000071",
        )

        self.category = Category.objects.create(
            name="Invoice Test Cameras"
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Invoice Test Camera",
            brand="LensMarket Test",
            is_published=True,
        )

        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="INVOICE-TEST-001",
            price=Decimal("200.00"),
            stock=5,
        )

        self.order = Order.objects.create(
            user=self.customer,
            payment_method=Order.PaymentMethod.COD,
            payment_status=Order.PaymentStatus.PENDING,
            recipient_name="Invoice Test Customer",
            phone="9000000070",
            address_line1="12 Test Road",
            address_line2="Apartment 4B",
            area="Test Area",
            landmark="Near Test Park",
            city="Kochi",
            district="Ernakulam",
            state="Kerala",
            postal_code="682001",
            subtotal=Decimal("200.00"),
            discount_amount=Decimal("10.00"),
            shipping_fee=Decimal("0.00"),
            total_amount=Decimal("190.00"),
        )

        self.order_item = OrderItem.objects.create(
            order=self.order,
            variant=self.variant,
            product_name=self.product.name,
            brand=self.product.brand,
            variant_name=self.variant.name,
            sku=self.variant.sku,
            condition="new",
            condition_grade="A",
            unit_price=Decimal("200.00"),
            quantity=1,
        )

        self.url = reverse(
            "order-invoice",
            kwargs={"order_id": self.order.id},
        )

        self.client.force_authenticate(user=self.customer)

    def test_customer_can_download_own_invoice(self):
        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response["Content-Type"],
            "application/pdf",
        )

        self.assertIn(
            "attachment",
            response["Content-Disposition"],
        )

        self.assertIn(
            str(self.order.order_number),
            response["Content-Disposition"],
        )

        self.assertEqual(
            response["Cache-Control"],
            "private, no-store",
        )

        pdf_content = b"".join(response.streaming_content)

        self.assertTrue(pdf_content.startswith(b"%PDF-"))
        self.assertGreater(len(pdf_content), 500)

    def test_unauthenticated_user_cannot_download_invoice(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertIn(
            response.status_code,
            [
                status.HTTP_401_UNAUTHORIZED,
                status.HTTP_403_FORBIDDEN,
            ],
        )

    def test_other_customer_cannot_download_invoice(self):
        self.client.force_authenticate(user=self.other_customer)

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )