# LensMarket — Cart & Wishlist API Module

**Module:** 4 — Cart & Wishlist API  
**Module version:** 0.1.0  
**Contract status:** Planning contract — not yet implemented or tested  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`  
**Related contract:** `LensMarket_Products_API_v0.2.md`  
**OpenAPI file:** `LensMarket_Cart_Wishlist_OpenAPI_v0.1.yaml`

> This document defines customer cart and wishlist behaviour. It builds on the existing LensMarket ERD and Products API contract. It does not implement checkout, create orders, reserve stock, or process payments.

## 1. Scope

This module covers:

- Retrieving the authenticated customer's cart.
- Adding a purchasable product variant to the cart.
- Incrementing quantity when the same variant is added again.
- Replacing an existing cart line's quantity.
- Removing one cart line or clearing the customer's cart.
- Calculating the current cart subtotal using current backend prices.
- Detecting and retaining cart lines that have become unavailable.
- Retrieving, adding and removing product-level wishlist entries.

### 1.1 Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/cart/` | Retrieve the current customer's cart and calculated summary |
| POST | `/cart/items/` | Add a variant, incrementing an existing line when present |
| PATCH | `/cart/items/{item_id}/` | Replace the quantity on one cart line |
| DELETE | `/cart/items/{item_id}/` | Remove one cart line |
| DELETE | `/cart/` | Clear the current customer's cart |
| GET | `/wishlist/` | Retrieve the current customer's wishlist |
| POST | `/wishlist/items/` | Add a product to the wishlist |
| DELETE | `/wishlist/items/{product_id}/` | Remove a product from the wishlist |

All paths are relative to the `/api` base URL and use trailing slashes.

## 2. API conventions and access

- All Cart and Wishlist endpoints require a valid JWT access token.
- These are customer endpoints. A blocked account or a user without customer access must not perform commerce actions.
- Use `Authorization: Bearer <access_token>`.
- Request and response bodies use `application/json`.
- IDs are integer database identifiers.
- Monetary values are decimal strings with two fractional digits, for example `"185000.00"`.
- The backend is authoritative for user identity, variant identity, product status, condition, price, stock and totals.
- Never accept a client-supplied `user_id`, `price`, `line_total`, `subtotal`, `available_stock`, `availability`, or checkout eligibility flag as trusted input.
- The backend identifies the customer from the authenticated request (`request.user`).
- Every cart and wishlist query must be scoped to the authenticated customer.
- A customer must not be able to read, modify or delete another customer's cart or wishlist rows by changing an ID.
- Apply appropriate throttling to mutation endpoints.

### 2.1 Standard error response

All error responses use the shared LensMarket error envelope. `field_errors` is included when field validation is relevant.

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please check the submitted information.",
  "field_errors": {
    "quantity": ["Quantity must be a positive integer."]
  }
}
```

### 2.2 HTTP status conventions

| HTTP status | Error code | When it is used |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid request body, invalid type or invalid quantity |
| 401 | `AUTHENTICATION_REQUIRED` | Missing, invalid or expired access token |
| 403 | `PERMISSION_DENIED` / `ACCOUNT_BLOCKED` | User lacks customer permission or account is blocked |
| 404 | `NOT_FOUND` | Requested cart row or product is not available within the customer's permitted scope |
| 409 | `RESOURCE_CONFLICT` or a specific conflict code | Stock conflict, unavailable variant, or checkout blocked by cart state |
| 429 | `TOO_MANY_REQUESTS` | Mutation throttling limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

## 3. Database structure

The existing ERD already defines the two tables required by this module. No additional Cart or Wishlist table is introduced by this contract.

### 3.1 `cart_items`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `user_id` | Customer who owns the cart row |
| `variant_id` | Purchasable product variant |
| `quantity` | Requested quantity; default `1` |
| `created_at` | Row creation timestamp |
| `updated_at` | Last update timestamp |

Required database rule: unique constraint on `(user_id, variant_id)`. Foreign keys: `user_id` references `users.id`; `variant_id` references `product_variants.id`.

### 3.2 `wishlist_items`

| Column | Purpose |
|---|---|
| `id` | Primary key |
| `user_id` | Customer who owns the wishlist row |
| `product_id` | General catalogue product, not a variant |
| `created_at` | Row creation timestamp |

Required database rule: unique constraint on `(user_id, product_id)`. Foreign keys: `user_id` references `users.id`; `product_id` references `products.id`.

### 3.3 Derived response fields — no database columns

The following are calculated when the cart or wishlist is retrieved. They must not be stored as authoritative values in the cart tables:

- Cart line `availability`.
- Cart line `available_stock`.
- Cart line `line_total`.
- Cart `item_count`, `available_item_count` and `unavailable_items_count`.
- Cart `subtotal`, `checkout_eligible` and `checkout_blockers`.
- Wishlist item's `is_available` flag.

Cart rows do not store a price snapshot. The current variant price is read from the Products data whenever the cart is returned or checkout is validated.

## 4. Shared product and variant availability rules

Use the customer-facing availability behaviour defined by Products API v0.2:

1. A product is publicly available when its product status is active and it has at least one active variant.
2. Only active variants are purchasable by customers.
3. An active variant with `stock = 0` remains a valid catalogue variant but cannot be purchased at that moment.
4. An inactive variant or inactive product cannot be newly added to the cart.
5. Product and variant status must be checked using current database values, not values submitted by the frontend.

**Schema reconciliation required before implementation:** the current ERD names product flags `is_published` and `is_deleted`, while Products API v0.2 describes the semantic product flag as `is_active`. The ERD also names variant columns `variant_name` and `condition_notes`, while Products API v0.2 serializes those concepts as `name` and `condition_description`. The implementation team must document the ORM/serializer mapping or migrate the schema. This Cart & Wishlist contract uses the Products API response names at the API boundary and does not silently rename or add database columns.

### 4.1 Cart availability values

Every cart row returned by `GET /cart/` has one of these derived values:

| Value | Meaning |
|---|---|
| `available` | Product and variant are active, and requested quantity is no greater than current stock |
| `out_of_stock` | Product and variant are active, but current stock is zero |
| `insufficient_stock` | Product and variant are active, stock is greater than zero, but less than the cart quantity |
| `unavailable` | Product is inactive/deleted, or the variant is inactive |

`available_stock` is the current stock count when the product and variant are active. It is `null` when the product or variant is inactive/unavailable. A current stock value of zero is returned as `0`, not `null`.

`line_total` is `current_variant_price × cart_quantity` only when `availability = available`. For all other availability values, `line_total` is `null` and the line is excluded from the cart subtotal.

### 4.2 Retain unavailable cart rows — confirmed business rule

When a product or variant becomes unavailable after it has been added:

- Keep the cart row. Do not silently delete it.
- Return it from `GET /cart/` and set the correct availability value.
- Provide a customer-readable reason through `checkout_blockers`.
- Exclude its line total from the payable cart subtotal.
- Set `checkout_eligible = false` while any unavailable row remains.
- Allow the customer to remove the row.
- Do not reserve, deduct or restore stock as a side effect of retaining or removing the row.

Checkout must not proceed until the customer removes every unavailable cart row. The Checkout API must independently re-check this rule; it must not trust a flag supplied by the frontend.

### 4.3 Cart summary calculations

- `item_count`: sum of quantities across every cart row, including unavailable rows.
- `available_item_count`: sum of quantities for rows whose availability is `available`.
- `unavailable_items_count`: number of cart rows whose availability is not `available` (row count, not summed quantity).
- `subtotal`: sum of line totals for `available` rows only.
- `checkout_eligible`: `true` only when the cart has at least one available item and has no unavailable rows.
- `checkout_blockers`: one entry for each unavailable cart row. For an empty cart, return one cart-level blocker with code `EMPTY_CART`.

Shipping, discounts, taxes (if later introduced) and the final payable total are not calculated by this module. The cart subtotal is an estimate based on current variant prices; checkout recalculates all authoritative values.

## 5. Cart endpoints

### 5.1 Retrieve cart

**Method and path:** `GET /cart/`  
**Access:** Authenticated customer.  
**Purpose:** Return all cart rows for the current customer, including rows that have become unavailable, together with current product/variant data and a calculated summary.

**Success — `200 OK`**

```json
{
  "items": [
    {
      "id": 12,
      "variant": {
        "id": 42,
        "name": "Body Only",
        "condition": "new",
        "condition_grade": null,
        "condition_description": null,
        "price": "185000.00",
        "product": {
          "id": 8,
          "name": "Sony Alpha 7 IV",
          "brand": "Sony",
          "image_url": "https://cdn.example.com/products/sony-a7iv.jpg"
        }
      },
      "quantity": 2,
      "line_total": "370000.00",
      "available_stock": 5,
      "availability": "available"
    },
    {
      "id": 13,
      "variant": {
        "id": 51,
        "name": "Grade B",
        "condition": "pre_owned",
        "condition_grade": "good",
        "condition_description": "Minor cosmetic marks.",
        "price": "120000.00",
        "product": {
          "id": 10,
          "name": "Canon RF 70-200mm",
          "brand": "Canon",
          "image_url": null
        }
      },
      "quantity": 1,
      "line_total": null,
      "available_stock": 0,
      "availability": "out_of_stock"
    }
  ],
  "item_count": 3,
  "available_item_count": 2,
  "unavailable_items_count": 1,
  "subtotal": "370000.00",
  "checkout_eligible": false,
  "checkout_blockers": [
    {
      "cart_item_id": 13,
      "code": "OUT_OF_STOCK",
      "message": "This item is currently out of stock. Remove it to continue."
    }
  ]
}
```

The example is illustrative. Product and variant values must be loaded from the database. `image_url` may be `null` when no suitable product-level image exists.

**Rules:**

1. Query only rows belonging to the authenticated customer.
2. Return every stored row, even if the product or variant is now inactive.
3. Calculate availability from the latest product status, variant status and stock.
4. Return the current variant price; do not return a previously cached cart price.
5. Calculate totals using decimal arithmetic on the backend.
6. Do not reserve inventory or modify stock during retrieval.

### 5.2 Add a variant to cart

**Method and path:** `POST /cart/items/`  
**Access:** Authenticated customer.  
**Purpose:** Add a purchasable variant. If the same variant is already in the customer's cart, increment that row's quantity.

**Request body**

```json
{
  "variant_id": 42,
  "quantity": 2
}
```

**Validation and behaviour:**

1. `variant_id` is required and must be an integer identifying an existing variant.
2. `quantity` is required and must be a positive integer. Reject zero, negative values, decimals and booleans.
3. The product must be active/not deleted and the variant must be active.
4. The variant must have enough current stock for the requested addition.
5. If no cart row exists for this customer and variant, create one with the requested quantity.
6. If a row already exists, set the new quantity to `existing_quantity + requested_quantity`. Do not replace the existing quantity.
7. Validate the combined quantity against current stock before committing the update.
8. If combined quantity exceeds current stock, reject the complete operation. Do not partially add units and do not change the existing row.
9. Do not accept a price, product name, stock count, condition or user ID from the request.
10. The backend returns the updated full cart representation so the frontend can refresh item rows and summary values.

**Success:**

- `201 Created` when a new cart row is created.
- `200 OK` when the quantity of an existing row is incremented.
- Both responses use the complete `CartResponse` schema.

**Conflict example — insufficient stock, `409 Conflict`**

```json
{
  "code": "INSUFFICIENT_STOCK",
  "message": "The requested quantity is unavailable.",
  "field_errors": {
    "quantity": ["Only 2 units are currently available."]
  }
}
```

A zero-stock variant may return `409 OUT_OF_STOCK`. An inactive product or variant may return `409 PRODUCT_UNAVAILABLE`. If the referenced variant does not exist, return `404 NOT_FOUND`.

### 5.3 Update cart quantity

**Method and path:** `PATCH /cart/items/{item_id}/`  
**Access:** Authenticated customer.  
**Purpose:** Replace the quantity of one existing cart row.

**Request body**

```json
{
  "quantity": 3
}
```

**Rules:**

1. `quantity` is required and must be a positive integer; reject booleans, decimals, zero and negative values.
2. The cart row must belong to the authenticated customer.
3. This operation replaces the existing quantity. It does not increment it.
4. Re-check current product status, variant status and stock.
5. If the product or variant is inactive/unavailable, reject the update; the customer can still remove the row.
6. If requested quantity exceeds current stock, reject the update without changing the stored quantity.
7. If the quantity is valid, save it and return the updated full cart representation.
8. Do not accept price, stock, availability, subtotal or user ID in the request.

**Success — `200 OK`:** complete `CartResponse`.

**Errors:** `400 VALIDATION_ERROR`, `401 AUTHENTICATION_REQUIRED`, `403 PERMISSION_DENIED` / `ACCOUNT_BLOCKED`, `404 NOT_FOUND`, `409 OUT_OF_STOCK` / `INSUFFICIENT_STOCK` / `PRODUCT_UNAVAILABLE`, `429 TOO_MANY_REQUESTS`, `500 INTERNAL_ERROR`.

### 5.4 Remove one cart row

**Method and path:** `DELETE /cart/items/{item_id}/`  
**Access:** Authenticated customer.  
**Purpose:** Remove one row from the current customer's cart, including a row whose product/variant has become unavailable.

**Rules:**

- Scope the row to the authenticated customer.
- Do not require the related product or variant to be active; removal must always be possible for an owned row.
- Delete only the cart row. Do not update stock or inventory movement history.

**Success — `204 No Content`.**  
Return `404 NOT_FOUND` when the row does not exist in the customer's cart.

### 5.5 Clear cart

**Method and path:** `DELETE /cart/`  
**Access:** Authenticated customer.  
**Purpose:** Remove every cart row belonging to the current customer.

**Rules:**

- Delete only the authenticated customer's cart rows.
- Do not modify product stock, inventory movements, wishlist entries or orders.
- This operation must also remove unavailable rows.

**Success — `204 No Content`.** An already-empty cart may also return `204`.

## 6. Wishlist endpoints

Wishlist entries are product-level saves. They use `product_id`, not `variant_id`, because a wishlist entry represents the general product rather than one purchasable configuration.

### 6.1 Retrieve wishlist

**Method and path:** `GET /wishlist/`  
**Access:** Authenticated customer.  
**Purpose:** Return the customer's saved products, including products that have become unavailable since they were saved.

**Success — `200 OK`**

```json
{
  "count": 2,
  "items": [
    {
      "id": 5,
      "product_id": 8,
      "product_name": "Sony Alpha 7 IV",
      "brand": "Sony",
      "image_url": "https://cdn.example.com/products/sony-a7iv.jpg",
      "is_available": true,
      "created_at": "2026-11-23T10:15:00Z"
    },
    {
      "id": 6,
      "product_id": 10,
      "product_name": "Canon RF 70-200mm",
      "brand": "Canon",
      "image_url": null,
      "is_available": false,
      "created_at": "2026-11-23T10:20:00Z"
    }
  ]
}
```

**Rules:**

1. Return only wishlist rows owned by the authenticated customer.
2. Retain a saved row if its product later becomes inactive or has no active variants; return `is_available = false` rather than silently hiding it.
3. `is_available` is true only when the product is active/not deleted and has at least one active variant.
4. Stock is not a product-level wishlist availability test. A product can remain available to wishlist while all its active variants are out of stock.
5. Do not modify cart rows, variant stock or prices when retrieving the wishlist.

### 6.2 Add product to wishlist

**Method and path:** `POST /wishlist/items/`  
**Access:** Authenticated customer.  
**Purpose:** Save a product to the current customer's wishlist.

**Request body**

```json
{
  "product_id": 8
}
```

**Rules:**

1. `product_id` is required and must be an integer.
2. The product must exist and be active/not deleted.
3. The product must have at least one active variant when a new wishlist row is created.
4. Active variants may have zero stock; a currently out-of-stock product can still be wishlisted.
5. The unique `(user_id, product_id)` constraint prevents duplicate rows.
6. Adding a product already in the wishlist is idempotent: return the existing item without creating another row.
7. If the product is already saved but has since become unavailable, repeating the add request must not create a duplicate or delete the existing row; return the existing item with `is_available = false`.
8. Do not accept `user_id`, price, stock, variant ID or availability from the client.
9. Wishlist and cart are independent. The same product can exist in both.

**Success:**

- `201 Created` when a new wishlist row is created, with `added: true`.
- `200 OK` when the product was already saved, with `added: false`.

Example response:

```json
{
  "added": true,
  "item": {
    "id": 5,
    "product_id": 8,
    "product_name": "Sony Alpha 7 IV",
    "brand": "Sony",
    "image_url": "https://cdn.example.com/products/sony-a7iv.jpg",
    "is_available": true,
    "created_at": "2026-11-23T10:15:00Z"
  }
}
```

If the product does not exist or is not publicly available for a new save, return `404 NOT_FOUND` or `409 PRODUCT_UNAVAILABLE` according to the product visibility policy. Use one consistent choice in the implementation; the recommended choice is `404 NOT_FOUND` to avoid exposing inactive catalogue records.

### 6.3 Remove product from wishlist

**Method and path:** `DELETE /wishlist/items/{product_id}/`  
**Access:** Authenticated customer.  
**Purpose:** Remove the product's wishlist row for the current customer.

**Rules:**

- Match both the authenticated customer and the requested product ID.
- Product active status is not required; a customer can remove an unavailable saved product.
- Do not modify cart rows, inventory or product records.

**Success — `204 No Content`.**  
Return `404 NOT_FOUND` when the product is not present in the customer's wishlist.

## 7. Checkout integration rules

This module does not create orders or quote shipping. It supplies cart state to the Checkout module.

Before returning a successful checkout quote and again before creating an order, the Checkout API must:

1. Load the authenticated customer's current cart from the database.
2. Re-check that every cart row references an active product and active variant.
3. Re-check current stock against each cart quantity.
4. Reject checkout if any row is `out_of_stock`, `insufficient_stock` or `unavailable`.
5. Return `409 Conflict` with code `CART_CONTAINS_UNAVAILABLE_ITEMS` and a list of affected cart rows.
6. Recalculate current prices and all totals on the backend.
7. Revalidate inventory within the order-creation transaction; the cart itself does not reserve stock.

**Checkout blocked response example — `409 Conflict`**

```json
{
  "code": "CART_CONTAINS_UNAVAILABLE_ITEMS",
  "message": "Remove unavailable items before proceeding to checkout.",
  "unavailable_items": [
    {
      "cart_item_id": 13,
      "product_name": "Canon RF 70-200mm",
      "availability": "out_of_stock"
    }
  ]
}
```

The frontend may disable the checkout button based on `checkout_eligible`, but the server-side validation is mandatory and authoritative.

## 8. Transaction, concurrency and inventory rules

To prevent concurrent requests from creating duplicate cart rows or exceeding stock:

1. Wrap cart mutations in `transaction.atomic()`.
2. Lock the relevant product variant row using `select_for_update()` before reading stock and checking the customer's existing cart row.
3. Use a consistent lock order across cart and inventory mutation code. The Products stock-adjustment implementation must use the same variant-row locking strategy so stock cannot change between the cart mutation's stock check and commit.
4. Lock an existing cart row when updating its quantity.
5. Retain the unique database constraint on `(user_id, variant_id)` as the final duplicate-row safeguard.
6. Handle a uniqueness conflict safely; do not create a second cart row or silently lose a requested increment.
7. Perform stock validation and the cart row insert/update in the same transaction.
8. Do not use cart rows to reserve or deduct stock. Order placement and inventory movement belong to the Orders module.
9. Use the unique `(user_id, product_id)` constraint for wishlist idempotency. Handle concurrent wishlist inserts by retrieving the existing row after a uniqueness conflict.

## 9. Security and ownership rules

- Derive `user_id` from the JWT-authenticated user, never from request data.
- Scope every read, update and delete query by the authenticated customer.
- Return `404 NOT_FOUND` for a cart or wishlist row that belongs to another customer; do not confirm its existence.
- Enforce customer permission and blocked-account rules on every endpoint, not only in the frontend.
- Do not expose internal storage keys or administrative product fields in cart/wishlist responses.
- Treat all price, stock, subtotal and availability fields sent by a client as untrusted; the request schemas do not accept them.
- Apply throttling to POST, PATCH and DELETE operations.

## 10. Edge-case behaviour

| Scenario | Expected behaviour |
|---|---|
| Customer adds a variant not already in cart | Create one cart row |
| Customer adds the same variant again | Increment the existing quantity |
| Incremented quantity exceeds current stock | Reject the operation; keep existing quantity unchanged |
| Customer updates quantity | Replace quantity, not increment |
| Product becomes inactive after being added | Retain row; mark `unavailable`; block checkout |
| Variant becomes inactive after being added | Retain row; mark `unavailable`; block checkout |
| Active variant stock becomes zero | Retain row; mark `out_of_stock`; block checkout |
| Stock falls below cart quantity | Retain row; mark `insufficient_stock`; block checkout |
| Stock increases enough to cover quantity again | Return row to `available` on the next cart read |
| Variant price changes | Return current price and recalculate available line total/subtotal |
| Customer removes unavailable row | Delete row; recalculate cart summary |
| Customer clears cart | Delete only that customer's cart rows |
| Customer logs out and logs back in | Cart remains associated with the account |
| Customer submits another user's cart row ID | Return `404 NOT_FOUND` |
| Product is already in wishlist | Return existing row; do not duplicate |
| Wishlisted product later becomes inactive | Retain wishlist row and return `is_available = false` |
| Product has active variants but all are out of stock | Allow wishlist save; `is_available = true` |
| Product exists in cart and wishlist | Allow both; mutations remain independent |
| Wishlist item is removed | Do not modify cart or stock |
| Cart is empty | `checkout_eligible = false`; return `EMPTY_CART` blocker |

## 11. Frontend behaviour

The React frontend should:

- Require customer authentication before cart and wishlist operations.
- Use `variant_id` to add to cart and `product_id` to add to wishlist.
- Refresh cart state after add, quantity update, row removal and clear-cart operations.
- Show the current price and totals returned by the backend; never calculate authoritative prices from UI state.
- Clearly label unavailable cart rows and display their blocker message.
- Keep unavailable rows visible until the customer removes them.
- Exclude unavailable rows from the displayed payable subtotal, matching the backend response.
- Disable or block the checkout action while `checkout_eligible` is false.
- Still rely on the Checkout API's server-side validation because stock and product status can change after the cart response.
- Show wishlist items that are no longer available with a suitable unavailable state rather than silently removing them.
- Keep cart and wishlist changes independent.

## 12. Implementation checklist

- [ ] Create cart serializers with strict positive-integer quantity validation.
- [ ] Implement customer-scoped cart querysets.
- [ ] Implement `GET /cart/` with dynamic status, stock, price and subtotal calculation.
- [ ] Implement transactional add/increment logic with variant row locking.
- [ ] Implement quantity replacement with ownership and stock validation.
- [ ] Implement removal of an owned cart row, including unavailable rows.
- [ ] Implement clear-cart behaviour scoped to the current customer.
- [ ] Implement customer-scoped wishlist retrieval.
- [ ] Implement idempotent wishlist addition and removal.
- [ ] Enforce database unique constraints and test concurrent requests.
- [ ] Add Checkout API tests proving unavailable rows block both quote and order creation.
- [ ] Reconcile the product status field mapping between the ERD and Products API v0.2.
- [ ] Run endpoint tests in Django/Postman before marking the contract implemented.

## 13. Contract decisions and deferred work

| Decision | Contract position |
|---|---|
| Cart uniqueness | One row per `(user_id, variant_id)` |
| Re-adding a cart variant | Increment existing quantity |
| Cart quantity update | Replace existing quantity |
| Unavailable cart rows | Retain, label, exclude from subtotal and block checkout until removed |
| Stock reservation | No reservation at cart stage |
| Cart prices | Always current backend variant prices; no cart price snapshot |
| Wishlist uniqueness | One row per `(user_id, product_id)` |
| Duplicate wishlist add | Idempotent; return existing row |
| Wishlist granularity | Product-level, not variant-level |
| Clear-cart endpoint | Included as `DELETE /cart/` |
| New database tables | None |
| Product/variant field mapping | Reconcile product `is_published` / `is_deleted` vs API `is_active`, and variant `variant_name` / `condition_notes` vs API `name` / `condition_description` before implementation |
| Shipping/discount/final total | Checkout module responsibility |
| Inventory deduction/restoration | Orders and inventory movement responsibility |

---

**Document note:** This is a planning contract. A documented endpoint is not considered implemented until its permissions, serializers, database behaviour, error responses, concurrency handling and integration with Checkout are tested.
