from django.urls import path
from orders.views import (
    CheckoutPreviewView,
    PlaceOrderView,
    OrderHistoryView,
    OrderDetailView,
    OrderInvoiceView,
    OrderCancelView,
    AdminOrderListView,
    AdminOrderDetailView,
    AdminOrderStatusView,
    ReturnRequestView,
    AdminReturnReviewView,
    AdminReturnReceiptView,
    AdminRefundProcessView,
    AdminReturnRequestListView,
)

urlpatterns = [
    path("checkout-preview/",CheckoutPreviewView.as_view(),name="checkout-preview"),
    path("place-order/",PlaceOrderView.as_view(),name="place-order"),
    path("", OrderHistoryView.as_view(), name="order-history"),
    path("<int:order_id>/",OrderDetailView.as_view(),name="order-detail"),
    path("<int:order_id>/cancel/",OrderCancelView.as_view(),name="order-cancel"),
    path("admin/",AdminOrderListView.as_view(),name="admin-order-list"),
    path("admin/<int:order_id>/",AdminOrderDetailView.as_view(),name="admin-order-detail"),
    path("admin/<int:order_id>/status/",AdminOrderStatusView.as_view(),name="admin-order-status"),
    path("items/<int:item_id>/return/",ReturnRequestView.as_view(),name="return-request"),
    path("admin/items/<int:item_id>/return-review/",AdminReturnReviewView.as_view(),name="admin-return-review"),
    path("admin/items/<int:item_id>/return-receipt/",AdminReturnReceiptView.as_view(),name="admin-return-receipt"),
    path("admin/items/<int:item_id>/refund/",AdminRefundProcessView.as_view(),name="admin-refund-process"),
    path("admin/returns/",AdminReturnRequestListView.as_view(),name="admin-return-list"),
    path("<int:order_id>/invoice/",OrderInvoiceView.as_view(),name="order-invoice",),
    ]




