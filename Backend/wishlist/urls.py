from django.urls import path

from wishlist.views import (
    WishlistListView,
    WishlistItemCreateView,
    WishlistItemDetailView,
)


urlpatterns = [
    path(
        "",
        WishlistListView.as_view(),
        name="wishlist-list"
    ),

    path(
        "items/",
        WishlistItemCreateView.as_view(),
        name="wishlist-item-create"
    ),

    path(
        "items/<int:item_id>/",
        WishlistItemDetailView.as_view(),
        name="wishlist-item-detail"
    ),
]