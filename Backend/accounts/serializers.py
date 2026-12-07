from rest_framework import serializers
from accounts.models import User,Address
from accounts.validators import (validate_person_name,normalize_indian_phone,)
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError




MAX_PROFILE_IMAGE_SIZE = 5 * 1024 * 1024

class ProfileSerializer(serializers.ModelSerializer):

    first_name = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    last_name = serializers.CharField(
        max_length=150,
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    phone = serializers.CharField(
        max_length=30,
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    remove_profile_image = serializers.BooleanField(
        write_only=True,
        required=False,
    )

    class Meta:
        model = User
        fields = [
            "first_name",
            "last_name",
            "email",
            "phone",
            "profile_image",
            "email_verified",
            "role",
            "updated_at",
            "remove_profile_image",
        ]

        read_only_fields = [
            "email",
            "email_verified",
            "role",
            "updated_at",
        ]

    def validate_first_name(self, value):
        return validate_person_name(value)

    def validate_last_name(self, value):
        return validate_person_name(value)

    def validate_phone(self, value):
        normalized_phone = normalize_indian_phone(value)

        # Exclude the current user when checking uniqueness.
        existing_users = User.objects.filter(phone=normalized_phone)

        if self.instance:
            existing_users = existing_users.exclude(
                pk=self.instance.pk
            )

        if existing_users.exists():
            raise serializers.ValidationError(
                "This phone number is already registered."
            )

        return normalized_phone

    def validate_profile_image(self, value):
        if value.size > MAX_PROFILE_IMAGE_SIZE:
            raise serializers.ValidationError(
                "Image size not accepted."
            )

        return value

    def update(self, instance, validated_data):
        removed_profile_image = validated_data.pop(
            "remove_profile_image", False
        )

        if removed_profile_image:
            validated_data["profile_image"] = ""

        return super().update(instance, validated_data)

    def validate(self, attrs):
        remove_profile_image = attrs.get(
            "remove_profile_image", False
        )

        profile_image = "profile_image" in attrs

        if remove_profile_image and profile_image:
            raise serializers.ValidationError(
                "Removing and uploading together cannot be done."
            )

        return attrs


class AddressSerializer(serializers.ModelSerializer):

    recipient_name = serializers.CharField(
        max_length=150,
        trim_whitespace=True,
    )

    phone = serializers.CharField(
        max_length=30,
        trim_whitespace=True,
    )

    class Meta:
        model = Address

        fields = [
            "id",
            "user",
            "label",
            "recipient_name",
            "phone",
            "address_line1",
            "address_line2",
            "area",
            "landmark",
            "city",
            "district",
            "state",
            "postal_code",
            "country",
            "is_default",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "user",
            "created_at",
            "updated_at",
        ]

    def validate_recipient_name(self, value):
        return validate_person_name(value)

    def validate_phone(self, value):
        return normalize_indian_phone(value)




class ChangePasswordSerializer(serializers.Serializer):

    current_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        allow_blank=False,
    )

    new_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        allow_blank=False,
    )

    confirm_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        allow_blank=False,
    )

    def validate(self, attrs):
        user = self.context["request"].user

        # Verify the existing password.
        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({
                "current_password": "Your current password is incorrect."
            })

        # Ensure both new password entries match.
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({
                "confirm_password": "The new passwords do not match."
            })

        # Prevent changing to the same password.
        if user.check_password(attrs["new_password"]):
            raise serializers.ValidationError({
                "new_password": "Your new password must be different from your current password."
            })

        # Apply the same Django password rules used during registration.
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({
                "new_password": error.messages
            })

        return attrs

    def save(self, **kwargs):
        user = self.context["request"].user

        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])

        return user




class AdminCustomerSerializer(serializers.ModelSerializer):

    class Meta:
        model = User

        fields = [
            "id",
            "first_name",
            "last_name",
            "email",
            "phone",
            "email_verified",
            "is_active",
            "date_joined",
            "last_login",
        ]

        read_only_fields = fields


class AdminCustomerStatusSerializer(serializers.ModelSerializer):

    reason = serializers.CharField(
        write_only=True,
        max_length=500,
        trim_whitespace=True
    )

    class Meta:
        model = User

        fields = [
            "id",
            "is_active",
            "reason",
        ]

        read_only_fields = ["id"]

    def validate(self, attrs):
        if "is_active" not in attrs:
            raise serializers.ValidationError({
                "is_active": "Account status is required."
            })

        if not attrs.get("reason"):
            raise serializers.ValidationError({
                "reason": "Please provide a reason for this action."
            })

        return attrs

    def update(self, instance, validated_data):
        # Reason belongs to the history record, not the User model.
        validated_data.pop("reason", None)

        return super().update(instance, validated_data)