from rest_framework import serializers
from .models import Category,Product,ProductVariant,ProductImage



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


class CustomerCategorySerializer(serializers.ModelSerializer):

    class Meta:
        model = Category

        fields = [
            "id",
            "name",
        ]


class AdminProductListSerializer(serializers.ModelSerializer):

    category_name = serializers.CharField(
        source="category.name",
        read_only=True
    )

    variants_count = serializers.IntegerField(
        read_only=True
    )

    total_stock = serializers.IntegerField(
        read_only=True,
        allow_null=True
    )

    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "brand",
            "category",
            "category_name",
            "description",
            "variants_count",
            "total_stock",
            "is_active",
            "is_published",
            "created_at",
            "updated_at",
        ]



class CustomerProductListSerializer(serializers.ModelSerializer):

    category_name = serializers.CharField(
        source="category.name",
        read_only=True
    )

    starting_price = serializers.DecimalField(
        max_digits=12,
        decimal_places=2,
        read_only=True
    )

    primary_image = serializers.SerializerMethodField()

    def get_primary_image(self, obj):
        images = getattr(obj, "public_images", [])

        primary = next(
            (image for image in images if image.is_primary),
            None
        )

        if primary is None and images:
            primary = images[0]

        return primary.image.url if primary else None

    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "brand",
            "category_name",
            "starting_price",
            "primary_image",
        ]



class CustomerProductImageSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductImage
        fields = [
            "id",
            "image",
            "alt_text",
            "display_order",
            "is_primary",
        ]


class CustomerProductVariantSerializer(serializers.ModelSerializer):

    is_available = serializers.SerializerMethodField()

    def get_is_available(self, obj):
        return obj.stock > 0

    class Meta:
        model = ProductVariant
        fields = [
            "id",
            "name",
            "condition",
            "condition_grade",
            "price",
            "compare_at_price",
            "is_available",
        ]


class CustomerProductDetailSerializer(serializers.ModelSerializer):

    category_name = serializers.CharField(
        source="category.name",
        read_only=True
    )
    category_id = serializers.IntegerField(read_only=True)

    images = CustomerProductImageSerializer(
        source="public_images",
        many=True,
        read_only=True
    )

    variants = CustomerProductVariantSerializer(
        source="public_variants",
        many=True,
        read_only=True
    )

    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "brand",
            "category_id",
            "category_name",
            "description",
            "highlights",
            "images",
            "variants",
        ]


class AdminProductCreateSerializer(serializers.ModelSerializer):

    category = serializers.PrimaryKeyRelatedField(queryset=Category.objects.filter(deleted_at__isnull=True))
    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "brand",
            "category",
            "description",
            "highlights",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]


class AdminProductDetailSerializer(serializers.ModelSerializer):

    category_name = serializers.CharField(
        source="category.name",
        read_only=True
    )

    class Meta:
        model = Product

        fields = [
            "id",
            "name",
            "brand",
            "category",
            "category_name",
            "description",
            "highlights",
            "is_active",
            "is_published",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate_category(self, value):
        if value.deleted_at is not None:
            raise serializers.ValidationError(
                "Cannot assign a deleted category."
            )

        return value

    def validate(self, attrs):

        will_be_published = attrs.get("is_published",self.instance.is_published)

        if will_be_published:

            has_active_variant = self.instance.variants.filter(is_active=True).exists()

            has_image = self.instance.images.exists()

            if not has_active_variant:
                raise serializers.ValidationError({"is_published": "Add at least one active variant before publishing."})

            if not has_image:
                raise serializers.ValidationError({"is_published": "Upload at least one product image before publishing."})

        return attrs


class AdminProductVariantSerializer(serializers.ModelSerializer):

    class Meta:
        model = ProductVariant

        fields = [
            "id",
            "name",
            "sku",
            "condition",
            "condition_grade",
            "price",
            "compare_at_price",
            "stock",
            "is_active",
            "created_at",
            "updated_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        condition = attrs.get(
            "condition",
            self.instance.condition if self.instance else ProductVariant.Condition.NEW
        )

        grade = attrs.get(
            "condition_grade",
            self.instance.condition_grade if self.instance else ""
        )

        price = attrs.get(
            "price",
            self.instance.price if self.instance else None
        )

        compare_at_price = attrs.get(
            "compare_at_price",
            self.instance.compare_at_price if self.instance else None
        )

        if condition == ProductVariant.Condition.NEW and grade:
            raise serializers.ValidationError({
                "condition_grade": "New products should not have a condition grade."
            })

        if condition == ProductVariant.Condition.PRE_OWNED and not grade:
            raise serializers.ValidationError({
                "condition_grade": "A condition grade is required for pre-owned products."
            })

        if (
            compare_at_price is not None
            and price is not None
            and compare_at_price <= price
        ):
            raise serializers.ValidationError({
                "compare_at_price": "Compare-at price must be greater than the selling price."
            })

        return attrs


class AdminProductImageSerializer(serializers.ModelSerializer):

    upload_id = serializers.UUIDField(
        write_only=True,
        required=False,
    )

    class Meta:
        model = ProductImage

        fields = [
            "id",
            "image",
            "upload_id",
            "alt_text",
            "display_order",
            "is_primary",
            "created_at",
        ]

        read_only_fields = [
            "id",
            "created_at",
        ]

    def validate(self, attrs):

        # Every new image upload must have a stable identifier.
        if self.instance is None and "upload_id" not in attrs:
            raise serializers.ValidationError({
                "upload_id": "An upload ID is required."
            })

        # An existing image's upload ID must never be changed.
        if self.instance is not None and "upload_id" in attrs:
            raise serializers.ValidationError({
                "upload_id": "Upload ID cannot be changed."
            })

        return attrs