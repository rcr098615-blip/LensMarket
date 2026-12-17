from django.contrib.auth.models import AbstractUser
from django.db import models
from .managers import UserManager
from django.conf import settings



# Create your models here.

class User(AbstractUser):
    username = None
    USERNAME_FIELD = "email"
    email = models.EmailField(unique=True)
    phone = models.CharField(max_length=16, unique=True)
    email_verified = models.BooleanField(default=False)
    class Role(models.TextChoices):
        CUSTOMER = "customer","Customer"
        ADMIN = "admin","Admin"
    role = models.CharField(max_length=10,choices = Role.choices,default = Role.CUSTOMER)
    profile_image = models.ImageField(blank = True,upload_to = "profile_images/")
    updated_at = models.DateTimeField(auto_now = True)
    objects = UserManager()
    REQUIRED_FIELDS = ['phone']


class Address(models.Model):

    class Label(models.TextChoices):
        HOME = "home", "Home"
        OFFICE = "office", "Office"
        OTHER = "other", "Other"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="addresses"
    )

    label = models.CharField(
        max_length=20,
        choices=Label.choices,
        default=Label.HOME
    )

    recipient_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=16)

    address_line1 = models.CharField(max_length=255)
    address_line2 = models.CharField(max_length=255, blank=True)

    area = models.CharField(max_length=150, blank=True)
    landmark = models.CharField(max_length=255, blank=True)

    city = models.CharField(max_length=100)
    district = models.CharField(max_length=100, blank=True)
    state = models.CharField(max_length=100)
    postal_code = models.CharField(max_length=20)
    country = models.CharField(max_length=100, default="India")

    is_default = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-is_default", "-updated_at"]

    def __str__(self):
        return f"{self.label} - {self.recipient_name}"





class UserStatusHistory(models.Model):

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="status_history"
    )

    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="performed_customer_status_changes"
    )

    # Snapshots preserve identities even if an account is deleted.
    customer_name = models.CharField(max_length=301)
    customer_email = models.EmailField(max_length=254)

    changed_by_name = models.CharField(max_length=301)
    changed_by_email = models.EmailField(max_length=254)

    old_status = models.BooleanField()
    new_status = models.BooleanField()

    reason = models.CharField(max_length=500)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Customer Status History"
        verbose_name_plural = "Customer Status History"

    def __str__(self):
        action = "Unblocked" if self.new_status else "Blocked"
        return f"{self.customer_email} - {action} by {self.changed_by_email}"



