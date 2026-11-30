from django.db import models
from django.conf import settings
# Create your models here.


class AuthOTP(models.Model):

    user = models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name='auth_otps')

    class Purpose(models.TextChoices):
        REGISTRATION = 'registration','Registration'
        PASSWORD_RESET = "password_reset",'Password reset'
        EMAIL_CHANGE =  "email_change", "Email change"

    purpose = models.CharField(max_length=20,choices=Purpose.choices)

    code_hash = models.CharField(max_length=200)

    target_email = models.EmailField(blank=True)

    expires_at = models.DateTimeField()

    created_at = models.DateTimeField(auto_now_add=True)

    attempts = models.PositiveSmallIntegerField(default=0)

    is_used = models.BooleanField(default=False)

    is_invalidated = models.BooleanField(default=False)
