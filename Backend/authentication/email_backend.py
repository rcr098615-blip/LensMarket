
import logging
import json
from email.utils import parseaddr
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

from django.conf import settings
from django.core.mail.backends.base import BaseEmailBackend


logger = logging.getLogger(__name__)


class BrevoEmailBackend(BaseEmailBackend):
    """
    Django email backend that delivers messages through
    Brevo's transactional email HTTPS API.
    """

    API_URL = "https://api.brevo.com/v3/smtp/email"

    def __init__(self, *, fail_silently=False, timeout=10, **kwargs):
        super().__init__(**kwargs)

        self.fail_silently = fail_silently
        self.api_key = getattr(settings, "BREVO_API_KEY", "")
        self.timeout = timeout

    def send_messages(self, email_messages):
        if not email_messages:
            return 0

        if not self.api_key:
            error_message = "BREVO_API_KEY is not configured."

            if self.fail_silently:
                logger.error(error_message)
                return 0

            raise RuntimeError(error_message)

        sent_count = 0

        for email_message in email_messages:
            try:
                if self._send(email_message):
                    sent_count += 1

            except Exception:
                if not self.fail_silently:
                    raise

                logger.exception("Brevo email delivery failed.")

        return sent_count

    @staticmethod
    def _format_address(address):
        name, email = parseaddr(address)

        if not email:
            raise ValueError("A valid email address is required.")

        result = {"email": email}

        if name:
            result["name"] = name

        return result

    def _send(self, email_message):

        if email_message.attachments:
            raise NotImplementedError(
            "Brevo attachment support has not been implemented yet."
            )

        sender = self._format_address(
            email_message.from_email or settings.DEFAULT_FROM_EMAIL
        )

        recipients = [
            self._format_address(address)
            for address in email_message.to
        ]

        if not recipients:
            logger.warning("Email has no primary recipients.")
            return False

        if not email_message.subject:
            raise ValueError("Email subject cannot be empty.")

        payload = {
            "sender": sender,
            "to": recipients,
            "subject": email_message.subject,
        }

        # Map the email body to Brevo's supported format.
        if email_message.content_subtype == "html":
            payload["htmlContent"] = email_message.body
        else:
            payload["textContent"] = email_message.body

        # Optional CC recipients.
        if email_message.cc:
            payload["cc"] = [
                self._format_address(address)
            for address in email_message.cc
            ]

        # Optional BCC recipients.
        if email_message.bcc:
            payload["bcc"] = [
            self._format_address(address)
            for address in email_message.bcc
            ]

        # Optional reply-to address.
        if email_message.reply_to:
            if len(email_message.reply_to) > 1:
                raise ValueError(
                "Only one reply-to address is supported."
                )

            payload["replyTo"] = self._format_address(
                email_message.reply_to[0]
            )

        request = Request(
            self.API_URL,
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "accept": "application/json",
                "api-key": self.api_key,
                "content-type": "application/json",
            },
            method="POST",
        )

        try:
            with urlopen(request, timeout=self.timeout) as response:
                response.read()

                if response.status != 201:
                    logger.error(
                        "Brevo returned unexpected HTTP status %s.",
                        response.status,
                    )
                    return False

                return True

        except HTTPError as error:
            logger.error(
                "Brevo rejected the email request. HTTP status: %s",
                error.code,
            )
            raise RuntimeError(
                f"Brevo rejected the email request (HTTP {error.code})."
            ) from error

        except URLError as error:
            logger.error(
                "Unable to connect to Brevo: %s",
                error.reason,
            )
            raise RuntimeError(
                "Unable to connect to Brevo's email service."
            ) from error