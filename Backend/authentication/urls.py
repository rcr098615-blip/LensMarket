from django.urls import path
from .views import (
    RegistrationView,
    EmailVerificationView,
    LoginView,CurrentUserView,
    ResendRegistrationOTPView,
    LogoutView,ForgotPasswordView,
    ResetPasswordView,
    EmailChangeVerifyView,
    EmailChangeRequestView,
    ResendPasswordResetOTPView,
    )
from rest_framework_simplejwt.views import TokenRefreshView

urlpatterns = [
    path("register/",RegistrationView.as_view(),name="register"),
    path("verify-email/",EmailVerificationView.as_view(),name="verify-email"),
    path("login/",LoginView.as_view(),name="login"),
    path("me/",CurrentUserView.as_view(),name="current-user"),
    path("resend-otp/",ResendRegistrationOTPView.as_view(),name="resend-otp"),
    path("token/refresh/",TokenRefreshView.as_view(),name="token-refresh"),
    path("logout/",LogoutView.as_view(),name="logout"),
    path("forgot-password/",ForgotPasswordView.as_view(),name="forgot-password"),
    path("resend-password-reset-otp/",ResendPasswordResetOTPView.as_view(),name="resend-password-reset-otp",),
    path("reset-password/",ResetPasswordView.as_view(),name="reset-password"),
    path("email/change/",EmailChangeRequestView.as_view(),name="email-change"),
    path("email/verify-change/",EmailChangeVerifyView.as_view(),name="verify-email-change",),
]


