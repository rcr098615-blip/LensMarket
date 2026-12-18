from rest_framework import serializers

from wishlist.models import WishlistItem

from catalog.serializers import (
    CustomerProductListSerializer,
    CustomerProductVariantSerializer,
)

from catalog.models import Product
class WishlistProductSerializer(CustomerProductListSerializer):

    variants = CustomerProductVariantSerializer(
    source="public_variants",
    many=True,
    read_only=True
    )
    starting_price = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True,
        allow_null=True
    )

    is_available = serializers.SerializerMethodField()

    def get_is_available(self, obj):

        active_variants = getattr(
            obj,
            "public_variants",
            []
        )

        return bool(
            obj.is_active
            and obj.is_published
            and obj.deleted_at is None
            and obj.category.deleted_at is None
            and any(variant.stock > 0 for variant in active_variants)
        )

    class Meta(CustomerProductListSerializer.Meta):

        fields = CustomerProductListSerializer.Meta.fields + [
            "is_available",
            "variants",
            ]


class WishlistItemSerializer(serializers.ModelSerializer):

    product = WishlistProductSerializer(read_only=True)

    class Meta:

        model = WishlistItem

        fields = [
            "id",
            "product",
            "created_at",
        ]

        read_only_fields = fields

class AddWishlistItemSerializer(serializers.Serializer):

    product_id = serializers.IntegerField(min_value=1)

    def validate(self, attrs):

        try:
            product = Product.objects.select_related(
                "category"
            ).get(pk=attrs["product_id"])

        except Product.DoesNotExist:
            raise serializers.ValidationError({
                "product_id": "Selected product does not exist."
            })

        if (
            not product.is_active
            or not product.is_published
            or product.deleted_at is not None
            or product.category.deleted_at is not None
        ):
            raise serializers.ValidationError({
                "product_id": "This product is currently unavailable."
            })

        attrs["product"] = product

        return attrs