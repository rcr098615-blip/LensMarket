from django.contrib.auth.models import AbstractUser
from django.db import models
from .managers import UserManager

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
