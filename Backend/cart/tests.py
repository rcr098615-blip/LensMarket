from decimal import Decimal

from django.test import TestCase
from django.contrib.auth import get_user_model

from cart.models import Cart, CartItem
from cart.serializers import CartItemSerializer

from catalog.models import Category, Product, ProductVariant
from types import SimpleNamespace

class CartItemSerializerTests(TestCase):

    def setUp(self):
        self.user = get_user_model().objects.create(
            email="cart-test@example.com",
            phone="9876543210"
        )

        self.category = Category.objects.create(
            name="Cameras"
        )

        self.product = Product.objects.create(
            category=self.category,
            name="Test Camera",
            brand="Test Brand",
            is_active=True,
            is_published=True
        )

        self.variant = ProductVariant.objects.create(
            product=self.product,
            name="Body Only",
            sku="CART-TEST-001",
            price=Decimal("999.00"),
            stock=5
        )

        self.cart = Cart.objects.create(
            user=self.user
        )

        self.cart_item = CartItem.objects.create(
            cart=self.cart,
            variant=self.variant,
            quantity=2
        )

    def test_cart_item_includes_product_id(self):

        serializer = CartItemSerializer(self.cart_item)
        data = serializer.data

        self.assertEqual(
            data["product_id"],
            self.product.id
        )

        self.assertEqual(
            data["variant_id"],
            self.variant.id
        )


    def test_cart_item_returns_primary_image(self):
        self.product.public_images = [
        SimpleNamespace(
            is_primary=False,
            image=SimpleNamespace(url="/media/secondary.jpg")
        ),
        SimpleNamespace(
            is_primary=True,
            image=SimpleNamespace(url="/media/primary.jpg")
        ),
        ]

        data = CartItemSerializer(self.cart_item).data

        self.assertEqual(
            data["primary_image"],
            "/media/primary.jpg"
        )


    def test_cart_item_falls_back_to_first_image(self):
        self.product.public_images = [
        SimpleNamespace(
            is_primary=False,
            image=SimpleNamespace(url="/media/first.jpg")
        ),
        SimpleNamespace(
            is_primary=False,
            image=SimpleNamespace(url="/media/second.jpg")
        ),
        ]

        data = CartItemSerializer(self.cart_item).data

        self.assertEqual(
        data["primary_image"],
        "/media/first.jpg"
        )


    def test_cart_item_returns_none_without_images(self):
        self.product.public_images = []

        data = CartItemSerializer(self.cart_item).data

        self.assertIsNone(data["primary_image"])
