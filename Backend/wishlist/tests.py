from decimal import Decimal

from django.contrib.auth import get_user_model

from rest_framework import status
from rest_framework.test import APITestCase

from catalog.models import Category, Product, ProductVariant

from wishlist.models import WishlistItem
from django.utils import timezone

User = get_user_model()


class WishlistAPITests(APITestCase):

    def setUp(self):

        # 1. Create two customers.

        self.customer = User.objects.create_user(
            email="customer1@test.com",
            password="TestPassword123!",
            phone="+919876500001",
            email_verified=True
        )

        self.other_customer = User.objects.create_user(
            email="customer2@test.com",
            password="TestPassword123!",
            phone="+919876500002",
            email_verified=True
        )

        # 2. Create a category.

        self.category = Category.objects.create(
            name="Test Electronics"
        )

        # 3. Create a published product.

        self.product = Product.objects.create(
            category=self.category,
            name="Test Camera",
            brand="Sony",
            is_active=True,
            is_published=True
        )

        # 4. Create an available variant.

        ProductVariant.objects.create(
            product=self.product,
            name="New Camera",
            sku="WISH-TEST-001",
            condition=ProductVariant.Condition.NEW,
            price=Decimal("80000.00"),
            stock=5
        )

        # 5. Save the same product for both customers.

        WishlistItem.objects.create(
            user=self.customer,
            product=self.product
        )

        WishlistItem.objects.create(
            user=self.other_customer,
            product=self.product
        )


    def test_customer_sees_only_their_own_wishlist(self):

        self.client.force_authenticate(
            user=self.customer
        )

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK
        )

        self.assertEqual(len(response.data), 1)

        self.assertEqual(
            response.data[0]["product"]["id"],
            self.product.id
        )
        product_data = response.data[0]["product"]

        self.assertEqual(
            len(product_data["variants"]),
            1
        )

        variant_data = product_data["variants"][0]

        self.assertEqual(
            variant_data["name"],
            "New Camera"
        )

        self.assertTrue(
        variant_data["is_available"]
        )

    def test_customer_can_add_product_to_wishlist(self):

        new_product = Product.objects.create(
        category=self.category,
        name="Second Test Camera",
        brand="Canon",
        is_active=True,
        is_published=True
        )

        ProductVariant.objects.create(
        product=new_product,
        name="New Camera",
        sku="WISH-TEST-002",
        price=Decimal("90000.00"),
        stock=3
        )

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": new_product.id},
        format="json"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_201_CREATED
        )

        self.assertEqual(
        response.data["product"]["id"],
        new_product.id
        )

        self.assertTrue(
        response.data["product"]["is_available"]
        )

        self.assertEqual(
        WishlistItem.objects.filter(
            user=self.customer
        ).count(),
        2
        )

    def test_adding_existing_product_does_not_create_duplicate(self):

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": self.product.id},
        format="json"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_200_OK
        )

        self.assertEqual(
        WishlistItem.objects.filter(
            user=self.customer,
            product=self.product
        ).count(),
        1
        )

    def test_customer_cannot_add_nonexistent_product(self):

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": 999999},
        format="json"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_400_BAD_REQUEST
        )

        self.assertIn(
        "product_id",
        response.data
        )

        self.assertEqual(
        WishlistItem.objects.filter(
            user=self.customer
        ).count(),
        1
        )

    def test_customer_cannot_delete_another_customers_item(self):

        other_item = WishlistItem.objects.get(
        user=self.other_customer,
        product=self.product
        )

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.delete(
        f"/api/wishlist/items/{other_item.id}/"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_404_NOT_FOUND
        )

        self.assertTrue(
        WishlistItem.objects.filter(
            pk=other_item.id,
            user=self.other_customer
        ).exists()
        )

    def test_customer_can_delete_their_own_item(self):

        own_item = WishlistItem.objects.get(
        user=self.customer,
        product=self.product
        )

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.delete(
        f"/api/wishlist/items/{own_item.id}/"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_204_NO_CONTENT
        )

        self.assertFalse(
        WishlistItem.objects.filter(
            pk=own_item.id
        ).exists()
        )

        self.assertTrue(
        WishlistItem.objects.filter(
            user=self.other_customer,
            product=self.product
        ).exists()
        )

    def test_unauthenticated_user_cannot_access_wishlist(self):

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
        response.status_code,
        status.HTTP_401_UNAUTHORIZED
        )

    def test_admin_cannot_access_wishlist(self):

        admin = User.objects.create_user(
        email="admin@test.com",
        password="TestPassword123!",
        phone="+919876500003",
        email_verified=True,
        role=User.Role.ADMIN,
        is_staff=True
        )

        self.client.force_authenticate(
        user=admin
        )

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
        response.status_code,
        status.HTTP_403_FORBIDDEN
        )

    def test_blocked_customer_cannot_access_wishlist(self):

        blocked_customer = User.objects.create_user(
        email="blocked@test.com",
        password="TestPassword123!",
        phone="+919876500004",
        email_verified=True,
        is_active=False
        )

        self.client.force_authenticate(
        user=blocked_customer
        )

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
        response.status_code,
        status.HTTP_403_FORBIDDEN
        )

    def test_customer_can_add_out_of_stock_product(self):

        out_of_stock_product = Product.objects.create(
        category=self.category,
        name="Out of Stock Camera",
        brand="Canon",
        is_active=True,
        is_published=True
        )

        ProductVariant.objects.create(
        product=out_of_stock_product,
        name="New Camera",
        sku="WISH-TEST-003",
        price=Decimal("75000.00"),
        stock=0
        )

        self.client.force_authenticate(
        user=self.customer
        )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": out_of_stock_product.id},
        format="json"
        )

        self.assertEqual(
        response.status_code,
        status.HTTP_201_CREATED
        )

        self.assertFalse(
        response.data["product"]["is_available"]
        )

        self.assertIsNone(
        response.data["product"]["starting_price"]
        )

    def test_customer_cannot_add_inactive_product(self):

        inactive_product = Product.objects.create(
        category=self.category,
        name="Inactive Test Camera",
        brand="Sony",
        is_active=False,
        is_published=True
            )

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": inactive_product.id},
        format="json"
    )

        self.assertEqual(
        response.status_code,
        status.HTTP_400_BAD_REQUEST
    )

        self.assertIn(
        "product_id",
        response.data
    )

        self.assertFalse(
        WishlistItem.objects.filter(
            user=self.customer,
            product=inactive_product
        ).exists()
    )

    def test_customer_cannot_add_unpublished_product(self):

        unpublished_product = Product.objects.create(
        category=self.category,
        name="Unpublished Test Camera",
        brand="Canon",
        is_active=True,
        is_published=False
    )

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": unpublished_product.id},
        format="json"
    )

        self.assertEqual(
        response.status_code,
        status.HTTP_400_BAD_REQUEST
    )

        self.assertIn(
        "product_id",
        response.data
    )

        self.assertFalse(
        WishlistItem.objects.filter(
            user=self.customer,
            product=unpublished_product
        ).exists()
    )

    def test_customer_cannot_add_soft_deleted_product(self):

        deleted_product = Product.objects.create(
        category=self.category,
        name="Deleted Test Camera",
        brand="Sony",
        is_active=True,
        is_published=True,
        deleted_at=timezone.now()
    )

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": deleted_product.id},
        format="json"
    )

        self.assertEqual(
        response.status_code,
        status.HTTP_400_BAD_REQUEST
    )

        self.assertIn(
        "product_id",
        response.data
    )

        self.assertFalse(
        WishlistItem.objects.filter(
            user=self.customer,
            product=deleted_product
        ).exists()
    )

    def test_customer_cannot_add_product_from_deleted_category(self):

        deleted_category = Category.objects.create(
        name="Deleted Test Category",
        deleted_at=timezone.now()
    )

        product = Product.objects.create(
        category=deleted_category,
        name="Deleted Category Camera",
        brand="Sony",
        is_active=True,
        is_published=True
    )

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.post(
        "/api/wishlist/items/",
        {"product_id": product.id},
        format="json"
    )

        self.assertEqual(
        response.status_code,
        status.HTTP_400_BAD_REQUEST
    )

        self.assertIn(
        "product_id",
        response.data
    )

        self.assertFalse(
        WishlistItem.objects.filter(
            user=self.customer,
            product=product
        ).exists()
    )

    def test_wishlisted_product_remains_visible_when_stock_runs_out(self):

        variant = ProductVariant.objects.get(
        product=self.product,
        sku="WISH-TEST-001"
    )

    # Simulate the product running out of stock.
        variant.stock = 0
        variant.save(update_fields=["stock"])

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
        response.status_code,
        status.HTTP_200_OK
    )

        self.assertEqual(
        len(response.data),
        1
    )

        self.assertEqual(
        response.data[0]["product"]["id"],
        self.product.id
    )

        self.assertFalse(
        response.data[0]["product"]["is_available"]
    )

        self.assertIsNone(
        response.data[0]["product"]["starting_price"]
    )

    def test_wishlisted_product_remains_visible_when_unpublished(self):

    # Simulate an admin unpublishing the product.
        self.product.is_published = False
        self.product.save(update_fields=["is_published"])

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.get("/api/wishlist/")

        self.assertEqual(
        response.status_code,
        status.HTTP_200_OK
    )

        self.assertEqual(
        len(response.data),
        1
    )

        product_data = response.data[0]["product"]

        self.assertEqual(
        product_data["id"],
        self.product.id
    )

        self.assertFalse(
        product_data["is_available"]
    )

        self.assertIsNone(
        product_data["starting_price"]
    )

    def test_customer_cannot_delete_nonexistent_item(self):

        self.client.force_authenticate(
        user=self.customer
    )

        response = self.client.delete(
        "/api/wishlist/items/999999/"
    )

        self.assertEqual(
        response.status_code,
        status.HTTP_404_NOT_FOUND
    )

        self.assertEqual(
        WishlistItem.objects.filter(
            user=self.customer
        ).count(),
        1
    )