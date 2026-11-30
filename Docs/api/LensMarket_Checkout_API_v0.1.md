# LensMarket — Checkout API Module

**Module:** 5 — Checkout API  
**Module version:** 0.1.0  
**Status:** Planning contract — not yet implemented or tested  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`  
**OpenAPI file:** `LensMarket_Checkout_OpenAPI_v0.1.yaml`

> This module defines checkout quoting and order placement from the authenticated customer's cart. Order history, payment gateway operations, Razorpay verification and webhooks belong to the next module: Orders & Payments.

## 1. Scope

The Checkout API covers:

1. Calculate a current checkout quote for one of the customer's saved delivery addresses.
2. Revalidate that quote against current cart, product, variant, address, price and stock data.
3. Create an order and item/address snapshots from the customer's cart.
4. Create the initial payment record for the selected payment method.
5. Prevent duplicate order creation when the client retries a request.

### Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/checkout/quote/` | Calculate a current cart subtotal, shipping charge and total for an owned address |
| `POST` | `/orders/` | Place an order from the current cart using a valid checkout quote |

`POST /orders/` is included here because it is the final checkout submission. Listing orders, viewing order details, initiating Razorpay payment, payment verification and webhooks are documented in Module 6 — Orders & Payments.

## 2. Shared conventions and access

- Both endpoints require a valid JWT access token.
- Only authenticated, active, verified customer accounts may use checkout. Admin accounts must not place customer orders through these endpoints unless an explicitly authorized customer-flow policy is added later.
- Blocked or otherwise ineligible accounts receive `403 ACCOUNT_BLOCKED` or `403 PERMISSION_DENIED`.
- All request and response bodies use JSON (`Content-Type: application/json`).
- IDs are integer database IDs.
- Monetary amounts are decimal strings with exactly two fractional digits, e.g. `"185000.00"`.
- Currency is `INR` in this contract.
- The backend is authoritative for variant price, quantity, stock, shipping, discounts and all totals.
- The client must never submit a trusted price, line total, subtotal, discount, shipping charge, distance, stock value or final order total.
- Use trailing slashes consistently.
- Addresses are selected through the existing Address API. This module does not duplicate address CRUD.

## 3. Checkout flow

1. Customer opens checkout from the cart.
2. Frontend retrieves the customer's saved addresses through `GET /addresses/` and the current cart through `GET /cart/`.
3. Customer selects a saved address.
4. Frontend calls `POST /checkout/quote/` with `address_id`.
5. Backend validates the cart and address, calculates current prices and shipping, then returns a signed, short-lived `quote_token`.
6. Frontend displays the address, items, subtotal, shipping charge and total from the quote response.
7. Customer selects `cod` or `razorpay` and confirms the order.
8. Frontend calls `POST /orders/` with the `quote_token` and `payment_method`, plus an `Idempotency-Key` header.
9. Backend verifies the quote token, locks and reloads the relevant records, recalculates the quote and revalidates stock. It creates the order, order-item snapshots and initial payment record in one database transaction.
10. On successful order creation, the ordered cart rows are cleared. A failed order transaction must leave the cart unchanged.
11. For Razorpay, the frontend continues with the payment-creation endpoint documented in Module 6. A failed payment attempt must not create a second order.

## 4. Checkout quote

### 4.1 `POST /checkout/quote/`

**Access:** Authenticated customer.  
**Purpose:** Calculate the current payable amount for the customer's cart and a selected saved address. This operation does not create an order, reserve stock or modify the cart.

**Request body**

```json
{
  "address_id": 18
}
```

**Validation rules**

1. `address_id` is required and must be a positive integer.
2. The address must exist and belong to the authenticated customer. An address ID belonging to another customer must not disclose that address; return `404 NOT_FOUND`.
3. The cart must contain at least one row. Empty carts return `409 CART_EMPTY`.
4. Recalculate cart availability using current product and variant records; do not trust cached frontend state.
5. If any cart row is unavailable, return `409 CART_CONTAINS_UNAVAILABLE_ITEMS`. Keep the rows in the cart and return item-specific blockers. This follows the Cart & Wishlist API v0.1 rule: unavailable rows are retained, excluded from subtotal, and must be removed before checkout.
6. Every cart row must have a currently active variant and a publicly available parent product.
7. Requested quantity must not exceed current available stock.
8. Unit price is read from the current variant record. A client-supplied price is never accepted.
9. Shipping distance is calculated by the backend from the configured dispatch origin to the selected address using a trusted server-side geocoding/distance method. The client cannot submit or override `distance_km`.
10. The backend selects exactly one active `shipping_rates` band matching that distance. The proposed band rule is `min_distance_km <= distance_km < max_distance_km`; a null maximum means no upper bound.
11. If no shipping band matches, return `409 SHIPPING_UNAVAILABLE`. If the address cannot be resolved sufficiently to calculate shipping, return `422 ADDRESS_NOT_SERVICEABLE`.
12. `discount_amount` is `"0.00"` in this MVP because coupon campaigns are out of scope and the current schema has no coupon model.
13. No separate tax amount is calculated by this contract. Whether catalogue prices include GST/tax must be confirmed before production billing; do not invent a tax rate in the API.
14. The quote is informational and does not reserve stock. Price and stock can change after it is returned.

**Success — `200 OK`**

```json
{
  "quote_token": "signed-short-lived-token",
  "expires_at": "2026-11-23T10:05:00Z",
  "currency": "INR",
  "address": {
    "id": 18,
    "recipient_name": "Arjun Sharma",
    "phone": "9876543210",
    "address_line1": "12 Lake View Road",
    "address_line2": null,
    "landmark": "Near Central Junction",
    "city": "Kochi",
    "state": "Kerala",
    "pincode": "682001"
  },
  "items": [
    {
      "cart_item_id": 12,
      "variant_id": 42,
      "product_name": "Sony Alpha 7 IV",
      "variant_name": "Body Only",
      "sku": "SONY-A7IV-BODY-001",
      "condition": "new",
      "condition_grade": null,
      "unit_price": "185000.00",
      "quantity": 2,
      "line_total": "370000.00"
    }
  ],
  "item_count": 2,
  "subtotal": "370000.00",
  "shipping": {
    "distance_km": "12.40",
    "charge": "250.00"
  },
  "discount_amount": "0.00",
  "total_amount": "370250.00",
  "quoted_at": "2026-11-23T10:00:00Z"
}
```

**Response field rules**

- `quote_token`: signed server-generated token bound to the authenticated customer, selected address, cart rows/quantities, current prices, shipping calculation and quote creation time. It is not a database ID and is not editable by the client.
- `expires_at`: quote expiry. Proposed default lifetime is five minutes; make this configurable.
- `item_count`: sum of cart quantities, not number of cart rows.
- `subtotal`: sum of all available line totals.
- `shipping.distance_km`: backend-derived distance, returned as a decimal string for transparency. It is never accepted from the client.
- `shipping.charge`: selected active rate-band charge.
- `discount_amount`: `"0.00"` for the current MVP.
- `total_amount`: `subtotal + shipping.charge - discount_amount`.
- `quoted_at`: ISO 8601 UTC timestamp.

No `quote` table is required for this proposal. The backend can generate and validate a signed token using Django's signing utilities. The token must include enough signed data to detect a changed customer, address, cart row, quantity, price or shipping result. It must not contain secrets or unnecessary personal address data in readable form.

## 5. Place order

### 5.1 `POST /orders/`

**Access:** Authenticated customer.  
**Purpose:** Convert the customer's current cart and a valid checkout quote into an order. The endpoint accepts no client-calculated amounts or cart-line data.

**Required header**

```http
Authorization: Bearer <access_token>
Content-Type: application/json
Idempotency-Key: 8f93ec8e-13d2-4c83-9f6c-a700bb42d1f7
```

The client generates one UUID idempotency key per intentional order submission. A network retry of the same submission must reuse that key. A new intentional order uses a new key.

**Request body — COD**

```json
{
  "quote_token": "signed-short-lived-token",
  "payment_method": "cod"
}
```

**Request body — Razorpay**

```json
{
  "quote_token": "signed-short-lived-token",
  "payment_method": "razorpay"
}
```

Allowed `payment_method` values: `cod`, `razorpay`.

**Backend processing — one database transaction**

1. Authenticate the customer and reject blocked/ineligible accounts.
2. Validate the `Idempotency-Key`. If the same key already completed for this customer and the same request, return the original order response instead of creating another order. If the key is reused with a different request, return `409 IDEMPOTENCY_KEY_REUSED`.
3. Verify the quote token signature, expiry and customer binding. An expired or altered token returns `409 QUOTE_EXPIRED` or `409 INVALID_QUOTE`.
4. Lock the customer's cart rows and relevant product variant rows in a consistent ID order. Use `transaction.atomic()` and `select_for_update()` as appropriate for MySQL/InnoDB.
5. Reload each cart row, product, variant, active status, current price and stock from the database.
6. Recalculate address ownership, shipping distance, matching active rate and all totals. Do not trust the values inside the token without comparing them to current server data.
7. If the cart, address, price or shipping result changed after quote creation, reject with `409 QUOTE_STALE` and require the frontend to request and display a fresh quote.
8. If stock is now insufficient, return `409 STOCK_CHANGED` with affected item IDs and current available quantities. Do not create a partial order.
9. Reject the entire operation if any unavailable cart row exists. The customer must remove unavailable rows through the Cart API first.
10. Create the `orders` record using server-generated `order_number`, current totals, selected rate/distance, and a snapshot of every shipping-address field.
11. Create one `order_items` row per cart row, snapshotting product name, variant name, condition, SKU, unit price, quantity and line total.
12. Create the initial `payments` row for the selected method with `status = pending` and `amount = total_amount`. Razorpay provider-order creation is a separate operation in Module 6.
13. Apply the agreed inventory reservation/deduction policy (see Section 8). This policy must be finalized before implementation; do not decrement stock at quote time.
14. Clear only the cart rows included in the successfully created order. Do this inside the same transaction so rollback restores the cart if any step fails.
15. Commit the order, snapshots, payment record, applicable inventory movement and cart clearing atomically.

**Success — `201 Created`**

```json
{
  "id": 501,
  "order_number": "LM-2026-000501",
  "status": "pending_payment",
  "payment_status": "pending",
  "payment_method": "razorpay",
  "currency": "INR",
  "subtotal": "370000.00",
  "shipping_charge": "250.00",
  "discount_amount": "0.00",
  "total_amount": "370250.00",
  "shipping_address": {
    "recipient_name": "Arjun Sharma",
    "phone": "9876543210",
    "address_line1": "12 Lake View Road",
    "address_line2": null,
    "landmark": "Near Central Junction",
    "city": "Kochi",
    "state": "Kerala",
    "pincode": "682001"
  },
  "items": [
    {
      "id": 901,
      "variant_id": 42,
      "product_name": "Sony Alpha 7 IV",
      "variant_name": "Body Only",
      "condition": "new",
      "sku": "SONY-A7IV-BODY-001",
      "unit_price": "185000.00",
      "quantity": 2,
      "line_total": "370000.00"
    }
  ],
  "payment": {
    "id": 902,
    "method": "razorpay",
    "status": "pending",
    "amount": "370250.00"
  },
  "next_action": "initiate_razorpay_payment",
  "created_at": "2026-11-23T10:01:00Z"
}
```

The example shows a Razorpay order in `pending_payment`. For COD, `next_action` is `view_order`; the final COD order status remains subject to the decision in Section 8.

### 5.2 Idempotency behaviour

- An idempotency key is scoped to the authenticated customer.
- The same key and same request returns the original order and must not create duplicate order items, payment rows, inventory movements or side effects.
- The same key with a different quote token or payment method returns `409 IDEMPOTENCY_KEY_REUSED`.
- The backend must persist idempotency state. The current ERD does not include an idempotency field/table; add a unique per-customer order idempotency key (or a dedicated idempotency table) before implementation.
- The key must be retained long enough to cover normal client retries and network ambiguity. Retention duration is an implementation configuration, not a client decision.

## 6. Error responses

All errors use the project's standard error envelope:

```json
{
  "code": "STOCK_CHANGED",
  "message": "One or more items no longer have sufficient stock.",
  "field_errors": {},
  "details": {
    "items": [
      {
        "cart_item_id": 12,
        "variant_id": 42,
        "requested_quantity": 2,
        "available_stock": 1
      }
    ]
  }
}
```

| HTTP status | Code | When to use |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Missing/invalid `address_id`, invalid payment method or malformed request |
| `401` | `AUTHENTICATION_REQUIRED` | Missing, invalid or expired access token |
| `403` | `ACCOUNT_BLOCKED` / `PERMISSION_DENIED` | Blocked or ineligible account / wrong role |
| `404` | `NOT_FOUND` | Address does not exist or does not belong to the customer |
| `409` | `CART_EMPTY` | No cart rows exist |
| `409` | `CART_CONTAINS_UNAVAILABLE_ITEMS` | At least one unavailable cart row remains |
| `409` | `STOCK_CHANGED` | Current stock is lower than requested quantity |
| `409` | `QUOTE_STALE` | Price, cart, address or shipping calculation changed after quote |
| `409` | `QUOTE_EXPIRED` | Signed quote token exceeded its validity period |
| `409` | `INVALID_QUOTE` | Token signature is invalid or token is bound to another customer |
| `409` | `IDEMPOTENCY_KEY_REUSED` | Same key is used for a different order request |
| `409` | `SHIPPING_UNAVAILABLE` | No active rate band matches the server-calculated distance |
| `422` | `ADDRESS_NOT_SERVICEABLE` | Server cannot resolve/serve the delivery address |
| `429` | `TOO_MANY_REQUESTS` | Checkout throttling limit reached |
| `500` | `INTERNAL_ERROR` | Unexpected server error |

For all errors before transaction commit, do not leave a partially created order, payment, inventory movement or cart mutation.

## 7. Security, integrity and implementation rules

1. Derive `user_id` exclusively from the authenticated JWT user. Never accept a user ID in a request body.
2. Scope address and cart queries to the authenticated customer.
3. Do not accept cart items, variant prices, quantities, stock, totals or shipping distance in the order-creation request. The quote token is a signed reference, not permission to skip current database validation.
4. Use decimal arithmetic (`Decimal` / `DecimalField`) for all monetary calculations. Do not use binary floating-point arithmetic for prices or totals.
5. Use one transaction for order, item snapshots, initial payment row, relevant inventory movement and cart clearing.
6. Lock relevant variant rows while revalidating stock and applying any inventory mutation. Acquire locks in stable ID order to reduce deadlocks.
7. Add database constraints for positive order-item quantity, non-negative stock and unique order number. Ensure payment/provider identifiers remain unique as declared in the ERD.
8. Keep order address and item data as immutable purchase-time snapshots. Later edits to addresses, products, variants or prices must not rewrite existing orders.
9. Cart and quote operations do not reserve inventory. Order creation must revalidate stock under database locks.
10. Do not log JWTs, quote tokens, payment credentials or unnecessary personal address data.
11. Apply request throttling to quote and order-creation endpoints.
12. Do not mark a Razorpay payment successful from browser data. Server-side verification and webhook handling belong to Module 6.

## 8. Decisions and schema reconciliation required before implementation

The following are not silently assumed as settled. The recommended positions are proposals for approval.

| Decision / mismatch | Recommended position | Why it matters |
|---|---|---|
| Shipping origin and distance service | Configure one dispatch origin and a trusted server-side geocoding/distance provider; never accept distance from the browser | The ERD contains distance-based `shipping_rates`, but no geocoding/origin configuration |
| Shipping rate bands | Use non-overlapping ranges: minimum inclusive, maximum exclusive, null maximum unbounded; fail if no unique band matches | Prevents gaps and ambiguous rate selection |
| COD order status | Recommended: create as `confirmed` with payment status `pending` after COD validation | The current ERD defaults orders to `pending_payment`, and the API Guide explicitly leaves COD confirmation unresolved |
| Razorpay stock reservation | Choose one policy before implementation. Recommended: reserve stock at order creation for a short configurable payment window, permit retries against the same order, and release reservation once the order expires/cancels | Deducting only after payment can oversell; reserving stock requires a defined timeout/release mechanism and inventory-movement semantics |
| Inventory schema | Confirm whether `inventory_movements` is the single source of stock history and add/confirm reasons for reservation, release and payment timeout if reservation is selected | The current `inventory_reason` enum has `order_confirmation`, `cancellation`, `return_restock`, `manual_adjustment`, but no explicit reservation/expiry reasons |
| Idempotency persistence | Add `orders.idempotency_key` with a unique constraint scoped to `user_id`, or add a dedicated idempotency table | Current ERD has no durable key storage, but order creation must be safe against network retries |
| Quote lifetime | Proposed default: five minutes, configurable | A quote must be short-lived but usable while the customer reviews it |
| Tax / GST | Do not invent a tax amount or rate; confirm whether stored variant prices are tax-inclusive and whether an explicit tax breakdown is required | Current Order schema has no tax amount or tax snapshot fields |
| Discounts | Set `discount_amount = 0.00` in MVP; do not expose coupon input yet | Coupon campaigns are explicitly out of initial MVP scope and no coupon table exists |
| Customer order notes | Exclude notes from request for now | The current `orders` table has no customer-notes column |
| Condition/status naming | Reconcile ERD enums and columns with Products API v0.2 before migrations | ERD says `new/used` and `like_new/excellent/good/fair`; Products API v0.2 says `new/pre_owned` and includes `poor`; field names also differ |

### Existing ERD mapping

Checkout uses existing tables:

- `addresses`: address selection and ownership validation.
- `cart_items`: source rows for order creation.
- `product_variants` and `products`: live price, stock and visibility validation.
- `shipping_rates`: distance-based shipping calculation.
- `orders`: order totals, status and immutable shipping-address snapshot.
- `order_items`: immutable product/variant/condition/SKU/price snapshots.
- `payments`: initial payment attempt; later Razorpay retries create separate payment rows in Module 6.
- `inventory_movements`: auditable stock changes once the reservation/deduction policy is approved.

No `checkout_quotes` table is proposed because quotes are represented by signed short-lived tokens. The idempotency persistence requirement does require an ERD addition or a dedicated table.

## 9. Checkout test checklist

| Test | Expected result |
|---|---|
| Valid owned address and available cart | `200` quote with current amounts and quote token |
| Address belongs to another customer | `404 NOT_FOUND` |
| Empty cart | `409 CART_EMPTY` |
| Cart contains retained unavailable item | `409 CART_CONTAINS_UNAVAILABLE_ITEMS`; cart remains unchanged |
| Cart quantity exceeds stock | `409 STOCK_CHANGED`; no order is created |
| Product or variant is deactivated after quote | Order creation is rejected; fresh cart/quote required |
| Variant price changes after quote | `409 QUOTE_STALE`; customer must review a new quote |
| Address is edited after quote | `409 QUOTE_STALE`; customer must request a new quote |
| Shipping rate changes after quote | `409 QUOTE_STALE` |
| Quote expires | `409 QUOTE_EXPIRED` |
| Quote token is altered or belongs to another user | `409 INVALID_QUOTE` |
| Two order requests use the same idempotency key and payload | Same order is returned once; no duplicate side effects |
| Same idempotency key is reused with another payment method | `409 IDEMPOTENCY_KEY_REUSED` |
| Order transaction fails | No partial order/payment/inventory records; cart remains intact |
| Order is successfully created | Order and snapshots exist; ordered cart rows are removed |
| Razorpay payment fails | Order remains available for payment retry; no duplicate order (Module 6) |

## 10. Module boundary

**Covered in this module:** quote calculation, quote validation, order creation from cart, order/address/item snapshots and initial payment record creation.

**Deferred to Module 6 — Orders & Payments:**

- `GET /orders/`
- `GET /orders/{order_id}/`
- `GET /orders/{order_id}/payments/`
- Razorpay provider-order creation
- Razorpay payment signature verification
- Razorpay webhook verification and reconciliation
- Payment retry state transitions
- Customer cancellation and admin order status transitions

The API contract is a planning specification. Successful YAML parsing or schema validation does not mean the endpoints have been implemented or tested in Django/Postman.
