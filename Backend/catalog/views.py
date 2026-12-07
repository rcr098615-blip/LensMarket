from django.utils import timezone

from rest_framework import generics
from rest_framework.filters import SearchFilter

from accounts.permissions import IsLensMarketAdmin

from .models import Category
from .serializers import CategorySerializer
from .pagination import CatalogAdminPagination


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