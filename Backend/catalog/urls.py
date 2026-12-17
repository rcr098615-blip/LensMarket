from django.urls import path

from .views import (
    CategoryListCreateView,
    CategoryDetailView,
    CustomerCategoryListView,
    CustomerProductListView,
    AdminProductListView,
    AdminProductVariantListCreateView,
    AdminProductVariantDetailView,
    AdminProductImageListCreateView,
    AdminProductImageDetailView,
    AdminProductDetailView,
    CustomerProductDetailView,
)

urlpatterns = [
    path("categories/",CategoryListCreateView.as_view(),name="category-list-create"),
    path("categories/<int:pk>/",CategoryDetailView.as_view(),name="category-detail"),
    path("products/",AdminProductListView.as_view(),name="admin-product-list"),
    path("products/<int:product_pk>/variants/",AdminProductVariantListCreateView.as_view(),name="admin-product-variant-list-create"),
    path("products/<int:product_pk>/variants/<int:pk>/",AdminProductVariantDetailView.as_view(),name="admin-product-variant-detail"),
    path("products/<int:product_pk>/images/",AdminProductImageListCreateView.as_view(),name="admin-product-image-list-create"),
    path("products/<int:product_pk>/images/<int:pk>/",AdminProductImageDetailView.as_view(),name="admin-product-image-detail"),
    path("products/<int:pk>/",AdminProductDetailView.as_view(),name="admin-product-detail"),
    path("store/categories/",CustomerCategoryListView.as_view(),name="customer-category-list",),
    path("store/products/",CustomerProductListView.as_view(),name="customer-product-list",),
    path("store/products/<int:pk>/",CustomerProductDetailView.as_view(),name="customer-product-detail",),
]