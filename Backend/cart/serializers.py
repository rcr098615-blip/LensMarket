from rest_framework import serializers
from cart.models import Cart, CartItem
from catalog.models import ProductVariant
from decimal import Decimal


class CartItemSerializer(serializers.ModelSerializer):

    variant_id = serializers.IntegerField(
        source="variant.id",
        read_only=True
    )

    product_id = serializers.IntegerField(
    source="variant.product.id",
    read_only=True
    )

    product_name = serializers.CharField(
        source="variant.product.name",
        read_only=True
    )

    variant_name = serializers.CharField(
        source="variant.name",
        read_only=True
    )

    unit_price = serializers.DecimalField(
        source="variant.price",
        max_digits=12,
        decimal_places=2,
        read_only=True
    )

    stock = serializers.IntegerField(
        source="variant.stock",
        read_only=True
    )

    line_total = serializers.SerializerMethodField()

    primary_image = serializers.SerializerMethodField()

    def get_primary_image(self, obj):
        images = getattr(obj.variant.product, "public_images", [])

        primary = next(
        (image for image in images if image.is_primary),
        None
        )

        if primary is None and images:
            primary = images[0]

        return primary.image.url if primary else None

    def get_line_total(self, obj):
        total = obj.variant.price * obj.quantity
        return format(total, ".2f")

    class Meta:
        model = CartItem
        fields = [
            "id",
            "variant_id",
            "product_id",
            "product_name",
            "primary_image",
            "variant_name",
            "unit_price",
            "quantity",
            "stock",
            "line_total",
        ]


class CartSerializer(serializers.ModelSerializer):

    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()

    def get_subtotal(self, obj):
        total = sum(
            (
            item.variant.price * item.quantity
            for item in obj.items.all()
            ),
            start=Decimal("0.00")
        )

        return format(total, ".2f")

    class Meta:
        model = Cart
        fields = [
            "id",
            "items",
            "subtotal",
            "created_at",
            "updated_at",
        ]


class AddCartItemSerializer(serializers.Serializer):
    variant_id = serializers.IntegerField(min_value=1)
    quantity = serializers.IntegerField(min_value=1, default=1)

    def validate(self, attrs):
        try:
            variant = ProductVariant.objects.select_related(
                "product",
                "product__category"
            ).get(pk=attrs["variant_id"])

        except ProductVariant.DoesNotExist:
            raise serializers.ValidationError({
                "variant_id": "Selected product variant does not exist."
            })

        product = variant.product

        if (
            not variant.is_active
            or not product.is_active
            or not product.is_published
            or product.deleted_at is not None
            or product.category.deleted_at is not None
        ):
            raise serializers.ValidationError({
                "variant_id": "This product is currently unavailable."
            })

        if attrs["quantity"] > variant.stock:
            raise serializers.ValidationError({
                "quantity": (
                    f"Only {variant.stock} unit(s) are currently available."
                )
            })

        return attrs



class UpdateCartItemSerializer(serializers.Serializer):
    quantity = serializers.IntegerField(min_value=1)