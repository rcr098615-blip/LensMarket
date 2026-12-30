import logging

from rest_framework import generics
from rest_framework.permissions import (AllowAny,IsAuthenticated)
from .serializers import (
    RegistrationSerializer,
    EmailVerificationSerializer,
    LoginSerializer,
    ResendRegistrationOTPSerializer,
    LogoutSerializer,
    ForgotPasswordSerializer,
    ResetPasswordSerializer,
    EmailChangeRequestSerializer,
    EmailChangeVerifySerializer,
)
from authentication.services import (
    issue_registration_otp,
    issue_password_reset_otp,
    revoke_all_sessions,
    send_password_change_notification,
    verify_otp_code,
    can_resend_registration_otp,
    can_resend_email_change_otp,
    issue_email_change_otp,
    send_email_change_notification,
    revoke_other_sessions,
    can_resend_password_reset_otp,
)
from rest_framework.response import Response
from rest_framework import status
from accounts.models  import User
from authentication.models import AuthOTP
from rest_framework_simplejwt.views import TokenObtainPairView
from django.db import transaction,IntegrityError

logger = logging.getLogger(__name__)

class RegistrationView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegistrationSerializer
    throttle_scope = "auth_registration"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        # Keep the customer as an unverified pending account if email delivery
        # fails. OTP creation and invalidation are atomic in the service layer.
        user = serializer.save()

        try:
            issue_registration_otp(user)
        except Exception:
            logger.exception(
                "Registration OTP delivery failed for user ID %s.",
                user.pk,
            )
            return Response(
                {
                    "code": "registration_email_delivery_failed",
                    "detail": (
                        "Your account was created, but we couldn't send "
                        "the verification email. Continue to verification "
                        "and request a new code."
                    ),
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        data = serializer.data
        headers = self.get_success_headers(data)
        return Response(data, status=status.HTTP_201_CREATED, headers=headers)



class EmailVerificationView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = EmailVerificationSerializer
    throttle_scope = "auth_email_verify"

    def post(self,request):

        serializer = self.get_serializer(data = request.data)
        serializer.is_valid(raise_exception=True)
        validated_data = serializer.validated_data

        email = validated_data['email']
        otp_code = validated_data['otp_code']

        user = User.objects.get(email=email)


        otp_is_valid = verify_otp_code(user,AuthOTP.Purpose.REGISTRATION,otp_code)

        if otp_is_valid :
            user.email_verified = True
            user.save(update_fields=["email_verified"])
            return Response({"detail":"Email verified successfully."},status=status.HTTP_200_OK)

        else:
            return Response({"message":"Invalid or expired verification code."},status=status.HTTP_400_BAD_REQUEST)




class LoginView(TokenObtainPairView):
    permission_classes =  [AllowAny]
    serializer_class = LoginSerializer
    throttle_scope = "auth_login"



class CurrentUserView(generics.GenericAPIView):

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({
            "id": request.user.id,
            "email": request.user.email,
            "first_name": request.user.first_name,
            "last_name": request.user.last_name,
            "role": request.user.role,
            "is_staff": request.user.is_staff,
        })



class ResendRegistrationOTPView(generics.GenericAPIView):

    permission_classes = [AllowAny]
    serializer_class = ResendRegistrationOTPSerializer
    throttle_scope = "auth_registration"

    def post(self,request):

        serializer = self.get_serializer(data = request.data)
        serializer.is_valid(raise_exception = True)
        validated_data = serializer.validated_data

        email = validated_data['email']
        user = User.objects.filter(email=email).first()

        if user and not user.email_verified:
            if can_resend_registration_otp(user):
                try:
                    issue_registration_otp(user, enforce_cooldown=True)
                except Exception:
                    logger.exception(
                        "Registration OTP resend failed for user ID %s.",
                        user.pk,
                    )

        return Response(
            {"detail": "If an eligible account exists, a verification code will be sent."},
            status=status.HTTP_200_OK,
        )




class LogoutView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = LogoutSerializer

    def post(self,request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated_refresh_token=serializer.validated_data['refresh']
        validated_refresh_token.blacklist()
        return Response({"message":"Successfully Logged Out."},status = status.HTTP_200_OK)




class ForgotPasswordView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = ForgotPasswordSerializer
    throttle_scope = "auth_password_reset_request"

    def post(self,request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        account = User.objects.filter(email__iexact=email).first()

        if account and account.is_active and account.email_verified:
            if can_resend_password_reset_otp(account):
                try:
                    issue_password_reset_otp(account)
                except Exception:
                    # Preserve the generic response to avoid revealing whether
                    # an email address belongs to an eligible account.
                    logger.exception(
                        "Password-reset email delivery failed for user ID %s.",
                        account.pk,
                    )

        return Response(
            {"message": "If an account exists, password reset instructions will be sent."},
            status=status.HTTP_200_OK,
        )


class ResendPasswordResetOTPView(generics.GenericAPIView):

    permission_classes = [AllowAny]
    serializer_class = ForgotPasswordSerializer
    throttle_scope = "auth_password_reset_request"

    def post(self, request):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]

        account = User.objects.filter(
            email__iexact=email
        ).first()

        if account and account.is_active and account.email_verified:
            if can_resend_password_reset_otp(account):
                try:
                    issue_password_reset_otp(account)
                except Exception:
                    logger.exception(
                        "Password-reset OTP resend failed for user ID %s.",
                        account.pk,
                    )

        return Response(
            {
                "message": (
                    "If an eligible account exists, "
                    "a password reset code will be sent."
                )
            },
            status=status.HTTP_200_OK,
        )

class ResetPasswordView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = ResetPasswordSerializer
    throttle_scope = "auth_password_reset_confirm"

    def post(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        otp_code = serializer.validated_data["otp_code"]
        new_password = serializer.validated_data["new_password"]

        user = User.objects.filter(email__iexact=email).first()

        if not user or not user.is_active or not user.email_verified:
            return Response(
                {"message": "OTP Invalid or expired"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():

            otp_valid = verify_otp_code(
                user,
                AuthOTP.Purpose.PASSWORD_RESET,
                otp_code,
            )

            if not otp_valid:
                return Response(
                    {"message": "OTP Invalid or expired"},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            user.set_password(new_password)
            user.save(update_fields=["password"])

            revoke_all_sessions(user)
            transaction.on_commit(lambda: send_password_change_notification(user))

        return Response(
            {
                "detail": (
                    "Password reset successfully. "
                    "All other sessions have been signed out."
                )
            },
            status=status.HTTP_200_OK,
        )



class EmailChangeRequestView(generics.GenericAPIView):

    permission_classes = [IsAuthenticated]
    serializer_class = EmailChangeRequestSerializer
    throttle_scope = "auth_email_change_request"

    def post(self, request):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = request.user
        new_email = serializer.validated_data["new_email"]

        if not user.is_active or not user.email_verified:
            return Response(
                {"detail": "Your account must have a verified email address."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not can_resend_email_change_otp(user):
            return Response(
                {
                    "detail": (
                        "Please wait 60 seconds before requesting "
                        "another verification code."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        if not issue_email_change_otp(user, new_email):
            return Response(
                {
                    "detail": (
                        "Please wait 60 seconds before requesting "
                        "another verification code."
                    )
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
            )

        return Response(
            {
                "detail": (
                    "A verification code has been sent to your new email address."
                )
            },
            status=status.HTTP_200_OK,
        )



class EmailChangeVerifyView(generics.GenericAPIView):

    permission_classes = [IsAuthenticated]
    serializer_class = EmailChangeVerifySerializer
    throttle_scope = "auth_email_change_verify"

    def post(self, request):

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        new_email = serializer.validated_data["new_email"]
        otp_code = serializer.validated_data["otp_code"]

        current_session_id = (
            request.auth.get("sid") if request.auth else None
        )

        if not current_session_id:
            return Response(
                {"detail": "Your session is outdated. Please sign in again."},
                status=status.HTTP_401_UNAUTHORIZED,
            )

        try:
            with transaction.atomic():

                user = User.objects.select_for_update().get(
                    pk=request.user.pk
                )

                if not user.is_active or not user.email_verified:
                    return Response(
                        {"detail": "Your account is not eligible for this change."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if User.objects.filter(
                    email__iexact=new_email
                ).exclude(pk=user.pk).exists():
                    return Response(
                        {
                            "new_email": [
                                "This email address is already registered."
                            ]
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                if new_email.casefold() == user.email.casefold():
                    return Response(
                        {"new_email": ["This is already your primary email."]},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                otp_valid = verify_otp_code(
                    user,
                    AuthOTP.Purpose.EMAIL_CHANGE,
                    otp_code,
                    target_email=new_email,
                )

                if not otp_valid:
                    return Response(
                        {"detail": "Invalid or expired verification code."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

                old_email = user.email

                user.email = new_email
                user.save(update_fields=["email"])

                revoke_other_sessions(user, current_session_id)

                transaction.on_commit(
                    lambda: send_email_change_notification(
                        user,
                        old_email,
                        new_email,
                    )
                )

        except IntegrityError:
            return Response(
                {
                    "new_email": [
                        "This email address is already registered."
                    ]
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {
                "detail": "Your primary email address has been changed successfully.",
                "email": new_email,
            },
            status=status.HTTP_200_OK,
        )