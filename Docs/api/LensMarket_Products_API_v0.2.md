# LensMarket — Products API Module

**Module version:** 0.2.0  
**Status:** Planning contract — not yet implemented or tested  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`

> This is the Products module only. It is designed to sit alongside the existing Authentication and Categories API documentation. The OpenAPI file contains the same module paths and schemas for import into Postman or an OpenAPI viewer.

## 1. Scope

This module covers public product discovery and admin product, variant, price, stock-adjustment history, and image management.

### Public endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/brands/` | Get distinct brands in the public catalogue |
| GET | `/products/` | List and filter public products |
| GET | `/products/{product_id}/` | Get public product details, active variants and images |

### Admin endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/products/` | List all products, including inactive products |
| POST | `/admin/products/` | Create a product |
| GET | `/admin/products/{product_id}/` | Get a product, all variants and images for administration |
| PATCH | `/admin/products/{product_id}/` | Update product information |
| PATCH | `/admin/products/{product_id}/status/` | Activate or deactivate a product |
| POST | `/admin/products/{product_id}/variants/` | Create a variant |
| PATCH | `/admin/variants/{variant_id}/` | Update variant descriptive information |
| PATCH | `/admin/variants/{variant_id}/price/` | Change a variant price and write price history |
| PATCH | `/admin/variants/{variant_id}/status/` | Activate or deactivate a variant |
| POST | `/admin/variants/{variant_id}/stock-adjustments/` | Make a manual stock adjustment and write its history |
| GET | `/admin/variants/{variant_id}/price-history/` | View a variant's price-change history |
| GET | `/admin/variants/{variant_id}/stock-adjustments/` | View a variant's manual stock-adjustment history |
| POST | `/admin/products/{product_id}/images/` | Upload a product-level image |
| POST | `/admin/variants/{variant_id}/images/` | Upload a variant-specific image |
| PATCH | `/admin/images/{image_id}/` | Update image metadata |
| DELETE | `/admin/images/{image_id}/` | Permanently delete an image and its stored file |

## 2. API conventions

- JSON requests and responses use `Content-Type: application/json`, except image uploads, which use `multipart/form-data`.
- Admin endpoints require `Authorization: Bearer <access_token>` and an authenticated user whose role is `admin`.
- Public endpoints do not require authentication.
- The backend is authoritative for IDs, SKU, active status, stock calculations, price history and admin attribution.
- Never accept `admin_id`, `stock_before`, `stock_after`, `old_price`, `sku` or server-managed fields from the client.
- Timestamps use ISO 8601 date-time format.
- Product and variant deactivation is a status change, not physical deletion.
- Image deletion is permanent: delete the image record and its stored file after validating the deletion rules.

## 3. Standard error response

All errors use this response shape. `field_errors` is included when individual input fields are responsible for the error.

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please check the submitted information.",
  "field_errors": {
    "price": ["Price must be greater than zero."]
  }
}
```

### Common HTTP errors

| HTTP status | Error code | When it is used |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid field, filter, price, stock adjustment, condition combination or activation request |
| 401 | `AUTHENTICATION_REQUIRED` | Missing, invalid or expired access token on an admin endpoint |
| 403 | `PERMISSION_DENIED` | Authenticated non-admin attempts an admin operation |
| 404 | `NOT_FOUND` | Product, variant or image does not exist; public product is inactive or not publicly available |
| 409 | `RESOURCE_CONFLICT` | A uniqueness or state conflict prevents the operation |
| 413 | `FILE_TOO_LARGE` | Uploaded image exceeds the configured upload limit |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Upload is not an accepted image media type |
| 429 | `TOO_MANY_REQUESTS` | Request throttling limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

For public product detail, an inactive or otherwise non-public product returns `404` rather than exposing its administrative state.

## 4. Shared product and variant rules

### 4.1 Product visibility

A product is eligible for the public catalogue only when:

1. `products.is_active = true`; and
2. it has at least one variant with `product_variants.is_active = true`.

If the parent product is inactive, the entire product is hidden from customers, regardless of variant status or stock.

### 4.2 Variant visibility and stock

- Only active variants are returned by public endpoints.
- An active variant with `stock = 0` remains visible and is represented as out of stock.
- An inactive variant is not returned publicly.
- If a product has several active variants, each can have its own condition, price and stock.
- A product is included in a filtered public result only if at least one active variant matches all selected variant-level filters.
- When variant filters are used, the public list response contains only the matching variants for that product. Without variant filters, it contains all active variants.

### 4.3 Product and variant creation defaults

- New products are created with `is_active = false`.
- New variants are created with `is_active = false` and `stock = 0`.
- The client cannot set these defaults in the create request.
- Newly created variants receive an automatically generated unique SKU in the format `LM-VAR-000123` (six-digit sequence in the example).
- The SKU is returned by the backend and is not editable through this API.
- Initial inventory must be added through the stock-adjustment endpoint, not the variant-create request.

### 4.4 Pre-owned condition rules

`condition` must be `new` or `pre_owned`.

- For `new`, `condition_grade` is not required.
- For `pre_owned`, `condition_grade` is required and must be one of `excellent`, `good`, `fair` or `poor`.
- For a `pre_owned` variant with grade `poor`, `condition_description` is mandatory.
- For other pre-owned grades, `condition_description` is optional.
- These conditional rules must be enforced by backend validation.

### 4.5 Price and order history

- Variant price must be greater than zero.
- Price changes use the dedicated price endpoint and create a `variant_price_history` record.
- A price-history record contains the variant, admin, old price, new price, optional reason and creation timestamp.
- The variant update and history insert must occur in one database transaction.
- Do not create a history record when the submitted price equals the current price.
- Existing orders retain the unit price snapshot stored in `order_items`; later variant price changes must not alter past orders.

### 4.6 Stock adjustment history

- Variant stock cannot be negative.
- A manual adjustment must have a non-zero signed `quantity_change` and a mandatory reason.
- The backend calculates `stock_before` and `stock_after`; the client must not submit them.
- The backend identifies `admin_id` from the authenticated user.
- The variant stock update and `variant_stock_adjustments` insert must occur in one database transaction.
- `stock_after = stock_before + quantity_change` and `stock_after >= 0`.
- These records cover manual admin adjustments. Automatic order placement/cancellation stock movements belong to the Orders module and must not be represented as manual admin adjustments.

### 4.7 Image rules

- `product_images.variant_id = null` represents a product-level image.
- A non-null `variant_id` represents a variant-specific image.
- A variant-specific image must reference a variant belonging to the same `product_id`.
- Product activation requires at least one product-level image and at least one active variant.
- Product detail includes product-level images and images belonging to active variants. Images belonging to inactive variants are hidden publicly.
- A product card returns a designated primary product-level image when one exists; otherwise it uses the first product-level image ordered by `display_order` as a fallback.
- At most one image should be primary within a product-level image group or within a given variant's image group. When an image is marked primary, the backend clears the previous primary flag in that same group.
- The backend returns a usable image `url`; it does not expose the internal `storage_key` to customers.
- Image uploads use `multipart/form-data`. Allowed formats and maximum upload size must be configured by the project before implementation.
- Image deletion permanently removes the database record and stored file. An admin cannot delete the last product-level image while its product is active.

## 5. Public endpoints

### 5.1 Get brands

**Method and path:** `GET /brands/`  
**Access:** Public.  
**Purpose:** Return distinct brand names from products currently eligible for the public catalogue, sorted alphabetically.

**Success — `200 OK`**

```json
[
  {"name": "Canon"},
  {"name": "Fujifilm"},
  {"name": "Nikon"},
  {"name": "Sony"}
]
```

No separate Brands table is required; the backend derives this list from the `products.brand` field.

### 5.2 List products

**Method and path:** `GET /products/`  
**Access:** Public.  
**Purpose:** Return public products with eligible active variants.

**Query parameters**

| Parameter | Type | Description |
|---|---|---|
| `search` | string | Case-insensitive partial search across product name, brand, description and variant name |
| `category` | integer | Match `products.category_id` |
| `brand` | string | Case-insensitive exact match against `products.brand` |
| `condition` | `new` \| `pre_owned` | Match active variants by condition |
| `min_price` | decimal | Minimum matching variant price, inclusive |
| `max_price` | decimal | Maximum matching variant price, inclusive |
| `in_stock` | boolean | `true`: variant stock greater than zero; `false`: variant stock equal to zero; omitted: both |
| `ordering` | `-created_at` \| `price` \| `-price` | Default `-created_at`; `price` is low-to-high; `-price` is high-to-low |
| `page` | integer | Page number, default `1` |
| `page_size` | integer | Results per page, default `12`, maximum `48` |

**Examples**

```http
GET /products/?search=Canon
GET /products/?category=3&brand=Canon
GET /products/?condition=pre_owned&min_price=30000&max_price=60000
GET /products/?in_stock=true&ordering=price
GET /products/?ordering=-price&page=2&page_size=12
```

**Combined filter behaviour**

- Product-level filters (`search`, `category`, `brand`) apply to the parent product.
- `condition`, `min_price`, `max_price` and `in_stock` apply to variants.
- When multiple variant filters are supplied, the **same variant** must satisfy all of them. Do not satisfy the price filter using one variant and the condition filter using another.
- The product appears when at least one active variant matches all filters.
- The response includes only variants that match the supplied variant filters.
- If no variant filters are supplied, return all active variants for each eligible product.
- `min_price` must not exceed `max_price`; invalid ranges return `400 VALIDATION_ERROR`.

**Sorting behaviour**

- Default: newest products first (`created_at` descending).
- `ordering=price`: ascending by each product's lowest price among the active variants matching the other filters.
- `ordering=-price`: descending by that same lowest matching variant price.
- The response's `starting_price` uses the lowest price among the variants included for that product.

**Success — `200 OK`**

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 15,
      "category_id": 3,
      "name": "Canon EOS R50",
      "brand": "Canon",
      "description": "A compact mirrorless camera.",
      "starting_price": "50000.00",
      "primary_image": {
        "id": 91,
        "url": "https://cdn.example.com/products/canon-r50-main.jpg",
        "alt_text": "Canon EOS R50 front view"
      },
      "variants": [
        {
          "id": 123,
          "name": "Body only",
          "condition": "new",
          "condition_grade": null,
          "price": "50000.00",
          "stock": 5,
          "is_in_stock": true
        }
      ]
    }
  ]
}
```

`next` and `previous` are pagination URLs or `null`. Decimal monetary values are serialized as strings to avoid floating-point ambiguity.

### 5.3 Get product details

**Method and path:** `GET /products/{product_id}/`  
**Access:** Public.  
**Purpose:** Return full customer-facing details for one eligible product.

The response contains product information, all active variants, and all product-level images plus images linked to active variants. Each image includes `variant_id`: `null` for a product-level image, or the associated variant ID for a variant-specific image. Images belonging to inactive variants are omitted. An active variant with zero stock is still included.

If the parent product is inactive or the product has no active variants, return `404 NOT_FOUND`.

**Success — `200 OK`**

```json
{
  "id": 15,
  "category_id": 3,
  "name": "Canon EOS R50",
  "brand": "Canon",
  "description": "A compact mirrorless camera.",
  "images": [
    {
      "id": 91,
      "variant_id": null,
      "url": "https://cdn.example.com/products/canon-r50-main.jpg",
      "alt_text": "Canon EOS R50 front view",
      "is_primary": true,
      "display_order": 0
    },
    {
      "id": 92,
      "variant_id": 123,
      "url": "https://cdn.example.com/products/canon-r50-body-detail.jpg",
      "alt_text": "Body-only configuration",
      "is_primary": false,
      "display_order": 1
    }
  ],
  "variants": [
    {
      "id": 123,
      "name": "Body only",
      "condition": "new",
      "condition_grade": null,
      "condition_description": null,
      "price": "50000.00",
      "stock": 5,
      "is_in_stock": true
    }
  ]
}
```

The customer must select a variant before adding the product to the cart. When there is exactly one active variant, the frontend automatically selects it. If it has zero stock, it remains selected but Add to Cart is disabled.

## 6. Admin product endpoints

All endpoints in this section require an admin access token.

### 6.1 List all products

**Method and path:** `GET /admin/products/`  
**Purpose:** Return active and inactive products for administration.

**Query parameters:** `search`, `category`, `brand`, `is_active`, `page`, `page_size`.

- `search` checks product name, brand, description and related variant names.
- `is_active` accepts `true` or `false`.
- Default ordering is newest first (`created_at` descending).
- Pagination defaults to 12; maximum page size is 48.

**Success — `200 OK`:** Paginated response with `count`, `next`, `previous` and `results`. Each result includes product ID, category ID, name, brand, description, active status and creation timestamp.

### 6.2 Create product

**Method and path:** `POST /admin/products/`  
**Purpose:** Create the parent product record only. Variants and images are added through separate endpoints.

**Request body**

```json
{
  "category_id": 3,
  "name": "Canon EOS R50",
  "brand": "Canon",
  "description": "A compact mirrorless camera."
}
```

**Success — `201 Created`**

```json
{
  "id": 15,
  "category_id": 3,
  "name": "Canon EOS R50",
  "brand": "Canon",
  "description": "A compact mirrorless camera.",
  "is_active": false
}
```

**Rules:** category must exist; backend creates the product with `is_active = false`; client cannot set `is_active`; variant and image creation are separate requests.

### 6.3 Get product for administration

**Method and path:** `GET /admin/products/{product_id}/`  
**Purpose:** Return the product, every variant (active and inactive), and all associated images. Admins can inspect inactive variants and their images.

**Success — `200 OK`:** Product detail structure with product fields, variants including status, price, stock, SKU and condition information, and image metadata/URLs.

### 6.4 Update product information

**Method and path:** `PATCH /admin/products/{product_id}/`  
**Purpose:** Update product descriptive and classification fields. Activation is handled by the status endpoint.

**Allowed request fields:** `category_id`, `name`, `brand`, `description`. At least one field is required. Do not accept `is_active` through this endpoint.

### 6.5 Activate or deactivate product

**Method and path:** `PATCH /admin/products/{product_id}/status/`

**Request body**

```json
{"is_active": true}
```

**Activation checks:**

1. At least one active variant exists.
2. At least one product-level image exists (`product_images.variant_id IS NULL`).

If either condition fails, return `400 VALIDATION_ERROR` with a useful message. Deactivation is allowed at any time and hides the entire product from public endpoints. Activating a variant does not automatically activate its parent product.

## 7. Admin variant endpoints

All endpoints in this section require an admin access token.

### 7.1 Create variant

**Method and path:** `POST /admin/products/{product_id}/variants/`

**New variant request — new condition**

```json
{
  "name": "Body only",
  "condition": "new",
  "price": "50000.00"
}
```

**New variant request — pre-owned condition**

```json
{
  "name": "Body only",
  "condition": "pre_owned",
  "condition_grade": "good",
  "condition_description": "Minor scratches on the body.",
  "price": "42000.00"
}
```

**Backend responsibilities:**

- Verify the parent product exists.
- Validate condition and conditional grade/description rules.
- Reject price less than or equal to zero.
- Generate a unique SKU, e.g. `LM-VAR-000123`.
- Set `stock = 0` and `is_active = false`.
- Do not accept client-supplied SKU, stock or active status.

**Success — `201 Created`:** return the created variant, including generated ID and SKU, zero stock and inactive status.

### 7.2 Update variant descriptive information

**Method and path:** `PATCH /admin/variants/{variant_id}/`

Allowed fields: `name`, `condition_grade`, `condition_description`. Apply pre-owned validation after changes. Price changes, stock changes, activation and SKU are handled separately and must not be updated through this endpoint.

### 7.3 Change variant price

**Method and path:** `PATCH /admin/variants/{variant_id}/price/`

**Request body**

```json
{
  "price": "55000.00",
  "reason": "Supplier price increase"
}
```

`reason` is optional.

**Backend responsibilities:** validate price greater than zero; read the previous price; identify admin from the access token; update the variant price and insert `variant_price_history` in one transaction; do not create a history record if the price has not changed.

**Success — `200 OK`:** return updated variant price and the recorded change details.

### 7.4 Activate or deactivate variant

**Method and path:** `PATCH /admin/variants/{variant_id}/status/`

Request body:

```json
{"is_active": true}
```

or

```json
{"is_active": false}
```

Variant activation does not automatically activate its parent product. Deactivation hides the variant from public product responses but does not delete it or its history.

### 7.5 Make manual stock adjustment

**Method and path:** `POST /admin/variants/{variant_id}/stock-adjustments/`

**Request body — add inventory**

```json
{
  "quantity_change": 10,
  "reason": "New inventory received"
}
```

**Request body — reduce inventory**

```json
{
  "quantity_change": -2,
  "reason": "Damaged items"
}
```

**Backend responsibilities:**

- Require a non-zero signed integer and a non-empty reason.
- Read and safely lock/recheck current stock to prevent concurrent adjustments from producing incorrect stock.
- Calculate `stock_before` and `stock_after` on the server.
- Reject an adjustment that would make stock negative.
- Identify the admin from the access token.
- Update stock and insert `variant_stock_adjustments` in one database transaction.

**Success — `201 Created`**

```json
{
  "variant_id": 123,
  "quantity_change": 10,
  "stock_before": 0,
  "stock_after": 10,
  "reason": "New inventory received",
  "adjusted_by": 2
}
```

The backend supplies `stock_before`, `stock_after` and `adjusted_by`; the client sends none of these fields.

### 7.6 View variant price history

**Method and path:** `GET /admin/variants/{variant_id}/price-history/`  
**Access:** Admin only.  
**Purpose:** Return the recorded price changes for one variant. This endpoint is read-only and does not create or modify history records.

**Query parameters:** `page` (default `1`) and `page_size` (default `12`, maximum `48`). Results are ordered newest first by `created_at` descending.

**Success — `200 OK`**

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 501,
      "variant_id": 123,
      "old_price": "50000.00",
      "new_price": "55000.00",
      "reason": "Supplier price increase",
      "changed_by": 2,
      "created_at": "2026-11-23T10:30:00+05:30"
    }
  ]
}
```

`reason` may be `null`. `changed_by` identifies the admin who performed the change.

### 7.7 View variant stock-adjustment history

**Method and path:** `GET /admin/variants/{variant_id}/stock-adjustments/`  
**Access:** Admin only.  
**Purpose:** Return the manual stock adjustments recorded for one variant. This endpoint is read-only and does not create or modify history records. Automatic order and cancellation stock movements are not included in this manual-adjustment history.

**Query parameters:** `page` (default `1`) and `page_size` (default `12`, maximum `48`). Results are ordered newest first by `created_at` descending.

**Success — `200 OK`**

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 801,
      "variant_id": 123,
      "quantity_change": 10,
      "stock_before": 0,
      "stock_after": 10,
      "reason": "New inventory received",
      "adjusted_by": 2,
      "created_at": "2026-11-23T10:35:00+05:30"
    }
  ]
}
```

A request for a non-existent variant returns `404 NOT_FOUND`.

## 8. Admin image endpoints

All image-management endpoints require an admin access token.

### 8.1 Upload product-level image

**Method and path:** `POST /admin/products/{product_id}/images/`  
**Content type:** `multipart/form-data`.

Fields:

| Field | Type | Required | Description |
|---|---|---|---|
| `file` | binary | Yes | Image file |
| `alt_text` | string | Yes | Accessible image description |
| `display_order` | integer | No | Defaults to `0`; must be non-negative |
| `is_primary` | boolean | No | Defaults to `false` |

The backend creates a `product_images` record with the supplied product ID and `variant_id = null`.

### 8.2 Upload variant-specific image

**Method and path:** `POST /admin/variants/{variant_id}/images/`  
**Content type:** `multipart/form-data`.

Uses the same fields as product-level image upload. The backend identifies the parent product from the variant and stores both `product_id` and `variant_id`. The client must not choose a different product ID.

### 8.3 Update image metadata

**Method and path:** `PATCH /admin/images/{image_id}/`

Allowed fields: `alt_text`, `display_order`, `is_primary`. `display_order` must be non-negative. If `is_primary` becomes true, clear the prior primary flag only within the same product-level or variant-level image group. The file itself and `storage_key` are not updated through this endpoint.

### 8.4 Permanently delete image

**Method and path:** `DELETE /admin/images/{image_id}/`

Delete the database record and stored image file. If the image is the last product-level image of an active product, reject deletion with `400 VALIDATION_ERROR`. On success return `204 No Content`.

## 9. Database mapping

| API resource | Main database tables |
|---|---|
| Public brands | `products`, `product_variants` |
| Public product list/detail | `products`, `categories`, `product_variants`, `product_images` |
| Product administration | `products`, `categories` |
| Variant creation/updates | `product_variants`, `products` |
| Price updates and price history reads | `product_variants`, `variant_price_history`, `users` |
| Manual stock adjustments and history reads | `product_variants`, `variant_stock_adjustments`, `users` |
| Image management | `product_images`, `products`, `product_variants` |

## 10. Important implementation notes

1. Use database transactions for price + price-history writes and stock + stock-history writes.
2. Use appropriate locking/concurrency control during stock updates.
3. Enforce SKU uniqueness in the database and generate it on the backend.
4. Do not expose internal image `storage_key` values. Return resolvable URLs.
5. Enforce that a variant-specific image's variant belongs to the same product stored in the image row.
6. Keep product and variant deactivation separate from physical deletion.
7. This is a planning contract. The endpoints still need implementation, migrations, tests and configuration before Postman requests can be expected to work.

## 11. Exam-ready endpoint summary

| Area | Method | Endpoint |
|---|---|---|
| Brands | GET | `/brands/` |
| Public products | GET | `/products/` |
| Public product detail | GET | `/products/{product_id}/` |
| Admin product list | GET | `/admin/products/` |
| Admin product create | POST | `/admin/products/` |
| Admin product detail | GET | `/admin/products/{product_id}/` |
| Admin product update | PATCH | `/admin/products/{product_id}/` |
| Product status | PATCH | `/admin/products/{product_id}/status/` |
| Create variant | POST | `/admin/products/{product_id}/variants/` |
| Update variant | PATCH | `/admin/variants/{variant_id}/` |
| Variant price | PATCH | `/admin/variants/{variant_id}/price/` |
| Variant status | PATCH | `/admin/variants/{variant_id}/status/` |
| Stock adjustment | POST | `/admin/variants/{variant_id}/stock-adjustments/` |
| Price history | GET | `/admin/variants/{variant_id}/price-history/` |
| Stock adjustment history | GET | `/admin/variants/{variant_id}/stock-adjustments/` |
| Product image upload | POST | `/admin/products/{product_id}/images/` |
| Variant image upload | POST | `/admin/variants/{variant_id}/images/` |
| Image metadata | PATCH | `/admin/images/{image_id}/` |
| Delete image | DELETE | `/admin/images/{image_id}/` |
