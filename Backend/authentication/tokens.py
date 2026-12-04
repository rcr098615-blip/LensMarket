from uuid import uuid4

from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.token_blacklist.models import OutstandingToken


class SessionRefreshToken(RefreshToken):

    @classmethod
    def for_user(cls, user):

        token = super().for_user(user)

        # Give this login a unique session ID.
        token["sid"] = uuid4().hex

        # Update the outstanding record with the token containing sid.
        outstanding_token = OutstandingToken.objects.get(
            jti=token[api_settings.JTI_CLAIM]
        )

        outstanding_token.token = str(token)
        outstanding_token.save(update_fields=["token"])

        return token