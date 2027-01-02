from django.utils import timezone
from rest_framework.filters import SearchFilter,OrderingFilter
from accounts.permissions import IsLensMarketAdmin
from .models import Category,Product,ProductVariant,ProductImage
from .serializers import CategorySerializer,AdminProductListSerializer,AdminProductCreateSerializer,AdminProductVariantSerializer,AdminProductImageSerializer,AdminProductDetailSerializer,CustomerProductListSerializer,CustomerCategorySerializer,CustomerProductDetailSerializer
from .pagination import CatalogAdminPagination
from django.db.models import Count, Sum, Value, IntegerField,Min, Q, Prefetch
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.db import transaction,IntegrityError
from rest_framework.parsers import MultiPartParser, FormParser,JSONParser
from rest_framework.exceptions import ValidationError,APIException
from rest_framework.permissions import AllowAny
from decimal import Decimal, InvalidOperation
import hashlib
import json
import uuid
from rest_framework import generics, status
from rest_framework.response import Response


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
        assigned_products = Product.objects.filter(
        category=instance,
        deleted_at__isnull=True,
        )

        product_count = assigned_products.count()

        if product_count > 0:
            raise ValidationError({
            "detail": (
                f'Cannot delete "{instance.name}". '
                f"{product_count} active product(s) are assigned "
                "to this category. Reassign or delete them first."
            )
        })

        instance.deleted_at = timezone.now()
        instance.save(update_fields=["deleted_at", "updated_at"])


class CustomerCategoryListView(generics.ListAPIView):

    serializer_class = CustomerCategorySerializer
    permission_classes = [AllowAny]
    pagination_class = None

    def get_queryset(self):
        return (
            Category.objects
            .filter(
                deleted_at__isnull=True,
                products__deleted_at__isnull=True,
                products__is_active=True,
                products__is_published=True,
                products__variants__is_active=True,
                products__variants__stock__gt=0,
            )
            .distinct()
            .order_by("name")
        )


class CustomerProductListView(generics.ListAPIView):

    serializer_class = CustomerProductListSerializer
    permission_classes = [AllowAny]
    pagination_class = CatalogAdminPagination

    filter_backends = [SearchFilter, OrderingFilter]

    ordering_fields = [
    "name",
    "starting_price",
]
    search_fields = [
        "name",
        "brand",
        "description",
        "category__name",
    ]

    def get_queryset(self):
        available_variants = Q(
            variants__is_active=True,
            variants__stock__gt=0,
        )

        return (
            Product.objects
            .filter(
                deleted_at__isnull=True,
                is_active=True,
                is_published=True,
                category__deleted_at__isnull=True,
            )
            .filter(available_variants)            
            .distinct()
            .select_related("category")
            .annotate(
                starting_price=Min(
                    "variants__price",
                    filter=available_variants,
                )
            )
            .prefetch_related(
                Prefetch(
                    "images",
                    queryset=ProductImage.objects.order_by(
                        "display_order",
                        "id",
                    ),
                    to_attr="public_images",
                )
            )
            .order_by("-created_at", "-id")
        )

    def filter_queryset(self, queryset):
    # Apply the existing search filter first.
        queryset = super().filter_queryset(queryset)

        category_id = self.request.query_params.get("category")

        if category_id:
            try:
                category_id = int(category_id)
            except ValueError:
                raise ValidationError({"category": "Enter a valid category ID."})

            if category_id <= 0:
                raise ValidationError({"category": "Category ID must be positive."})

            queryset = queryset.filter(category_id=category_id)

        min_price = self.request.query_params.get("min_price")
        max_price = self.request.query_params.get("max_price")

        try:
            if min_price is not None:
                min_price = Decimal(min_price)

                if not min_price.is_finite() or min_price < 0:
                    raise InvalidOperation

            if max_price is not None:
                max_price = Decimal(max_price)

                if not max_price.is_finite() or max_price < 0:
                    raise InvalidOperation

        except (InvalidOperation, ValueError):
            raise ValidationError({
                "price": "Enter valid non-negative price values."
            })

        if (
            min_price is not None
            and max_price is not None
            and min_price > max_price
        ):
            raise ValidationError({
                "price": "Minimum price cannot exceed maximum price."
            })

        if min_price is not None:
            queryset = queryset.filter(starting_price__gte=min_price)

        if max_price is not None:
            queryset = queryset.filter(starting_price__lte=max_price)

        return queryset



class CustomerProductDetailView(generics.RetrieveAPIView):

    serializer_class = CustomerProductDetailSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return (
            Product.objects
            .filter(
                deleted_at__isnull=True,
                is_active=True,
                is_published=True,
                category__deleted_at__isnull=True,
            )
            .select_related("category")
            .prefetch_related(
                Prefetch(
                    "images",
                    queryset=ProductImage.objects.order_by(
                        "display_order", "id"
                    ),
                    to_attr="public_images",
                ),
                Prefetch(
                    "variants",
                    queryset=ProductVariant.objects.filter(
                        is_active=True
                    ).order_by("id"),
                    to_attr="public_variants",
                ),
            )
        )


class IdempotencyConflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = (
        "This idempotency key was already used with different product data."
    )
    default_code = "idempotency_conflict"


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

    def create(self, request, *args, **kwargs):
        # Every creation request must have a valid UUID.
        raw_key = request.headers.get("Idempotency-Key")

        try:
            creation_key = uuid.UUID(str(raw_key))
        except (ValueError, TypeError, AttributeError):
            raise ValidationError({
                "Idempotency-Key": "A valid UUID is required."
            })

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        validated_data = serializer.validated_data

        # Create a stable fingerprint of the validated product data.
        payload = {
            "name": validated_data["name"],
            "brand": validated_data["brand"],
            "category": validated_data["category"].pk,
            "description": validated_data.get("description", ""),
            "highlights": validated_data.get("highlights", []),
        }

        payload_json = json.dumps(
            payload,
            sort_keys=True,
            ensure_ascii=False,
            separators=(",", ":"),
        )

        payload_hash = hashlib.sha256(
            payload_json.encode("utf-8")
        ).hexdigest()

        # Check whether this request has already created a product.
        existing = Product.objects.filter(
            creation_key=creation_key
        ).first()

        if existing:
            if existing.creation_payload_hash != payload_hash:
                raise IdempotencyConflict()

            serializer.instance = existing

            return Response(
                serializer.data,
                status=status.HTTP_200_OK,
            )

        # Create atomically. The unique database constraint handles
        # simultaneous requests using the same creation key.
        try:
            with transaction.atomic():
                product = serializer.save(
                    creation_key=creation_key,
                    creation_payload_hash=payload_hash,
                )

        except IntegrityError:
            # Another request may have created this product first.
            existing = Product.objects.filter(
                creation_key=creation_key
            ).first()

            if existing is None:
                raise

            if existing.creation_payload_hash != payload_hash:
                raise IdempotencyConflict()

            product = existing

            response_status = status.HTTP_200_OK

        else:
            response_status = status.HTTP_201_CREATED

        serializer.instance = product

        return Response(
            serializer.data,
            status=response_status,
        )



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

    @staticmethod
    def get_upload_payload_hash(
        uploaded_image,
        alt_text,
        display_order,
        is_primary,
    ):
        # First, calculate a SHA-256 hash of the actual image bytes.
        image_digest = hashlib.sha256()

        try:
            for chunk in uploaded_image.chunks():
                image_digest.update(chunk)
        finally:
            # The serializer needs the file positioned at the beginning.
            uploaded_image.seek(0)

        # Include the metadata so changing it also counts as a
        # different upload request.
        payload = {
            "image_sha256": image_digest.hexdigest(),
            "alt_text": alt_text,
            "display_order": int(display_order),
            "is_primary": bool(is_primary),
        }

        canonical_payload = json.dumps(
            payload,
            sort_keys=True,
            separators=(",", ":"),
            ensure_ascii=False,
        )

        return hashlib.sha256(
            canonical_payload.encode("utf-8")
        ).hexdigest()

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        validated_data = serializer.validated_data

        upload_id = validated_data["upload_id"]
        uploaded_image = validated_data["image"]

        alt_text = validated_data.get("alt_text", "")
        display_order = validated_data.get("display_order", 0)
        requested_primary = validated_data.get("is_primary", False)

        payload_hash = self.get_upload_payload_hash(
            uploaded_image,
            alt_text,
            display_order,
            requested_primary,
        )

        product_id = self.kwargs["product_pk"]

        try:
            with transaction.atomic():

                # Lock the product so simultaneous uploads for this
                # product cannot process the same upload ID together.
                product = get_object_or_404(
                    Product.objects.select_for_update().filter(
                        deleted_at__isnull=True
                    ),
                    pk=product_id,
                )

                existing_image = ProductImage.objects.filter(
                    product=product,
                    upload_id=upload_id,
                ).first()

                # A retry of an existing upload must not create
                # another image or change its primary status.
                if existing_image:
                    if existing_image.upload_payload_hash == payload_hash:
                        return Response(
                            self.get_serializer(existing_image).data,
                            status=status.HTTP_200_OK,
                        )

                    return Response(
                        {
                            "detail": (
                                "This upload ID was already used "
                                "with different image data."
                            )
                        },
                        status=status.HTTP_409_CONFLICT,
                    )

                has_primary = ProductImage.objects.filter(
                    product=product,
                    is_primary=True,
                ).exists()

                should_be_primary = (
                    requested_primary or not has_primary
                )

                if should_be_primary:
                    ProductImage.objects.filter(
                        product=product,
                        is_primary=True,
                    ).update(is_primary=False)

                image = serializer.save(
                    product=product,
                    is_primary=should_be_primary,
                    upload_payload_hash=payload_hash,
                )

                return Response(
                    self.get_serializer(image).data,
                    status=status.HTTP_201_CREATED,
                )

        except IntegrityError:
            # The unique database constraint is the final safeguard
            # if another request wins a concurrent insert race.
            existing_image = ProductImage.objects.filter(
                product_id=product_id,
                upload_id=upload_id,
            ).first()

            if existing_image is None:
                raise

            if existing_image.upload_payload_hash == payload_hash:
                return Response(
                    self.get_serializer(existing_image).data,
                    status=status.HTTP_200_OK,
                )

            return Response(
                {
                    "detail": (
                        "This upload ID was already used "
                        "with different image data."
                    )
                },
                status=status.HTTP_409_CONFLICT,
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