from django.db import transaction
from rest_framework import generics
from rest_framework.permissions import IsAuthenticated
from accounts.models import User, Address,UserStatusHistory
from accounts.serializers import (
    ProfileSerializer,
    AddressSerializer,
    ChangePasswordSerializer,
    AdminCustomerSerializer,
    AdminCustomerStatusSerializer,
    )
import json
from urllib.request import urlopen
from urllib.error import URLError
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from authentication.services import (revoke_other_sessions,revoke_all_sessions,send_password_change_notification,)
from rest_framework.filters import SearchFilter
from accounts.permissions import IsLensMarketAdmin
from accounts.pagination import AdminCustomerPagination


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = ProfileSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user

    def perform_update(self, serializer):
        user = serializer.instance
        profile_image_name = user.profile_image.name

        storage = user.profile_image.storage
        serializer.save()

        if profile_image_name and profile_image_name != user.profile_image.name:
            storage.delete(profile_image_name)



class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):

        # Identify the session making this request.
        current_session_id = (
            request.auth.get("sid") if request.auth else None
        )

        # Old sessions without a session ID must sign in again.
        if not current_session_id:
            raise AuthenticationFailed(
                "Your login session is outdated. Please sign in again."
            )

        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )

        serializer.is_valid(raise_exception=True)

        # Password update and other-session revocation
        # must succeed or fail together.
        with transaction.atomic():

            user = serializer.save()

            revoke_other_sessions(
                user,
                current_session_id,
            )

            transaction.on_commit(lambda: send_password_change_notification(user))

        return Response(
            {"detail": "Password changed successfully. Other sessions have been revoked."},
            status=status.HTTP_200_OK,
        )




class AddressListCreateView(generics.ListCreateAPIView):
    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        with transaction.atomic():

            user = User.objects.select_for_update().get(
                pk=self.request.user.pk
            )

            existing_addresses = Address.objects.filter(user=user)

            make_default = (
                serializer.validated_data.get("is_default", False)
                or not existing_addresses.exists()
            )

            if make_default:
                existing_addresses.filter(is_default=True).update(
                    is_default=False
                )

            serializer.save(user=user, is_default=make_default)


class AddressDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = AddressSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):

        return Address.objects.filter(user=self.request.user)

    def perform_update(self, serializer):
        with transaction.atomic():
            user = User.objects.select_for_update().get(
                pk=self.request.user.pk
            )

            make_default = serializer.validated_data.get(
                "is_default",
                serializer.instance.is_default
            )

            if make_default:
                Address.objects.filter(
                    user=user,
                    is_default=True
                ).exclude(
                    pk=serializer.instance.pk
                ).update(is_default=False)

            serializer.save()

    def perform_destroy(self, instance):
        with transaction.atomic():
            user = User.objects.select_for_update().get(
                pk=self.request.user.pk
            )

            was_default = instance.is_default
            instance.delete()

            if was_default:
                next_address = Address.objects.filter(
                    user=user
                ).order_by("-updated_at").first()

                if next_address:
                    next_address.is_default = True
                    next_address.save(update_fields=["is_default", "updated_at"])


class PincodeLookupView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, pincode):


        if not pincode.isdigit() or len(pincode) != 6:
            return Response(
                {"detail": "Enter a valid six-digit PIN code."},
                status=status.HTTP_400_BAD_REQUEST
            )

        url = f"https://api.postalpincode.in/pincode/{pincode}"

        try:
            with urlopen(url, timeout=8) as response:
                data = json.loads(response.read())

        except (URLError, TimeoutError, json.JSONDecodeError):
            return Response(
                {"detail": "PIN code service is temporarily unavailable."},
                status=status.HTTP_502_BAD_GATEWAY
            )

        if not isinstance(data, list) or not data:
            return Response(
                {"detail": "Unable to retrieve PIN code information."},
                status=status.HTTP_502_BAD_GATEWAY
            )

        result = data[0]

        if result.get("Status") != "Success" or not result.get("PostOffice"):
            return Response(
                {"detail": "No post offices found for this PIN code."},
                status=status.HTTP_404_NOT_FOUND
            )

        post_offices = []

        for office in result["PostOffice"]:
            post_offices.append({
                "name": office.get("Name"),
                "district": office.get("District"),
                "state": office.get("State"),
                "country": office.get("Country", "India"),
            })

        return Response({
            "pincode": pincode,
            "post_offices": post_offices
        })




class AdminCustomerListView(generics.ListAPIView):

    serializer_class = AdminCustomerSerializer
    permission_classes = [IsLensMarketAdmin]

    pagination_class = AdminCustomerPagination

    filter_backends = [SearchFilter]

    search_fields = [
        "first_name",
        "last_name",
        "email",
        "phone",
    ]

    def get_queryset(self):

        return User.objects.filter(
            role=User.Role.CUSTOMER
        ).order_by("-date_joined", "-id")




class AdminCustomerStatusView(generics.UpdateAPIView):

    serializer_class = AdminCustomerStatusSerializer
    permission_classes = [IsLensMarketAdmin]

    def get_queryset(self):
        return User.objects.filter(
            role=User.Role.CUSTOMER
        )

    def perform_update(self, serializer):

        with transaction.atomic():

            customer = User.objects.select_for_update().get(
                pk=serializer.instance.pk,
                role=User.Role.CUSTOMER,
            )

            previous_status = customer.is_active
            new_status = serializer.validated_data["is_active"]
            reason = serializer.validated_data["reason"]

            serializer.instance = customer
            updated_customer = serializer.save()

            # Record only actual status changes.
            if previous_status != updated_customer.is_active:

                admin = self.request.user

                UserStatusHistory.objects.create(
                    customer=updated_customer,
                    changed_by=admin,

                    customer_name=(
                        updated_customer.get_full_name().strip()
                        or updated_customer.email
                    ),
                    customer_email=updated_customer.email,

                    changed_by_name=(
                        admin.get_full_name().strip()
                        or admin.email
                    ),
                    changed_by_email=admin.email,

                    old_status=previous_status,
                    new_status=updated_customer.is_active,

                    reason=reason,
                )

                # Revoke sessions when the customer is blocked.
                if previous_status and not updated_customer.is_active:
                    revoke_all_sessions(updated_customer)