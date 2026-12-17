from rest_framework import serializers

from wallet.models import WalletTransaction


class WalletTransactionSerializer(serializers.ModelSerializer):

    class Meta:
        model = WalletTransaction
        fields = [
            "id",
            "transaction_type",
            "purpose",
            "amount",
            "reference",
            "order",
            "created_at",
        ]
        read_only_fields = fields