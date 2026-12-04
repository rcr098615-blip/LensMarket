from rest_framework.permissions import BasePermission
from accounts.models import User


class IsLensMarketAdmin(BasePermission):

    def has_permission(self, request, view):

        return bool(
            request.user
            and request.user.is_authenticated
            and request.user.is_staff
            and request.user.role == User.Role.ADMIN
        )