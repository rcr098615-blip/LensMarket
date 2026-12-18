from django.db.models import Min, Q, Prefetch

from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsActiveCustomer

from catalog.models import Product, ProductImage, ProductVariant

from wishlist.models import WishlistItem

from wishlist.serializers import (
    WishlistItemSerializer,
    AddWishlistItemSerializer,
)
from django.shortcuts import get_object_or_404


def get_wishlist_queryset(user):

    available_variants = Q(
    is_active=True,
    is_published=True,
    deleted_at__isnull=True,
    category__deleted_at__isnull=True,
    variants__is_active=True,
    variants__stock__gt=0
    )
    product_queryset = (
        Product.objects
        .select_related("category")
        .annotate(
            starting_price=Min(
                "variants__price",
                filter=available_variants
            )
        )
        .prefetch_related(
            Prefetch(
                "images",
                queryset=ProductImage.objects.order_by(
                    "display_order",
                    "id"
                ),
                to_attr="public_images"
            ),

            Prefetch(
                "variants",
                queryset=ProductVariant.objects.filter(
                    is_active=True
                ).order_by("id"),
                to_attr="public_variants"
            )
        )
    )

    return (
        WishlistItem.objects
        .filter(user=user)
        .prefetch_related(
            Prefetch(
                "product",
                queryset=product_queryset
            )
        )
    )


class WishlistListView(generics.ListAPIView):

    serializer_class = WishlistItemSerializer
    permission_classes = [IsActiveCustomer]

    def get_queryset(self):
        return get_wishlist_queryset(self.request.user)


class WishlistItemCreateView(APIView):

    permission_classes = [IsActiveCustomer]

    def post(self, request):

        serializer = AddWishlistItemSerializer(
            data=request.data
        )

        serializer.is_valid(raise_exception=True)

        product = serializer.validated_data["product"]

        item, created = WishlistItem.objects.get_or_create(
            user=request.user,
            product=product
        )

        item = get_wishlist_queryset(request.user).get(
            pk=item.pk
        )

        response_status = (
            status.HTTP_201_CREATED
            if created
            else status.HTTP_200_OK
        )

        return Response(
            WishlistItemSerializer(item).data,
            status=response_status
        )

class WishlistItemDetailView(APIView):

    permission_classes = [IsActiveCustomer]

    def delete(self, request, item_id):

        item = get_object_or_404(
            WishlistItem,
            pk=item_id,
            user=request.user
        )

        item.delete()

        return Response(
            status=status.HTTP_204_NO_CONTENT
        )