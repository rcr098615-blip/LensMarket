from django.utils import timezone
from rest_framework import generics
from rest_framework.filters import SearchFilter
from accounts.permissions import IsLensMarketAdmin
from .models import Category,Product,ProductVariant,ProductImage
from .serializers import CategorySerializer,AdminProductListSerializer,AdminProductCreateSerializer,AdminProductVariantSerializer,AdminProductImageSerializer,AdminProductDetailSerializer
from .pagination import CatalogAdminPagination
from django.db.models import Count, Sum, Value, IntegerField
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.db import transaction
from rest_framework.parsers import MultiPartParser, FormParser,JSONParser
from rest_framework.exceptions import ValidationError

class CategoryListCreateView(generics.ListCreateAPIView):

    serializer_class = CategorySerializer
    permission_classes = [IsLensMarketAdmin]
    pagination_class = CatalogAdminPagination

    filter_backends = [SearchFilter]
    search_fields = ["name", "description"]

    def get_queryset(self):
        return Category.objects.filter(
            deleted_at__isnull=True
        ).order_by("-created_at", "-id")


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = CategorySerializer
    permission_classes = [IsLensMarketAdmin]

    def get_queryset(self):
        return Category.objects.filter(
            deleted_at__isnull=True
        )

    def perform_destroy(self, instance):
        instance.deleted_at = timezone.now()

        instance.save(
            update_fields=["deleted_at", "updated_at"]
        )


class AdminProductListView(generics.ListCreateAPIView):

    serializer_class = AdminProductListSerializer
    permission_classes = [IsLensMarketAdmin]
    pagination_class = CatalogAdminPagination

    filter_backends = [SearchFilter]

    search_fields = [
        "name",
        "brand",
        "description",
        "category__name",
    ]

    def get_queryset(self):
        return (
            Product.objects
            .filter(deleted_at__isnull=True)
            .select_related("category")
            .annotate(
                variants_count=Count("variants", distinct=True),
                total_stock=Coalesce(
                    Sum("variants__stock"),
                    Value(0),
                    output_field=IntegerField(),
                ),
            )
            .order_by("-created_at", "-id")
        )


    def get_serializer_class(self):
        if self.request.method == "POST":
            return AdminProductCreateSerializer

        return AdminProductListSerializer



class AdminProductDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = AdminProductDetailSerializer
    permission_classes = [IsLensMarketAdmin]

    def get_queryset(self):
        return (
            Product.objects
            .filter(deleted_at__isnull=True)
            .select_related("category")
        )

    def perform_destroy(self, instance):
        instance.deleted_at = timezone.now()

        instance.save(update_fields=["deleted_at", "updated_at"])




class AdminProductVariantListCreateView(generics.ListCreateAPIView):

    serializer_class = AdminProductVariantSerializer
    permission_classes = [IsLensMarketAdmin]
    pagination_class = None

    def get_product(self):
        return get_object_or_404(
            Product.objects.filter(deleted_at__isnull=True),
            pk=self.kwargs["product_pk"]
        )

    def get_queryset(self):
        return ProductVariant.objects.filter(
            product=self.get_product()
        ).order_by("id")

    def perform_create(self, serializer):
        serializer.save(product=self.get_product())





class AdminProductVariantDetailView(generics.RetrieveUpdateAPIView):

    serializer_class = AdminProductVariantSerializer
    permission_classes = [IsLensMarketAdmin]

    def get_queryset(self):
        return ProductVariant.objects.filter(
            product_id=self.kwargs["product_pk"],
            product__deleted_at__isnull=True,
        )

    def perform_update(self, serializer):
        with transaction.atomic():

            product = get_object_or_404(
                Product.objects.select_for_update().filter(
                    deleted_at__isnull=True
                ),
                pk=self.kwargs["product_pk"]
            )

            variant = get_object_or_404(
                ProductVariant.objects.select_for_update().filter(
                    product=product
                ),
                pk=serializer.instance.pk
            )

            # Use the locked database record for this update.
            serializer.instance = variant

            will_be_active = serializer.validated_data.get(
                "is_active",
                variant.is_active
            )

            # Protect the last active variant of a published product.
            if (
                product.is_published
                and variant.is_active
                and not will_be_active
            ):
                active_variant_count = ProductVariant.objects.filter(
                    product=product,
                    is_active=True
                ).count()

                if active_variant_count <= 1:
                    raise ValidationError({
                        "is_active": (
                            "A published product must have at least one "
                            "active variant. Activate another variant or "
                            "unpublish the product first."
                        )
                    })

            serializer.save()


class AdminProductImageListCreateView(generics.ListCreateAPIView):

    serializer_class = AdminProductImageSerializer
    permission_classes = [IsLensMarketAdmin]
    parser_classes = [MultiPartParser, FormParser]
    pagination_class = None

    def get_product(self):
        return get_object_or_404(
            Product.objects.filter(deleted_at__isnull=True),
            pk=self.kwargs["product_pk"]
        )

    def get_queryset(self):
        return ProductImage.objects.filter(
            product=self.get_product()
        )

    def perform_create(self, serializer):
        with transaction.atomic():

            product = get_object_or_404(
                Product.objects.select_for_update().filter(
                    deleted_at__isnull=True
                ),
                pk=self.kwargs["product_pk"]
            )

            has_primary = ProductImage.objects.filter(
                product=product,
                is_primary=True
            ).exists()

            should_be_primary = (
                serializer.validated_data.get("is_primary", False)
                or not has_primary
            )

            if should_be_primary:
                ProductImage.objects.filter(
                    product=product,
                    is_primary=True
                ).update(is_primary=False)

            serializer.save(
                product=product,
                is_primary=should_be_primary
            )


class AdminProductImageDetailView(generics.RetrieveUpdateDestroyAPIView):

    serializer_class = AdminProductImageSerializer
    permission_classes = [IsLensMarketAdmin]

    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_queryset(self):
        return ProductImage.objects.filter(
            product_id=self.kwargs["product_pk"],
            product__deleted_at__isnull=True,
        )

    def perform_update(self, serializer):
        image = serializer.instance
        was_primary = image.is_primary

        will_be_primary = serializer.validated_data.get(
            "is_primary",
            was_primary
        )

        old_image_name = image.image.name
        old_storage = image.image.storage

        with transaction.atomic():

            product = get_object_or_404(
                Product.objects.select_for_update().filter(
                    deleted_at__isnull=True
                ),
                pk=self.kwargs["product_pk"]
            )

            replacement = None

            if was_primary and not will_be_primary:
                replacement = (
                    ProductImage.objects
                    .filter(product=product)
                    .exclude(pk=image.pk)
                    .order_by("display_order", "id")
                    .first()
                )

                if not replacement:
                    raise ValidationError({
                        "is_primary": "A product must have at least one primary image."
                    })

            if will_be_primary:
                ProductImage.objects.filter(
                    product=product,
                    is_primary=True
                ).exclude(pk=image.pk).update(is_primary=False)

            serializer.save()

            if replacement:
                replacement.is_primary = True
                replacement.save(update_fields=["is_primary"])

            if "image" in serializer.validated_data:
                if image.image.name != old_image_name:
                    transaction.on_commit(
                        lambda: old_storage.delete(old_image_name)
                    )

    def perform_destroy(self, instance):
        with transaction.atomic():

            product = get_object_or_404(Product.objects.select_for_update().filter(deleted_at__isnull=True),pk=self.kwargs["product_pk"])

        # Retrieve the image again after locking the product.
            image = get_object_or_404(ProductImage.objects.select_for_update().filter(product=product),pk=instance.pk)

        # Protect the last image of a published product.
            image_count = ProductImage.objects.filter(product=product).count()

            if product.is_published and image_count == 1:
                raise ValidationError({"detail": "Unpublish this product before deleting its last image."})

            image_name = image.image.name
            image_storage = image.image.storage

            replacement = None

            if image.is_primary:
                replacement = (
                ProductImage.objects
                .filter(product=product)
                .exclude(pk=image.pk)
                .order_by("display_order", "id")
                .first()
            )

            image.delete()

            if replacement:
                replacement.is_primary = True
                replacement.save(update_fields=["is_primary"])

            transaction.on_commit(lambda: image_storage.delete(image_name)
        )