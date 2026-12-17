from django.urls import path

from wallet.views import (
    WalletOverviewView,
    WalletTransactionHistoryView,
)

urlpatterns = [
    path("", WalletOverviewView.as_view(), name="wallet-overview"),
    path(
        "transactions/",
        WalletTransactionHistoryView.as_view(),
        name="wallet-transactions",
    ),
]