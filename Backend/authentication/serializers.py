
from rest_framework import serializers
from accounts.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.exceptions import TokenError







class RegistrationSerializer(serializers.ModelSerializer):

    class Meta:
        model = User
        fields = ['first_name','last_name','email','phone','password']
        extra_kwargs = {
            'password':{
                "write_only":True
            }
        }

    def create(self,validated_data):

        return User.objects.create_user(**validated_data)


    def validate(self,attrs):
        user = User(**attrs)

        try :
            validate_password(attrs['password'],user=user)

        except DjangoValidationError as error :
            raise serializers.ValidationError({'password':error.messages})

        return attrs



class EmailVerificationSerializer(serializers.Serializer) :


    email = serializers.EmailField()
    otp_code = serializers.RegexField(r"^\d{6}$")

    def validate_email(self,value):
        try:
          user = User.objects.get(email=value)
          if user.email_verified :
              raise serializers.ValidationError("Email already verified.")
          else:
              return value
        except User.DoesNotExist :

            raise serializers.ValidationError("User doesn't exist.")




class LoginSerializer(TokenObtainPairSerializer):


    def validate(self,attrs):
        token = super().validate(attrs)
        if self.user.email_verified:
            return token
        else:
            raise serializers.ValidationError({"email":"Email not verified"})


class ResendRegistrationOTPSerializer(serializers.Serializer):

    email = serializers.EmailField()



class LogoutSerializer(serializers.Serializer):

    refresh = serializers.CharField(write_only = True)

    def validate(self,attrs):

        try :
            refresh_token =  RefreshToken(attrs['refresh'])

        except TokenError :
            raise serializers.ValidationError({"message":"Invalid or expired refresh token."})

        return {"refresh":refresh_token}




class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()



class ResetPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()
    otp_code = serializers.RegexField(r"^\d{6}$")
    new_password = serializers.CharField(write_only=True)
    confirm_password = serializers.CharField(write_only=True)

    def validate(self,attrs):

        if attrs['new_password'] == attrs['confirm_password']:

            try:
                validate_password(attrs["new_password"])

            except DjangoValidationError as error:
                raise serializers.ValidationError({"new_password":error.messages})

            return attrs
        else:
            raise serializers.ValidationError({"confirm_password": "Passwords do not match."})
