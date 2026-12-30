import secrets
from django.contrib.auth.hashers import make_password,check_password
from .models import AuthOTP
from django.utils import timezone
from datetime import timedelta
from django.core.mail import send_mail
from django.conf import settings
import textwrap
import jwt
from django.db import transaction
from rest_framework.exceptions import APIException, ValidationError
from rest_framework_simplejwt.token_blacklist.models import (OutstandingToken,BlacklistedToken,)
import logging




MAX_OTP_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS =60
logger = logging.getLogger(__name__)


class OTPEmailDeliveryError(APIException):
    status_code = 503
    default_detail = "We couldn't send your verification email. Please try again."
    default_code = "otp_email_delivery_failed"

def generate_otp_code():

    number = secrets.randbelow(1000000)

    return f"{number:06d}"

def hash_otp_code(otp_code):

   return make_password(otp_code)


def send_otp_email(recipient_email, otp_code):
    message = textwrap.dedent(f"""
        Hello!

        Thank you for registering with LensMarket.
        Your verification code is:

        {otp_code}

        This code expires in 5 minutes.
        Please do not share this code with anyone.
        If you didn't request this code, you can ignore this email.

        Regards,
        LensMarket Team
    """)
    return send_mail(
        subject="Your LensMarket Verification Code",
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient_email],
        fail_silently=False,
    )


def send_password_reset_email(recipient_email, otp_code):
    message = textwrap.dedent(f"""
        Hello!

        Your verification code is:

        {otp_code}

        This code expires in 5 minutes.
        Please do not share this code with anyone.
        If you didn't request this code, you can ignore this email.

        Regards,
        LensMarket Team
    """)
    return send_mail(
        subject="Reset Your LensMarket Password",
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient_email],
        fail_silently=False,
    )


def send_email_change_otp(recipient_email, otp_code):
    message = textwrap.dedent(f"""
        Hello!

        Someone requested to change the primary email
        address associated with a LensMarket account.

        Your verification code is:

        {otp_code}

        This code expires in 5 minutes.

        If you did not request this change, you can ignore
        this email. Your existing email address remains unchanged.

        Please do not share this code with anyone.

        Regards,
        LensMarket Team
    """)
    return send_mail(
        subject="Verify Your New LensMarket Email Address",
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient_email],
        fail_silently=False,
    )


def create_otp_record(user, purpose, target_email=""):
    otp_code = generate_otp_code()
    code_hash = hash_otp_code(otp_code)
    expires_at = timezone.now() + timedelta(minutes=5)

    AuthOTP.objects.filter(
        user=user,
        purpose=purpose,
        is_used=False,
        is_invalidated=False,
    ).update(is_invalidated=True)

    AuthOTP.objects.create(
        user=user,
        purpose=purpose,
        code_hash=code_hash,
        target_email=target_email,
        expires_at=expires_at,
    )

    return otp_code


def deliver_otp_email(user, purpose, recipient_email, otp_code, sender):
    try:
        sent_count = sender(recipient_email, otp_code)
        if sent_count != 1:
            raise RuntimeError("Email backend did not accept exactly one message.")
    except Exception as error:
        logger.exception(
            "OTP email delivery failed for user ID %s (purpose %s).",
            user.pk,
            purpose,
        )
        raise OTPEmailDeliveryError() from error


def _can_resend_otp(user, purpose):
    latest_otp = AuthOTP.objects.filter(
        user=user,
        purpose=purpose,
    ).order_by("-created_at", "-pk").first()

    if latest_otp is None:
        return True

    cooldown_ends_at = (
        latest_otp.created_at +
        timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS)
    )
    return timezone.now() >= cooldown_ends_at


def can_resend_registration_otp(user):
    return _can_resend_otp(user, AuthOTP.Purpose.REGISTRATION)


def can_resend_password_reset_otp(user):
    return _can_resend_otp(user, AuthOTP.Purpose.PASSWORD_RESET)


def can_resend_email_change_otp(user):
    return _can_resend_otp(user, AuthOTP.Purpose.EMAIL_CHANGE)


@transaction.atomic
def issue_registration_otp(user, *, enforce_cooldown=False):
    locked_user = type(user).objects.select_for_update().get(pk=user.pk)

    if enforce_cooldown and not can_resend_registration_otp(locked_user):
        return False

    otp_code = create_otp_record(
        locked_user,
        AuthOTP.Purpose.REGISTRATION,
    )
    deliver_otp_email(
        locked_user,
        AuthOTP.Purpose.REGISTRATION,
        locked_user.email,
        otp_code,
        send_otp_email,
    )
    return True


@transaction.atomic
def issue_password_reset_otp(user):
    locked_user = type(user).objects.select_for_update().get(pk=user.pk)

    if not can_resend_password_reset_otp(locked_user):
        return False

    otp_code = create_otp_record(
        locked_user,
        AuthOTP.Purpose.PASSWORD_RESET,
    )
    deliver_otp_email(
        locked_user,
        AuthOTP.Purpose.PASSWORD_RESET,
        locked_user.email,
        otp_code,
        send_password_reset_email,
    )
    return True


@transaction.atomic
def issue_email_change_otp(user, target_email):
    locked_user = type(user).objects.select_for_update().get(pk=user.pk)

    if not can_resend_email_change_otp(locked_user):
        return False

    otp_code = create_otp_record(
        locked_user,
        AuthOTP.Purpose.EMAIL_CHANGE,
        target_email=target_email,
    )
    deliver_otp_email(
        locked_user,
        AuthOTP.Purpose.EMAIL_CHANGE,
        target_email,
        otp_code,
        send_email_change_otp,
    )
    return True


@transaction.atomic
def verify_otp_code(user, purpose, submitted_code, target_email=None):
    locked_user = type(user).objects.select_for_update().get(pk=user.pk)

    otp_records = AuthOTP.objects.select_for_update().filter(
        user=locked_user,
        purpose=purpose,
        is_used=False,
        is_invalidated=False,
    )

    if target_email is not None:
        otp_records = otp_records.filter(
            target_email__iexact=target_email
        )

    record = otp_records.order_by("-created_at", "-pk").first()

    if record is None:
        return False

    if record.expires_at <= timezone.now():
        return False

    if record.attempts >= MAX_OTP_ATTEMPTS:
        record.is_invalidated = True
        record.save(update_fields=["is_invalidated"])
        return False

    if not check_password(submitted_code, record.code_hash):
        record.attempts += 1
        if record.attempts >= MAX_OTP_ATTEMPTS:
            record.is_invalidated = True
        record.save(update_fields=["attempts", "is_invalidated"])
        return False

    record.is_used = True
    record.save(update_fields=["is_used"])
    return True


def revoke_other_sessions(user, current_session_id):


    if not current_session_id:
        raise ValidationError({
            "detail": (
                "Your login session is outdated. "
                "Please sign in again before changing your password."
            )
        })

    revoked_count = 0

    with transaction.atomic():

        outstanding_tokens = OutstandingToken.objects.select_for_update().filter(
            user=user,
            expires_at__gt=timezone.now(),
        )

        for outstanding in outstanding_tokens.iterator():

            try:
                claims = jwt.decode(
                    outstanding.token,
                    options={
                        "verify_signature": False,
                        "verify_exp": False,
                    }
                )

            except jwt.InvalidTokenError:
                claims = {}

            token_session_id = claims.get("sid")

            # Preserve the current device.
            # Revoke every other session, including older tokens
            # that were issued before session IDs were introduced.
            if token_session_id != current_session_id:

                _, created = BlacklistedToken.objects.get_or_create(
                    token=outstanding
                )

                if created:
                    revoked_count += 1

    return revoked_count


def revoke_all_sessions(user):

    revoked_count = 0

    with transaction.atomic():

        outstanding_tokens = OutstandingToken.objects.select_for_update().filter(
            user=user,
            expires_at__gt=timezone.now(),
        )

        for outstanding in outstanding_tokens.iterator():

            _, created = BlacklistedToken.objects.get_or_create(
                token=outstanding
            )

            if created:
                revoked_count += 1

    return revoked_count



def send_password_change_notification(user):

    message = textwrap.dedent(f"""
        Hello {user.first_name or "LensMarket customer"},

        Your LensMarket account password has been successfully changed.

        If you made this change, no further action is required.

        If you did not make this change, please visit LensMarket
        and use the Forgot Password option to secure your account.

        Please do not share your account credentials with anyone.

        Regards,
        LensMarket Team
    """)

    try:
        sent_count = send_mail(
            subject="Your LensMarket Password Was Changed",
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[user.email],
            fail_silently=False,
        )

        if sent_count != 1:
            logger.warning(
                "Password-change notification was not sent for user ID %s.",
                user.pk,
            )
            return False

        return True

    except Exception:
        logger.exception(
            "Failed to send password-change notification for user ID %s.",
            user.pk,
        )
        return False



def send_email_change_notification(user, old_email, new_email):

    message = textwrap.dedent(f"""
        Hello {user.first_name or "LensMarket customer"},

        The primary email address associated with your
        LensMarket account has been changed.

        Previous email: {old_email}
        New email: {new_email}

        If you made this change, no further action is required.

        If you did not authorize this change, please contact
        LensMarket support immediately and secure your account.

        Regards,
        LensMarket Team
    """)

    try:
        sent_count = send_mail(
            subject="Your LensMarket Email Address Was Changed",
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[old_email],
            fail_silently=False,
        )

        if sent_count != 1:
            logger.warning(
                "Email-change notification was not sent for user ID %s.",
                user.pk,
            )
            return False

        return True

    except Exception:
        logger.exception(
            "Failed to send email-change notification for user ID %s.",
            user.pk,
        )
        return False