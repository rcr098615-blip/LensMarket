from rest_framework import serializers
from .models import Category


class CategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = Category

        fields = [
            "id",
            "name",
            "description",
            "deleted_at",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "deleted_at",
            "created_at",
            "updated_at",
        ]
    def validate_name(self, value):
            value = " ".join(value.split())
            allowed_punctuation = set("&'’-/()")
            if not any(char.isalpha() for char in value):
                raise serializers.ValidationError("Category name must contain at least one letter.")

            if not all(char.isalnum()or char.isspace()or char in allowed_punctuation for char in value):
                raise serializers.ValidationError("Category name contains invalid characters.")

            return value