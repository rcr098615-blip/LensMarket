
from django.urls import path

from accounts.views import (
    ProfileView,
    AddressListCreateView,
    AddressDetailView,
    PincodeLookupView,
    ChangePasswordView,
    AdminCustomerListView,
    AdminCustomerStatusView,
    )

urlpatterns = [
    path("profile/", ProfileView.as_view(), name="profile"),
    path("addresses/",AddressListCreateView.as_view(),name="address-list-create",),
    path("addresses/<int:pk>/",AddressDetailView.as_view(),name="address-detail",),
    path("pincode/<str:pincode>/",PincodeLookupView.as_view(),name="pincode-lookup",),
    path("change-password/",ChangePasswordView.as_view(),name="change-password"),
    path("admin/users/",AdminCustomerListView.as_view(),name="admin-customer-list",),
    path("admin/users/<int:pk>/status/",AdminCustomerStatusView.as_view(),name="admin-customer-status",),

]
