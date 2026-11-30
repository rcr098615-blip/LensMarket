from rest_framework import generics
from rest_framework.permissions import AllowAny,IsAuthenticated
from .serializers import RegistrationSerializer,EmailVerificationSerializer,LoginSerializer,ResendRegistrationOTPSerializer,LogoutSerializer,ForgotPasswordSerializer,ResetPasswordSerializer
from authentication.services import issue_registration_otp,issue_password_reset_otp
from rest_framework.response import Response
from rest_framework import status
from accounts.models  import User
from authentication.models import AuthOTP
from .services import verify_otp_code,can_resend_registration_otp
from rest_framework_simplejwt.views import TokenObtainPairView


class RegistrationView(generics.CreateAPIView):
    permission_classes = [AllowAny]
    serializer_class = RegistrationSerializer

    def perform_create(self,serializer):

        user = serializer.save()
        issue_registration_otp(user)



class EmailVerificationView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = EmailVerificationSerializer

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



class CurrentUserView(generics.GenericAPIView):

    permission_classes = [IsAuthenticated]
    def get(self,request):
        return Response({"email":request.user.email})



class ResendRegistrationOTPView(generics.GenericAPIView):

    permission_classes = [AllowAny]
    serializer_class = ResendRegistrationOTPSerializer

    def post(self,request):

        serializer = self.get_serializer(data = request.data)
        serializer.is_valid(raise_exception = True)
        validated_data = serializer.validated_data

        email = validated_data['email']
        user = User.objects.filter(email=email).first()

        if user :
            if user.email_verified:
                pass
            else :
                if can_resend_registration_otp(user):
                    issue_registration_otp(user)

        return Response({"detail": "If an eligible account exists, a verification code will be sent."})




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

    def post(self,request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        account = User.objects.filter(email__iexact=email).first()

        if account :
            if account.is_active and account.email_verified:
                issue_password_reset_otp(account)

        return Response({"message":"If an account exists, password reset instructions will be sent."},status=status.HTTP_200_OK)





class ResetPasswordView(generics.GenericAPIView):
    permission_classes = [AllowAny]
    serializer_class = ResetPasswordSerializer

    def post(self,request):
        serializer = self.get_serializer(data = request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email']
        otp_code = serializer.validated_data['otp_code']
        new_password = serializer.validated_data['new_password']
        user = User.objects.filter(email__iexact=email).first()
        if user and user.is_active and user.email_verified:
            otp_valid = verify_otp_code(user,AuthOTP.Purpose.PASSWORD_RESET,otp_code)

            if otp_valid:
                user.set_password(new_password)
                user.save(update_fields=['password'])
                return Response({"detail":"Password reset successfully."},status=status.HTTP_200_OK)
            else:
                return Response({"message":"OTP Invalid or expired"},status=status.HTTP_400_BAD_REQUEST)

        else:
            return Response({"message":"OTP Invalid or expired"},status=status.HTTP_400_BAD_REQUEST)
