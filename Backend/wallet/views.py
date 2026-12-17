from rest_framework.views import APIView
from rest_framework.response import Response

from accounts.permissions import IsActiveCustomer

from wallet.models import Wallet, WalletTransaction
from wallet.serializers import WalletTransactionSerializer
from wallet.pagination import WalletTransactionPagination


class WalletOverviewView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        wallet, _ = Wallet.objects.get_or_create(
            user=request.user
        )

        return Response({
            "balance": format(wallet.balance, ".2f")
        })


class WalletTransactionHistoryView(APIView):
    permission_classes = [IsActiveCustomer]

    def get(self, request):
        transactions = WalletTransaction.objects.filter(
            wallet__user=request.user
        ).order_by(
            "-created_at",
            "-pk"
        )

        paginator = WalletTransactionPagination()

        page = paginator.paginate_queryset(
            transactions,
            request,
            view=self
        )

        serializer = WalletTransactionSerializer(
            page,
            many=True
        )

        return paginator.get_paginated_response(
            serializer.data
        )