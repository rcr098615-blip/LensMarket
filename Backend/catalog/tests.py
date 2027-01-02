import io
import os
import shutil
import tempfile
import uuid

from PIL import Image

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APIClient

from accounts.models import User
from catalog.models import Category, Product, ProductImage


class AdminProductCreationIdempotencyTests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.admin = User.objects.create_user(
            email="catalog-admin@example.com",
            password="TestPassword123!",
            phone="+919876510001",
            role=User.Role.ADMIN,
            is_staff=True,
            email_verified=True,
        )

        self.category = Category.objects.create(
            name="Idempotency Test Cameras"
        )

        self.url = reverse("admin-product-list")

        self.payload = {
            "name": "Canon EOS Test Camera",
            "brand": "Canon",
            "category": self.category.id,
            "description": "Test camera for idempotency.",
            "highlights": [
                "Full-frame sensor",
                "Mirrorless camera",
            ],
        }

        self.creation_key = str(uuid.uuid4())

        self.client.force_authenticate(user=self.admin)

    def post_product(self, data=None, key=None):
        request_data = self.payload if data is None else data

        extra_headers = {}

        if key is not None:
            extra_headers["HTTP_IDEMPOTENCY_KEY"] = str(key)

        return self.client.post(
            self.url,
            request_data,
            format="json",
            **extra_headers,
        )

    def test_product_creation_returns_201(self):
        response = self.post_product(key=self.creation_key)

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Product.objects.count(), 1)

        product = Product.objects.get()

        self.assertEqual(
            product.creation_key,
            uuid.UUID(self.creation_key),
        )
        self.assertEqual(len(product.creation_payload_hash), 64)

    def test_same_key_and_payload_returns_existing_product(self):
        first_response = self.post_product(
            key=self.creation_key
        )

        second_response = self.post_product(
            key=self.creation_key
        )

        self.assertEqual(
            first_response.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertEqual(
            second_response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            first_response.data["id"],
            second_response.data["id"],
        )

        self.assertEqual(Product.objects.count(), 1)

    def test_same_key_with_different_payload_returns_409(self):
        first_response = self.post_product(
            key=self.creation_key
        )

        modified_payload = self.payload.copy()
        modified_payload["name"] = "Different Camera"

        second_response = self.post_product(
            data=modified_payload,
            key=self.creation_key,
        )

        self.assertEqual(
            first_response.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertEqual(
            second_response.status_code,
            status.HTTP_409_CONFLICT,
        )

        self.assertEqual(Product.objects.count(), 1)

    def test_missing_idempotency_key_is_rejected(self):
        response = self.post_product()

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(Product.objects.count(), 0)

    def test_invalid_idempotency_key_is_rejected(self):
        response = self.post_product(
            key="not-a-valid-uuid"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(Product.objects.count(), 0)

    def test_customer_cannot_create_products(self):
        customer = User.objects.create_user(
            email="catalog-customer@example.com",
            password="TestPassword123!",
            phone="+919876510002",
        )

        self.client.force_authenticate(user=customer)

        response = self.post_product(
            key=self.creation_key
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(Product.objects.count(), 0)

    def test_admin_without_staff_permission_is_rejected(self):
        admin_without_staff = User.objects.create_user(
            email="catalog-nonstaff@example.com",
            password="TestPassword123!",
            phone="+919876510003",
            role=User.Role.ADMIN,
            is_staff=False,
        )

        self.client.force_authenticate(user=admin_without_staff)

        response = self.post_product(
            key=self.creation_key
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(Product.objects.count(), 0)

TEST_IMAGE_MEDIA_ROOT = tempfile.mkdtemp(
    prefix="lensmarket-image-tests-"
)


@override_settings(
    MEDIA_ROOT=TEST_IMAGE_MEDIA_ROOT,
    STORAGES={
        "default": {
            "BACKEND": "django.core.files.storage.FileSystemStorage",
        },
        "staticfiles": {
            "BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage",
        },
    },
)
class AdminProductImageIdempotencyTests(TestCase):

    @classmethod
    def tearDownClass(cls):
        try:
            super().tearDownClass()
        finally:
            shutil.rmtree(
                TEST_IMAGE_MEDIA_ROOT,
                ignore_errors=True,
            )

    def setUp(self):
        # Start every test with an empty local media directory.
        shutil.rmtree(TEST_IMAGE_MEDIA_ROOT, ignore_errors=True)
        os.makedirs(TEST_IMAGE_MEDIA_ROOT, exist_ok=True)

        self.client = APIClient()

        self.admin = User.objects.create_user(
            email="image-admin@example.com",
            password="TestPassword123!",
            phone="+919876510010",
            role=User.Role.ADMIN,
            is_staff=True,
            email_verified=True,
        )

        self.category = Category.objects.create(
            name="Image Idempotency Test Cameras"
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Image Test Camera",
            brand="LensMarket Test",
        )

        self.url = reverse(
            "admin-product-image-list-create",
            kwargs={"product_pk": self.product.id},
        )

        self.client.force_authenticate(user=self.admin)

    @staticmethod
    def make_image(color=(255, 0, 0), name="camera.png"):
        """
        Generate a real PNG image in memory.
        """

        buffer = io.BytesIO()

        image = Image.new(
            "RGB",
            (10, 10),
            color=color,
        )

        image.save(buffer, format="PNG")

        return SimpleUploadedFile(
            name,
            buffer.getvalue(),
            content_type="image/png",
        )

    def upload_image(
        self,
        upload_id,
        color=(255, 0, 0),
        alt_text="Front view",
        display_order=0,
        is_primary=False,
    ):
        data = {
            "image": self.make_image(color=color),
            "alt_text": alt_text,
            "display_order": display_order,
            "is_primary": is_primary,
        }

        if upload_id is not None:
            data["upload_id"] = str(upload_id)

        return self.client.post(
            self.url,
            data,
            format="multipart",
        )

    def test_new_image_upload_returns_201(self):
        upload_id = uuid.uuid4()

        response = self.upload_image(upload_id)

        self.assertEqual(
            response.status_code,
            201,
            response.data,
        )

        self.assertEqual(ProductImage.objects.count(), 1)

        uploaded_image = ProductImage.objects.get()

        self.assertEqual(uploaded_image.upload_id, upload_id)
        self.assertEqual(len(uploaded_image.upload_payload_hash), 64)
        self.assertTrue(uploaded_image.is_primary)

        # The UUID must not be exposed in the API response.
        self.assertNotIn("upload_id", response.data)

    def test_same_upload_id_and_payload_returns_existing_image(self):
        upload_id = uuid.uuid4()

        first_response = self.upload_image(upload_id)
        second_response = self.upload_image(upload_id)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 200)

        self.assertEqual(
            first_response.data["id"],
            second_response.data["id"],
        )

        self.assertEqual(ProductImage.objects.count(), 1)

        stored_files = [
            name
            for _, _, files in os.walk(TEST_IMAGE_MEDIA_ROOT)
            for name in files
        ]

        self.assertEqual(len(stored_files), 1)

    def test_same_upload_id_with_different_image_returns_409(self):
        upload_id = uuid.uuid4()

        first_response = self.upload_image(
            upload_id,
            color=(255, 0, 0),
        )

        original_image = ProductImage.objects.get()

        second_response = self.upload_image(
            upload_id,
            color=(0, 0, 255),
        )

        self.assertEqual(first_response.status_code, 201)

        self.assertEqual(
            second_response.status_code,
            409,
        )

        self.assertEqual(ProductImage.objects.count(), 1)

        original_image.refresh_from_db()

        self.assertTrue(original_image.is_primary)

    def test_same_upload_id_with_different_metadata_returns_409(self):
        upload_id = uuid.uuid4()

        first_response = self.upload_image(
            upload_id,
            alt_text="Front view",
        )

        second_response = self.upload_image(
            upload_id,
            alt_text="Rear view",
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 409)

        self.assertEqual(ProductImage.objects.count(), 1)

    def test_missing_upload_id_returns_400(self):
        response = self.upload_image(None)

        self.assertEqual(
            response.status_code,
            400,
        )

        self.assertEqual(ProductImage.objects.count(), 0)

    def test_invalid_upload_id_returns_400(self):
        response = self.upload_image("not-a-valid-uuid")

        self.assertEqual(
            response.status_code,
            400,
        )

        self.assertEqual(ProductImage.objects.count(), 0)

    def test_different_upload_ids_can_upload_identical_images(self):
        first_response = self.upload_image(uuid.uuid4())
        second_response = self.upload_image(uuid.uuid4())

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)

        self.assertEqual(ProductImage.objects.count(), 2)

        primary_images = ProductImage.objects.filter(
            product=self.product,
            is_primary=True,
        ).count()

        self.assertEqual(primary_images, 1)

    def test_retry_does_not_change_existing_primary_image(self):
        first_upload_id = uuid.uuid4()
        second_upload_id = uuid.uuid4()

        first_response = self.upload_image(
            first_upload_id,
            color=(255, 0, 0),
        )

        second_response = self.upload_image(
            second_upload_id,
            color=(0, 255, 0),
            is_primary=True,
        )

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(second_response.status_code, 201)

        first_image = ProductImage.objects.get(
            upload_id=first_upload_id,
        )

        second_image = ProductImage.objects.get(
            upload_id=second_upload_id,
        )

        self.assertFalse(first_image.is_primary)
        self.assertTrue(second_image.is_primary)

        # Retry the original upload with its original payload.
        retry_response = self.upload_image(
            first_upload_id,
            color=(255, 0, 0),
        )

        self.assertEqual(retry_response.status_code, 200)

        first_image.refresh_from_db()
        second_image.refresh_from_db()

        self.assertFalse(first_image.is_primary)
        self.assertTrue(second_image.is_primary)

        self.assertEqual(ProductImage.objects.count(), 2)