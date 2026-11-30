import secrets
from django.contrib.auth.hashers import make_password,check_password
from .models import AuthOTP
from django.utils import timezone
from datetime import timedelta
from django.core.mail import send_mail
from django.conf import settings
import textwrap


MAX_OTP_ATTEMPTS = 5
OTP_RESEND_COOLDOWN_SECONDS =60

def generate_otp_code():

    number = secrets.randbelow(1000000)

    return f"{number:06d}"

def hash_otp_code(otp_code):

   return make_password(otp_code)


def send_otp_email(recipient_email,otp_code):
    message = textwrap.dedent(f"""
        Hello!

        Thank you for registering with LensMarket.
        Your verification code is :

        {otp_code}

        This code expires in 5 minutes.
        Please do not share this code with anyone.
        If you didn't request this code, you can ignore this email.

        Regards,

        LensMarket Team

""")
    send_mail(
        subject="Your LensMarket Verification Code",
        message=message,
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[recipient_email],
        )

def create_otp_record(user,purpose):

    otp_code = generate_otp_code()
    code_hash = hash_otp_code(otp_code)
    expires_at = timezone.now() + timedelta(minutes = 5)

    AuthOTP.objects.filter(user=user,purpose=purpose,is_used = False,is_invalidated=False).update(is_invalidated=True)
    AuthOTP.objects.create(user=user,purpose=purpose,code_hash=code_hash,expires_at=expires_at)

    return otp_code

def verify_otp_code(user,purpose,submitted_code):

    record = AuthOTP.objects.filter(user=user,purpose=purpose,is_used=False,is_invalidated=False).order_by("-created_at").first()

    if record is None :
        return False

    if record.expires_at <= timezone.now():
        return False

    if record.attempts >= MAX_OTP_ATTEMPTS :

        record.is_invalidated=True
        record.save(update_fields=['is_invalidated'])
        return False


    if not check_password(submitted_code,record.code_hash):
        record.attempts+=1
        if  record.attempts >= MAX_OTP_ATTEMPTS :
            record.is_invalidated = True

        record.save(update_fields=['attempts','is_invalidated'])
        return False

    else:
        record.is_used = True
        record.save(update_fields=['is_used'])
        return True



def issue_registration_otp(user):
    new_otp = create_otp_record(user,AuthOTP.Purpose.REGISTRATION)
    send_otp_email(user.email,new_otp)



def can_resend_registration_otp(user):

    latest_otp = AuthOTP.objects.filter(user=user,purpose=AuthOTP.Purpose.REGISTRATION).order_by("-created_at").first()
    if not latest_otp :
        return True
    if timezone.now() < latest_otp.created_at + timedelta(seconds=OTP_RESEND_COOLDOWN_SECONDS) :
        return False
    else:
        return True



def send_password_reset_email(recipient_email,otp_code):

    message = textwrap.dedent(f"""
        Hello !

        Your verification code is :

        {otp_code}

        This code expires in 5 minutes.
        Please do not share this code with anyone.
        If you didn't request this code, you can ignore this email.

        Regards,

        LensMarket Team

""")
    send_mail(
        subject = "Reset Your LensMarket Password.",
        message = message,
        from_email = settings.DEFAULT_FROM_EMAIL,
        recipient_list = [recipient_email]

        )


def issue_password_reset_otp(user):
    otp_purpose = AuthOTP.Purpose.PASSWORD_RESET
    otp_code = create_otp_record(user,otp_purpose)
    send_password_reset_email(user.email,otp_code)
