from django.db import models
from django.core.validators import MinValueValidator
from decimal import Decimal
from django.db.models import Q, F
import uuid


class Category(models.Model):

    name = models.CharField(
        max_length=120,
        unique=True
    )

    description = models.TextField(
        blank=True
    )

    # NULL means active; a timestamp means soft-deleted.
    deleted_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.name



class Product(models.Model):

    category = models.ForeignKey(
        Category,
        on_delete=models.PROTECT,
        related_name="products"
    )

    name = models.CharField(max_length=200)
    brand = models.CharField(max_length=120)
    # Identifies a product creation request so retries cannot create duplicates.
    creation_key = models.UUIDField(
        null=True,
        blank=True,
        unique=True,
        editable=False,
    )

    # Detects attempts to reuse a creation key with different product data.
    creation_payload_hash = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        editable=False,
    )
    description = models.TextField(blank=True)

    highlights = models.JSONField(
        default=list,
        blank=True
    )

    is_active = models.BooleanField(default=True)

    is_published = models.BooleanField(default=False)

    deleted_at = models.DateTimeField(
        null=True,
        blank=True
    )

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self):
        return self.name


class ProductVariant(models.Model):

    class Condition(models.TextChoices):
        NEW = "new", "New"
        PRE_OWNED = "pre_owned", "Pre-owned"

    class ConditionGrade(models.TextChoices):
        EXCELLENT = "excellent", "Excellent"
        VERY_GOOD = "very_good", "Very Good"
        GOOD = "good", "Good"
        FAIR = "fair", "Fair"

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="variants"
    )

    name = models.CharField(max_length=150)

    sku = models.CharField(
        max_length=64,
        unique=True
    )

    condition = models.CharField(
        max_length=20,
        choices=Condition.choices,
        default=Condition.NEW
    )

    condition_grade = models.CharField(
        max_length=20,
        choices=ConditionGrade.choices,
        blank=True,
        default=""
    )

    price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    compare_at_price = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    stock = models.PositiveIntegerField(default=0)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)

    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["product__name", "name", "id"]

        constraints = [
            models.CheckConstraint(
                condition=Q(price__gt=0),
                name="variant_price_positive"
            ),

            models.CheckConstraint(
                condition=(
                    Q(compare_at_price__isnull=True)
                    | Q(compare_at_price__gt=F("price"))
                ),
                name="variant_compare_price_valid"
            ),

            models.CheckConstraint(
                condition=(
                    Q(
                        condition="new",
                        condition_grade=""
                    )
                    | Q(
                        condition="pre_owned",
                        condition_grade__in=[
                            "excellent",
                            "very_good",
                            "good",
                            "fair",
                        ]
                    )
                ),
                name="variant_condition_grade_valid"
            ),
        ]

    def __str__(self):
        return f"{self.product.name} - {self.name} ({self.sku})"





class ProductImage(models.Model):

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images"
    )

    image = models.ImageField(
        upload_to="products/images/"
    )

    alt_text = models.CharField(
        max_length=200,
        blank=True
    )

    # Stable identifier for an individual image upload request.
    upload_id = models.UUIDField(
        null=True,
        blank=True,
        editable=False,
    )

    # Fingerprint of the uploaded image and its metadata.
    # Used to distinguish safe retries from conflicting requests.
    upload_payload_hash = models.CharField(
        max_length=64,
        null=True,
        blank=True,
        editable=False,
    )

    display_order = models.PositiveSmallIntegerField(
        default=0
    )

    is_primary = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["display_order", "id"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "upload_id"],
                name="uniq_product_image_upload",
            ),
        ]

    def __str__(self):
        return f"{self.product.name} - Image {self.id}"
