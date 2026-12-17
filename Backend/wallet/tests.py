from datetime import timedelta
from decimal import Decimal

from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APITestCase

from accounts.models import User
from orders.models import Order
from wallet.models import Wallet, WalletTransaction
from rest_framework.exceptions import ValidationError
from wallet.services import debit_wallet




class WalletOverviewAPITests(APITestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="wallet-test@example.com",
            password="TestPassword123",
            phone="9000000001",
        )

        self.url = reverse("wallet-overview")

        self.client.force_authenticate(
            user=self.customer
        )

    def test_wallet_is_created_for_new_customer(self):

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data["balance"],
            "0.00"
        )

        self.assertTrue(
            Wallet.objects.filter(
                user=self.customer
            ).exists()
        )

    def test_existing_wallet_balance_is_returned(self):

        Wallet.objects.create(
            user=self.customer,
            balance=Decimal("1998.00")
        )

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(
            response.data["balance"],
            "1998.00"
        )

    def test_wallet_overview_requires_authentication(self):

        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED
        )


class WalletTransactionHistoryAPITests(APITestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="history-test@example.com",
            password="TestPassword123",
            phone="9000000002",
        )

        self.wallet = Wallet.objects.create(
            user=self.customer,
            balance=Decimal("500.00")
        )

        self.order = Order.objects.create(
            user=self.customer,
            payment_method=Order.PaymentMethod.COD,
            recipient_name="Test Customer",
            phone="9000000002",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
        )

        self.url = reverse("wallet-transactions")

        self.client.force_authenticate(
            user=self.customer
        )

    def create_transaction(self):
        return WalletTransaction.objects.create(
            wallet=self.wallet,
            transaction_type=WalletTransaction.TransactionType.DEBIT,
            purpose=WalletTransaction.Purpose.ORDER_PAYMENT,
            amount=Decimal("100.00"),
            order=self.order,
        )

    def test_empty_transaction_history(self):

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(response.data["count"], 0)
        self.assertEqual(response.data["results"], [])

    def test_customer_can_view_transactions(self):

        transaction = self.create_transaction()

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(response.data["count"], 1)
        self.assertEqual(
            response.data["results"][0]["id"],
            transaction.id
        )

        self.assertEqual(
            response.data["results"][0]["amount"],
            "100.00"
        )

    def test_transactions_are_returned_newest_first(self):

        older = self.create_transaction()
        newer = self.create_transaction()

        now = timezone.now()

        WalletTransaction.objects.filter(
            pk=older.pk
        ).update(
            created_at=now - timedelta(days=1)
        )

        WalletTransaction.objects.filter(
            pk=newer.pk
        ).update(
            created_at=now
        )

        response = self.client.get(self.url)

        returned_ids = [
            item["id"]
            for item in response.data["results"]
        ]

        self.assertEqual(
            returned_ids,
            [newer.id, older.id]
        )

    def test_transactions_are_paginated(self):

        for _ in range(12):
            self.create_transaction()

        response = self.client.get(self.url)

        self.assertEqual(response.data["count"], 12)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertIsNotNone(response.data["next"])

        second_page = self.client.get(
            self.url + "?page=2"
        )

        self.assertEqual(
            len(second_page.data["results"]),
            2
        )

        self.assertIsNotNone(
            second_page.data["previous"]
        )

    def test_customer_cannot_view_another_customers_transactions(self):

        other_customer = User.objects.create_user(
        email="other-customer@example.com",
        password="TestPassword123",
        phone="9000000003",
        )

        other_wallet = Wallet.objects.create(
        user=other_customer,
        balance=Decimal("100.00")
        )

        other_order = Order.objects.create(
        user=other_customer,
        payment_method=Order.PaymentMethod.COD,
        recipient_name="Other Customer",
        phone="9000000003",
        address_line1="Other Address",
        city="Kochi",
        state="Kerala",
        postal_code="682001",
        )

        WalletTransaction.objects.create(
        wallet=other_wallet,
        transaction_type=WalletTransaction.TransactionType.DEBIT,
        purpose=WalletTransaction.Purpose.ORDER_PAYMENT,
        amount=Decimal("100.00"),
        order=other_order,
        )

        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 0)
        self.assertEqual(response.data["results"], [])

    def test_inactive_customer_cannot_access_wallet(self):

        self.customer.is_active = False
        self.customer.save(update_fields=["is_active"])

        endpoints = [
        self.url,
        reverse("wallet-overview"),
        ]

        for endpoint in endpoints:
            response = self.client.get(endpoint)

            self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN
            )

    def test_admin_cannot_access_customer_wallet(self):

        admin = User.objects.create_user(
        email="wallet-admin@example.com",
        password="TestPassword123",
        phone="9000000004",
        role=User.Role.ADMIN,
        is_staff=True,
        )

        self.client.force_authenticate(user=admin)

        endpoints = [
        self.url,
        reverse("wallet-overview"),
        ]

        for endpoint in endpoints:
            response = self.client.get(endpoint)

            self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN
            )

    def test_transaction_history_requires_authentication(self):

        self.client.force_authenticate(user=None)

        response = self.client.get(self.url)

        self.assertEqual(
        response.status_code,
        status.HTTP_401_UNAUTHORIZED
        )



class WalletDebitServiceTests(APITestCase):

    def setUp(self):
        self.customer = User.objects.create_user(
            email="debit-test@example.com",
            password="TestPassword123",
            phone="9000000005",
        )

        self.wallet = Wallet.objects.create(
            user=self.customer,
            balance=Decimal("500.00")
        )

        self.order = Order.objects.create(
            user=self.customer,
            payment_method=Order.PaymentMethod.WALLET,
            recipient_name="Test Customer",
            phone="9000000005",
            address_line1="Test Address",
            city="Kochi",
            state="Kerala",
            postal_code="682001",
            total_amount=Decimal("200.00"),
        )

    def test_successful_wallet_debit(self):

        wallet, wallet_transaction, order = debit_wallet(
            user=self.customer,
            order=self.order
        )

        self.assertEqual(wallet.balance, Decimal("300.00"))

        self.assertEqual(
            wallet_transaction.amount,
            Decimal("200.00")
        )

        self.assertEqual(
            wallet_transaction.transaction_type,
            WalletTransaction.TransactionType.DEBIT
        )

        self.assertEqual(
            wallet_transaction.purpose,
            WalletTransaction.Purpose.ORDER_PAYMENT
        )

        self.assertEqual(
            order.payment_status,
            Order.PaymentStatus.PAID
        )

    def test_insufficient_balance_rejects_payment(self):

        self.wallet.balance = Decimal("100.00")
        self.wallet.save()

        with self.assertRaises(ValidationError):
            debit_wallet(
                user=self.customer,
                order=self.order
            )

        self.wallet.refresh_from_db()
        self.order.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("100.00")
        )

        self.assertEqual(
            self.order.payment_status,
            Order.PaymentStatus.PENDING
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )

    def test_duplicate_payment_is_rejected(self):

        debit_wallet(
            user=self.customer,
            order=self.order
        )

        with self.assertRaises(ValidationError):
            debit_wallet(
                user=self.customer,
                order=self.order
            )

        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("300.00")
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            1
        )

    def test_another_customer_cannot_pay_the_order(self):

        other_customer = User.objects.create_user(
            email="other-debit@example.com",
            password="TestPassword123",
            phone="9000000006",
        )

        with self.assertRaises(ValidationError):
            debit_wallet(
                user=other_customer,
                order=self.order
            )

        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )

    def test_cod_order_rejects_wallet_debit(self):

        self.order.payment_method = Order.PaymentMethod.COD
        self.order.save(update_fields=["payment_method"])

        with self.assertRaises(ValidationError):
            debit_wallet(
                user=self.customer,
                order=self.order
            )

        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00")
        )

    def test_cancelled_order_rejects_wallet_debit(self):

        self.order.status = Order.Status.CANCELLED
        self.order.save(update_fields=["status"])

        with self.assertRaises(ValidationError):
            debit_wallet(
                user=self.customer,
                order=self.order
            )

        self.wallet.refresh_from_db()

        self.assertEqual(
            self.wallet.balance,
            Decimal("500.00")
        )

        self.assertEqual(
            WalletTransaction.objects.count(),
            0
        )