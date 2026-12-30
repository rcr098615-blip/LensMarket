from datetime import timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from accounts.models import User
from authentication.models import AuthOTP
import json
from unittest.mock import MagicMock, patch
from urllib.error import HTTPError, URLError

from django.core.mail import EmailMessage
from django.test import SimpleTestCase, override_settings

from authentication.email_backend import BrevoEmailBackend
from rest_framework import status
from rest_framework.test import APITestCase
from django.core.cache import cache
from django.contrib.auth.hashers import make_password
from authentication.services import (
    OTPEmailDeliveryError,
    create_otp_record,
    issue_email_change_otp,
    issue_registration_otp,
    verify_otp_code,
)

class PasswordResetCooldownTests(TestCase):

    def setUp(self):
        self.user = User.objects.create_user(
            email="reset-test@example.com",
            password="TestPassword123!",
            phone="9000000010",
            email_verified=True,
        )

        self.forgot_url = reverse("forgot-password")
        self.resend_url = reverse("resend-password-reset-otp")

        self.payload = {
            "email": self.user.email,
        }

    @patch("authentication.services.send_password_reset_email", return_value=1)
    def test_password_reset_respects_cooldown(self, mock_email):

        # First request should create an OTP.
        first_response = self.client.post(
            self.forgot_url,
            self.payload,
            format="json",
        )

        self.assertEqual(first_response.status_code, 200)

        otp_records = AuthOTP.objects.filter(
            user=self.user,
            purpose=AuthOTP.Purpose.PASSWORD_RESET,
        )

        self.assertEqual(otp_records.count(), 1)
        mock_email.assert_called_once()

        # Immediate resend should not create another OTP.
        second_response = self.client.post(
            self.resend_url,
            self.payload,
            format="json",
        )

        self.assertEqual(second_response.status_code, 200)
        self.assertEqual(otp_records.count(), 1)
        self.assertEqual(mock_email.call_count, 1)

        # Simulate the cooldown having elapsed.
        first_otp = otp_records.first()

        AuthOTP.objects.filter(pk=first_otp.pk).update(
            created_at=timezone.now() - timedelta(seconds=61)
        )

        # Resending should now create a new OTP.
        third_response = self.client.post(
            self.resend_url,
            self.payload,
            format="json",
        )

        self.assertEqual(third_response.status_code, 200)
        self.assertEqual(otp_records.count(), 2)
        self.assertEqual(mock_email.call_count, 2)

        first_otp.refresh_from_db()

        self.assertTrue(first_otp.is_invalidated)



@override_settings(
    BREVO_API_KEY="test-api-key",
    DEFAULT_FROM_EMAIL="LensMarket <noreply@example.com>",
    )
class BrevoEmailBackendTests(SimpleTestCase):

    def create_message(self):
        connection = BrevoEmailBackend(timeout=1)

        return EmailMessage(
            subject="LensMarket Test",
            body="Testing Brevo HTTPS integration.",
            from_email=None,
            to=["customer@example.com"],
            connection=connection,
        )

    @patch("authentication.email_backend.urlopen")
    def test_successful_email_delivery(self, mock_urlopen):

        mock_response = MagicMock()
        mock_response.status = 201

        mock_urlopen.return_value.__enter__.return_value = mock_response

        message = self.create_message()

        sent_count = message.send()

        self.assertEqual(sent_count, 1)

        request = mock_urlopen.call_args.args[0]

        payload = json.loads(request.data.decode("utf-8"))

        self.assertEqual(payload["subject"], "LensMarket Test")
        self.assertEqual(
            payload["textContent"],
            "Testing Brevo HTTPS integration."
        )

    @patch("authentication.email_backend.urlopen")
    def test_brevo_http_error_is_handled(self, mock_urlopen):

        mock_urlopen.side_effect = HTTPError(
            url=BrevoEmailBackend.API_URL,
            code=401,
            msg="Unauthorized",
            hdrs=None,
            fp=None,
        )

        message = self.create_message()

        with self.assertRaises(RuntimeError):
            message.send()

    @patch("authentication.email_backend.urlopen")
    def test_network_error_is_handled(self, mock_urlopen):

        mock_urlopen.side_effect = URLError("Connection unavailable")

        message = self.create_message()

        with self.assertRaises(RuntimeError):
            message.send()

    @override_settings(BREVO_API_KEY="")
    @patch("authentication.email_backend.urlopen")
    def test_missing_api_key_prevents_email_request(self, mock_urlopen):

        message = self.create_message()

        with self.assertRaises(RuntimeError):
            message.send()

        mock_urlopen.assert_not_called()

@patch.dict(
    "rest_framework.throttling.ScopedRateThrottle.THROTTLE_RATES",
    {
        "auth_registration": "2/hour",
        "auth_login": "2/minute",
        "auth_email_verify": "2/minute",
        "auth_password_reset_request": "2/hour",
        "auth_password_reset_confirm": "2/hour",
        "auth_email_change_request": "2/minute",
        "auth_email_change_verify": "2/minute",
    },
)
@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "lensmarket-throttle-tests",
        }
    }
)
class AuthenticationThrottleTests(APITestCase):

    def setUp(self):
        cache.clear()

    def assert_throttled_after_two_requests(self, url, payload):

        first = self.client.post(
            url, payload, format="json"
        )

        second = self.client.post(
            url, payload, format="json"
        )

        third = self.client.post(
            url, payload, format="json"
        )

        self.assertNotEqual(
            first.status_code,
            status.HTTP_429_TOO_MANY_REQUESTS,
        )

        self.assertNotEqual(
            second.status_code,
            status.HTTP_429_TOO_MANY_REQUESTS,
        )

        self.assertEqual(
            third.status_code,
            status.HTTP_429_TOO_MANY_REQUESTS,
        )

    def test_registration_throttle(self):

        self.assert_throttled_after_two_requests(
            reverse("register"),
            {},
        )

    def test_login_throttle(self):

        self.assert_throttled_after_two_requests(
            reverse("login"),
            {
                "email": "unknown@example.com",
                "password": "WrongPassword123!",
            },
        )

    def test_email_verification_throttle(self):

        self.assert_throttled_after_two_requests(
            reverse("verify-email"),
            {
                "email": "unknown@example.com",
                "otp_code": "123456",
            },
        )

    def test_password_reset_request_throttle(self):

        self.assert_throttled_after_two_requests(
            reverse("forgot-password"),
            {"email": "unknown@example.com"},
        )

    def test_password_reset_confirmation_throttle(self):

        self.assert_throttled_after_two_requests(
            reverse("reset-password"),
            {
                "email": "unknown@example.com",
                "otp_code": "123456",
                "new_password": "LensMarket-Test-Password-2026!",
                "confirm_password": "LensMarket-Test-Password-2026!",
            },
        )

    def test_registration_and_resend_share_throttle_scope(self):

        first = self.client.post(
        reverse("register"),
        {},
        format="json",
        )

        second = self.client.post(
        reverse("resend-otp"),
        {"email": "unknown@example.com"},
        format="json",
        )

        third = self.client.post(
        reverse("register"),
        {},
        format="json",
        )

        self.assertEqual(first.status_code, 400)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(third.status_code, 429)

    def test_password_reset_endpoints_share_throttle_scope(self):

        first = self.client.post(
            reverse("forgot-password"),
            {"email": "unknown@example.com"},
            format="json",
        )

        second = self.client.post(
            reverse("resend-password-reset-otp"),
            {"email": "unknown@example.com"},
            format="json",
        )

        third = self.client.post(
            reverse("forgot-password"),
            {"email": "unknown@example.com"},
            format="json",
        )

        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(third.status_code, 429)

    @patch("authentication.views.issue_email_change_otp", return_value=True)
    @patch("authentication.views.can_resend_email_change_otp", return_value=True)
    def test_email_change_request_throttle(
        self,
        mock_can_resend,
        mock_issue_otp,
    ):
        user = User.objects.create_user(
            email="email-throttle@example.com",
            password="TestPassword123!",
            phone="9000000031",
            email_verified=True,
        )
        self.client.force_authenticate(user=user)

        self.assert_throttled_after_two_requests(
            reverse("email-change"),
            {
                "new_email": "another@example.com",
                "current_password": "TestPassword123!",
            },
        )
        self.assertEqual(mock_issue_otp.call_count, 2)

    def test_email_change_verification_throttle(self):
        user = User.objects.create_user(
            email="verify-throttle@example.com",
            password="TestPassword123!",
            phone="9000000032",
            email_verified=True,
        )
        self.client.force_authenticate(
            user=user,
            token={"sid": "throttle-test-session"},
        )

        self.assert_throttled_after_two_requests(
            reverse("verify-email-change"),
            {
                "new_email": "another@example.com",
                "otp_code": "123456",
            },
        )


class OTPVerificationTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="otp-test@example.com",
            password="TestPassword123!",
            phone="9000000020",
            email_verified=False,
        )
        self.otp = AuthOTP.objects.create(
            user=self.user,
            purpose=AuthOTP.Purpose.REGISTRATION,
            code_hash=make_password("123456"),
            expires_at=timezone.now() + timedelta(minutes=5),
        )

    def test_correct_otp_is_accepted(self):
        result = verify_otp_code(
            self.user,
            AuthOTP.Purpose.REGISTRATION,
            "123456",
        )
        self.assertTrue(result)
        self.otp.refresh_from_db()
        self.assertTrue(self.otp.is_used)

    def test_used_otp_cannot_be_reused(self):
        first_attempt = verify_otp_code(
            self.user,
            AuthOTP.Purpose.REGISTRATION,
            "123456",
        )
        second_attempt = verify_otp_code(
            self.user,
            AuthOTP.Purpose.REGISTRATION,
            "123456",
        )
        self.assertTrue(first_attempt)
        self.assertFalse(second_attempt)

    def test_five_incorrect_attempts_invalidate_otp(self):
        for _ in range(5):
            self.assertFalse(
                verify_otp_code(
                    self.user,
                    AuthOTP.Purpose.REGISTRATION,
                    "999999",
                )
            )
        self.otp.refresh_from_db()
        self.assertEqual(self.otp.attempts, 5)
        self.assertTrue(self.otp.is_invalidated)


class OTPIssuanceCooldownTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            email="issuance-test@example.com",
            password="TestPassword123!",
            phone="9000000030",
            email_verified=True,
        )

    @patch("authentication.services.send_otp_email", return_value=1)
    def test_registration_otp_respects_cooldown(self, mock_email):
        self.assertTrue(
            issue_registration_otp(self.user, enforce_cooldown=True)
        )
        self.assertFalse(
            issue_registration_otp(self.user, enforce_cooldown=True)
        )
        self.assertEqual(
            AuthOTP.objects.filter(
                user=self.user,
                purpose=AuthOTP.Purpose.REGISTRATION,
            ).count(),
            1,
        )
        mock_email.assert_called_once()

    @patch("authentication.services.send_email_change_otp", return_value=1)
    def test_email_change_otp_respects_cooldown(self, mock_email):
        self.assertTrue(
            issue_email_change_otp(self.user, "new-email@example.com")
        )
        self.assertFalse(
            issue_email_change_otp(self.user, "new-email@example.com")
        )
        self.assertEqual(
            AuthOTP.objects.filter(
                user=self.user,
                purpose=AuthOTP.Purpose.EMAIL_CHANGE,
            ).count(),
            1,
        )
        mock_email.assert_called_once()


class OTPDeliveryFailureTests(APITestCase):
    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            email="delivery-test@example.com",
            password="TestPassword123!",
            phone="9000000040",
            email_verified=True,
        )

    @patch("authentication.services.send_email_change_otp", return_value=0)
    def test_email_change_returns_503_and_rolls_back_otp(self, mock_email):
        self.client.force_authenticate(user=self.user)

        response = self.client.post(
            reverse("email-change"),
            {
                "new_email": "new-delivery@example.com",
                "current_password": "TestPassword123!",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_503_SERVICE_UNAVAILABLE,
        )
        self.assertEqual(
            AuthOTP.objects.filter(
                user=self.user,
                purpose=AuthOTP.Purpose.EMAIL_CHANGE,
            ).count(),
            0,
        )
        mock_email.assert_called_once()


@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "lensmarket-registration-recovery-tests",
        }
    }
)
class RegistrationEmailRecoveryTests(APITestCase):

    def setUp(self):
        self.registration_url = reverse("register")
        self.resend_url = reverse("resend-otp")
        self.payload = {
            "first_name": "Lens",
            "last_name": "Tester",
            "email": "registration-recovery@example.com",
            "phone": "+919876543210",
            "password": "Qz!4rT9vL2mP7xK8",
        }

    @patch("authentication.views.issue_registration_otp", side_effect=RuntimeError("Brevo unavailable"))
    def test_email_delivery_failure_keeps_unverified_account(self, mock_issue_otp):
        response = self.client.post(
            self.registration_url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(
            response.data["code"],
            "registration_email_delivery_failed",
        )

        user = User.objects.get(email=self.payload["email"])
        self.assertFalse(user.email_verified)
        self.assertEqual(
            AuthOTP.objects.filter(
                user=user,
                purpose=AuthOTP.Purpose.REGISTRATION,
            ).count(),
            0,
        )
        mock_issue_otp.assert_called_once()

    def test_failed_otp_delivery_rolls_back_new_code_and_preserves_previous_code(self):
        user = User.objects.create_user(
            email="otp-rollback@example.com",
            password="Qz!4rT9vL2mP7xK8",
            phone="+919876543211",
        )
        previous_code = create_otp_record(
            user,
            AuthOTP.Purpose.REGISTRATION,
        )
        previous_record = AuthOTP.objects.get(
            user=user,
            purpose=AuthOTP.Purpose.REGISTRATION,
        )

        with patch(
            "authentication.services.send_otp_email",
            side_effect=RuntimeError("Brevo unavailable"),
        ):
            with self.assertRaises(OTPEmailDeliveryError):
                issue_registration_otp(user)

        records = AuthOTP.objects.filter(
            user=user,
            purpose=AuthOTP.Purpose.REGISTRATION,
        )
        self.assertEqual(records.count(), 1)
        previous_record.refresh_from_db()
        self.assertFalse(previous_record.is_invalidated)
        self.assertFalse(previous_record.is_used)
        self.assertTrue(previous_code)

    @patch("authentication.services.send_otp_email", return_value=1)
    def test_pending_account_can_request_a_new_code_after_delivery_failure(self, mock_send_email):
        user = User.objects.create_user(
            email="pending-recovery@example.com",
            password="Qz!4rT9vL2mP7xK8",
            phone="+919876543212",
            email_verified=False,
        )

        response = self.client.post(
            self.resend_url,
            {"email": user.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            AuthOTP.objects.filter(
                user=user,
                purpose=AuthOTP.Purpose.REGISTRATION,
                is_used=False,
                is_invalidated=False,
            ).count(),
            1,
        )
        mock_send_email.assert_called_once()

@override_settings(
    CACHES={
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
            "LOCATION": "lensmarket-password-reset-failure-tests",
        }
    }
)
class PasswordResetDeliveryFailureTests(APITestCase):

    def setUp(self):
        cache.clear()
        self.user = User.objects.create_user(
            email="password-reset-delivery@example.com",
            password="Qz!4rT9vL2mP7xK8",
            phone="+919876543213",
            email_verified=True,
        )

    @patch(
        "authentication.views.issue_password_reset_otp",
        side_effect=RuntimeError("Brevo unavailable"),
    )
    def test_forgot_password_keeps_generic_response_when_email_fails(self, mock_issue):
        response = self.client.post(
            reverse("forgot-password"),
            {"email": self.user.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["message"],
            "If an account exists, password reset instructions will be sent.",
        )
        self.assertEqual(
            AuthOTP.objects.filter(
                user=self.user,
                purpose=AuthOTP.Purpose.PASSWORD_RESET,
            ).count(),
            0,
        )
        mock_issue.assert_called_once_with(self.user)

    @patch(
        "authentication.views.issue_password_reset_otp",
        side_effect=RuntimeError("Brevo unavailable"),
    )
    def test_resend_password_reset_keeps_generic_response_when_email_fails(self, mock_issue):
        response = self.client.post(
            reverse("resend-password-reset-otp"),
            {"email": self.user.email},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["message"],
            "If an eligible account exists, a password reset code will be sent.",
        )
        self.assertEqual(
            AuthOTP.objects.filter(
                user=self.user,
                purpose=AuthOTP.Purpose.PASSWORD_RESET,
            ).count(),
            0,
        )
        mock_issue.assert_called_once_with(self.user)

