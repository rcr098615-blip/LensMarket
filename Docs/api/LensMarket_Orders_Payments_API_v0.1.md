# LensMarket — Orders & Payments API Module

**Module:** 6 — Orders & Payments API  
**Module version:** 0.1.0  
**Status:** Planning contract — not yet implemented or tested  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`  
**OpenAPI file:** `LensMarket_Orders_Payments_OpenAPI_v0.1.yaml`

> This module starts after Checkout successfully creates an order and its initial payment record. It defines customer order reading, cancellation requests, Razorpay payment attempts, payment verification and Razorpay webhooks. It does not create orders from the cart; that belongs to Module 5 — Checkout.

## 1. Scope and endpoint list

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/orders/` | List the authenticated customer's orders |
| `GET` | `/orders/{order_id}/` | Retrieve one owned order, snapshots and status history |
| `POST` | `/orders/{order_id}/cancel-request/` | Request cancellation of an eligible order |
| `GET` | `/orders/{order_id}/payments/` | List payment attempts for an owned order |
| `POST` | `/orders/{order_id}/payments/razorpay/create/` | Create or retry a Razorpay payment attempt for an existing order |
| `POST` | `/orders/{order_id}/payments/razorpay/verify/` | Verify the Razorpay Checkout callback server-side |
| `POST` | `/payments/razorpay/webhook/` | Receive and process signed Razorpay webhook events |

Admin order listing, order status management, fulfilment and return/refund processing are separate admin/returns modules. Customers cannot directly patch order status or payment status.

## 2. Shared conventions and access

- Customer endpoints require a valid JWT access token.
- The authenticated user must be an active, verified, unblocked customer account permitted to use commerce functions.
- Admins use the separate Admin API; an admin token must not be treated as a customer token on these routes.
- The Razorpay webhook is provider-to-server traffic. It does **not** use customer JWT authentication; it uses the Razorpay webhook signature.
- JSON is used for customer API request and response bodies.
- IDs are integer database IDs. Provider IDs are opaque strings.
- Currency is `INR` for this MVP.
- Decimal monetary values use strings with exactly two fractional digits, for example `"185250.00"`.
- The backend owns order status, payment status, amount, payment method, provider IDs and timestamps. The client cannot set these fields.
- Use trailing slashes consistently.
- Every application error uses:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please check the submitted information.",
  "field_errors": {
    "reason": ["Please provide a cancellation reason."]
  }
}
```

`field_errors` is omitted when there are no field-specific errors.

## 3. Order and payment lifecycle

### 3.1 Order creation boundary

`POST /orders/` is implemented in Module 5 — Checkout. It creates:

- one `orders` row;
- one `order_items` snapshot per cart line;
- one initial `payments` row for the selected payment method;
- any inventory reservation/deduction records only after the inventory policy is approved;
- and clears the ordered cart rows only after the order transaction commits successfully.

This module reads and progresses those records. A Razorpay retry creates another payment-attempt row under the **same order**; it must not create a second customer order.

### 3.2 Order statuses

The current ERD declares these order statuses:

`pending_payment`, `confirmed`, `shipped`, `out_for_delivery`, `delivered`, `cancellation_requested`, `cancelled`, `return_requested`, `returned`.

This module uses the existing values and does not introduce a new `payment_failed` order status. A failed Razorpay attempt is represented by a failed `payments` row. The order remains eligible for retry while the order itself is still payable and not cancelled/expired.

| Event | Order status effect | Payment status effect |
|---|---|---|
| Razorpay order placed by Checkout | `pending_payment` | Initial attempt `pending` |
| Razorpay payment authorized but not captured | No confirmation yet | Attempt remains `pending` |
| Razorpay payment captured and verified | Move `pending_payment` to `confirmed` if no cancellation/terminal transition has occurred | Captured attempt and order become `completed` |
| Razorpay payment attempt fails | Keep order retryable while policy allows | That attempt becomes `failed`; do not overwrite an earlier completed attempt |
| COD order created | Determined by the still-open COD confirmation policy | Initial COD payment remains `pending` until collection is recorded |
| Customer submits eligible cancellation request | `cancellation_requested` | No automatic payment/refund change |
| Cancellation approved and completed | `cancelled` | Refund/payment handling follows the original payment method and the approved cancellation rules |
| Admin fulfilment update | Admin workflow controls shipment/delivery states | Does not independently mark payment completed |

`confirmed` means the order has passed the applicable confirmation/payment gate. The exact COD gate is not yet approved. Status changes must be recorded in `order_status_history` in the same transaction as the order update.

### 3.3 Payment statuses

The ERD payment status values are `pending`, `completed`, `failed`, `partially_refunded`, and `refunded`.

- Each row in `payments` represents one payment attempt or COD collection record.
- A failed Razorpay retry remains in the database as a failed attempt. Do not overwrite it when creating a later attempt.
- An order's aggregate `payment_status` becomes `completed` when a payment for the full order amount has been confirmed as captured/collected.
- A failed attempt must not downgrade an already completed order payment.
- Keep the order's aggregate payment status `pending` while the customer is still allowed to retry. Set a terminal failed state only if the agreed expiry/retry policy makes further payment impossible.
- COD remains pending until the cash collection is confirmed through the approved fulfilment/admin process.

## 4. Customer order endpoints

### 4.1 List orders — `GET /orders/`

**Access:** Authenticated customer.  
**Purpose:** Return only the current customer's orders, newest first.

**Query parameters**

| Parameter | Type | Rules |
|---|---|---|
| `status` | enum | Optional exact order-status filter |
| `payment_status` | enum | Optional exact aggregate payment-status filter |
| `page` | integer | Default `1`, minimum `1` |
| `page_size` | integer | Default `12`, maximum `48` |

**Success — `200 OK`**

```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 104,
      "order_number": "LM-2026-00104",
      "status": "confirmed",
      "payment_status": "completed",
      "payment_method": "razorpay",
      "currency": "INR",
      "subtotal": "185000.00",
      "shipping_charge": "250.00",
      "discount_amount": "0.00",
      "total_amount": "185250.00",
      "item_count": 1,
      "created_at": "2026-11-23T10:20:00Z"
    },
    {
      "id": 103,
      "order_number": "LM-2026-00103",
      "status": "pending_payment",
      "payment_status": "pending",
      "payment_method": "cod",
      "currency": "INR",
      "subtotal": "42000.00",
      "shipping_charge": "150.00",
      "discount_amount": "0.00",
      "total_amount": "42150.00",
      "item_count": 1,
      "created_at": "2026-11-22T14:10:00Z"
    }
  ]
}
```

Rules:

1. Scope the queryset by authenticated `user_id`; never accept `user_id` as a query parameter.
2. Do not reveal another customer's order through filters, pagination or guessed IDs.
3. `item_count` is the sum of order-item quantities, not the number of order-item rows.
4. `payment_method` is the order's selected method, derived from its payment record(s); it is not client-editable.
5. Monetary values come from the persisted order totals, not current product prices.
6. Default ordering is `created_at` descending, then ID descending for stable pagination.

### 4.2 Order detail — `GET /orders/{order_id}/`

**Access:** Authenticated customer who owns the order.  
**Purpose:** Retrieve persisted purchase details, shipping-address snapshot, item snapshots and status history.

**Success — `200 OK`**

```json
{
  "id": 104,
  "order_number": "LM-2026-00104",
  "status": "confirmed",
  "payment_status": "completed",
  "payment_method": "razorpay",
  "currency": "INR",
  "subtotal": "185000.00",
  "shipping_charge": "250.00",
  "discount_amount": "0.00",
  "total_amount": "185250.00",
  "distance_km": "12.40",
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
      "id": 501,
      "variant_id": 42,
      "product_name": "Sony Alpha 7 IV",
      "variant_name": "Body Only",
      "condition": "new",
      "sku": "SONY-A7IV-BODY-001",
      "unit_price": "185000.00",
      "quantity": 1,
      "line_total": "185000.00"
    }
  ],
  "status_history": [
    {
      "id": 901,
      "old_status": "pending_payment",
      "new_status": "confirmed",
      "note": "Payment captured and verified.",
      "created_at": "2026-11-23T10:21:00Z"
    }
  ],
  "created_at": "2026-11-23T10:20:00Z",
  "updated_at": "2026-11-23T10:21:00Z"
}
```

Rules:

- Query by both `id` and authenticated `user_id`; return `404 NOT_FOUND` for missing or non-owned orders.
- Read item fields from `order_items` snapshots. Never rebuild historical order lines from live product/variant records.
- Read delivery data from the `orders` address snapshot. Never join to the customer's current editable address for historical display.
- Return status history oldest first; exclude internal-only administrative data and secrets.
- Payment attempt details are retrieved from the dedicated payments endpoint.

### 4.3 Request cancellation — `POST /orders/{order_id}/cancel-request/`

**Access:** Authenticated customer who owns the order.  
**Purpose:** Submit a cancellation request; it does not directly cancel an order, initiate a refund or restore stock.

**Request body**

```json
{
  "reason": "I no longer need this item."
}
```

Validation and behaviour:

1. `reason` is required, trimmed, non-empty and limited to 500 characters.
2. The order must belong to the authenticated customer.
3. Only orders in a cancellation-eligible state may be requested. Proposed MVP eligibility is before shipment (`pending_payment` or `confirmed`); the final allowed states and COD/payment-specific behaviour require approval.
4. The backend changes the order status to `cancellation_requested` and creates an `order_status_history` row in one transaction.
5. Store the customer's request reason in the status-history note. Set `orders.cancellation_reason` only when cancellation is approved/completed, so a declined request does not appear as a completed cancellation reason.
6. A repeated request while the order is already `cancellation_requested` returns the existing state without creating duplicate history rows.
7. Do not automatically mark the order `cancelled`, mark a payment refunded, issue a Razorpay refund or change inventory on request submission.
8. Requests after shipment/delivery or for already cancelled/returned orders return `409 CANCELLATION_NOT_ALLOWED`.

**Success — `202 Accepted`**

```json
{
  "order_id": 104,
  "order_number": "LM-2026-00104",
  "status": "cancellation_requested",
  "message": "Your cancellation request has been submitted.",
  "requested_at": "2026-11-23T11:00:00Z"
}
```

The administrator's decision and final status transition belong to the Admin Orders workflow. Refund handling belongs to the Returns & Refunds/payment operations contract.

## 5. Payment endpoints

### 5.1 List payment attempts — `GET /orders/{order_id}/payments/`

**Access:** Authenticated customer who owns the order.  
**Purpose:** Show each COD or Razorpay attempt associated with the order.

**Success — `200 OK`**

```json
{
  "order_id": 104,
  "order_number": "LM-2026-00104",
  "payment_status": "completed",
  "currency": "INR",
  "attempts": [
    {
      "id": 702,
      "method": "razorpay",
      "status": "failed",
      "amount": "185250.00",
      "provider_order_id": "order_RP_old123",
      "provider_payment_id": null,
      "failure_reason": "Payment was not completed. Please try again.",
      "created_at": "2026-11-23T10:22:00Z",
      "paid_at": null
    },
    {
      "id": 703,
      "method": "razorpay",
      "status": "completed",
      "amount": "185250.00",
      "provider_order_id": "order_RP_new456",
      "provider_payment_id": "pay_RP_abc123",
      "failure_reason": null,
      "created_at": "2026-11-23T10:25:00Z",
      "paid_at": "2026-11-23T10:26:10Z"
    }
  ]
}
```

Rules:

- Include only payment rows for the requested owned order.
- Return attempts oldest first for audit clarity.
- `failure_reason` must be a safe customer-facing message; do not leak provider credentials, raw provider payloads or internal stack traces.
- Provider IDs may be exposed as references but are never accepted as proof of ownership or successful payment.
- Never return signatures, API secrets, webhook secrets or full card/bank/wallet data.

### 5.2 Create or retry Razorpay payment — `POST /orders/{order_id}/payments/razorpay/create/`

**Access:** Authenticated customer who owns the order.  
**Purpose:** Create a Razorpay provider order for an existing LensMarket order. The amount is always loaded from the stored LensMarket order total.

**Headers**

```http
Authorization: Bearer <access_token>
Idempotency-Key: <UUID>
Content-Type: application/json
```

No request body is required.

Validation and behaviour:

1. Verify the order belongs to the authenticated customer, uses `razorpay`, is not cancelled, and remains payable under the configured order/payment policy.
2. Reject if the order already has a completed payment. Do not create a second charge for a paid order.
3. If the latest attempt is pending and already has a provider order ID, an idempotent repeat returns that same attempt. Do not create concurrent live attempts for one order.
4. If Checkout created an initial pending payment row with no provider order ID, attach the first Razorpay order to that attempt.
5. If the previous attempt is `failed` and retry is still permitted, create a **new** `payments` row. Never overwrite the failed attempt.
6. Reuse the same `Idempotency-Key` after a client/network retry. A new intentional retry after a failed attempt uses a new key.
7. Persist the provider order ID and the relationship to the LensMarket payment row before returning success. If the gateway outcome is uncertain due to timeout, reconcile before making another provider order; do not blindly create duplicate provider orders.
8. Convert the stored INR order total to integer paise using decimal arithmetic: `amount_paise = total_amount * 100`. Never accept amount or currency from the browser.
9. Use the LensMarket `order_number` as the provider receipt only if it satisfies the provider's receipt constraints and uniqueness requirement.
10. Return the Razorpay Key ID (public identifier) for Checkout initialization; never return the Key Secret.

**Success — `201 Created`**

```json
{
  "payment_attempt_id": 703,
  "order_id": 104,
  "order_number": "LM-2026-00104",
  "method": "razorpay",
  "status": "pending",
  "provider": "razorpay",
  "provider_order_id": "order_RP_new456",
  "key_id": "rzp_test_publicKeyId",
  "amount": 18525000,
  "currency": "INR"
}
```

`amount` is an integer in paise for Razorpay Checkout. The persisted LensMarket amount remains a decimal string in rupees.

### 5.3 Verify Razorpay payment — `POST /orders/{order_id}/payments/razorpay/verify/`

**Access:** Authenticated customer who owns the order.  
**Purpose:** Verify the successful Razorpay Checkout callback and reconcile the payment against the existing payment attempt.

**Request body**

```json
{
  "razorpay_order_id": "order_RP_new456",
  "razorpay_payment_id": "pay_RP_abc123",
  "razorpay_signature": "checkout-signature-from-provider"
}
```

Validation and behaviour:

1. The customer must own the LensMarket order.
2. Find the matching LensMarket payment attempt by the **server-stored** `provider_order_id` and order ID. Do not trust the browser's provider order ID as the source of truth.
3. Generate the Checkout signature using HMAC-SHA256 with the Razorpay Key Secret and the server-stored provider order ID concatenated with `|` and `razorpay_payment_id`. Compare signatures using a constant-time comparison.
4. If the signature is invalid, return `400 PAYMENT_SIGNATURE_INVALID` and do not change order/payment state.
5. Verify the provider payment belongs to the expected provider order and matches the stored LensMarket amount and `INR` currency. Confirm the payment is actually captured before marking it completed. An `authorized` but uncaptured payment remains pending.
6. Attach `provider_payment_id` to the correct payment attempt; rely on the database unique constraint to prevent one provider payment being attached to multiple attempts/orders.
7. Mark the payment attempt `completed` and `signature_verified = true` only after the authoritative capture check succeeds. Set `paid_at` from a trusted provider/server timestamp as appropriate.
8. In the same transaction, update the order aggregate `payment_status = completed`; transition `pending_payment` to `confirmed` only if no cancellation or terminal status already exists; append `order_status_history`.
9. If the same already-completed payment is verified again, return the existing successful state without duplicate history or inventory side effects.
10. If a different payment is already completed for the order, do not accept a second full payment silently; return a conflict and initiate the documented reconciliation/refund process.
11. The browser callback is not itself proof of capture. The webhook and/or server-side provider status lookup must reconcile the definitive provider status.

**Success — `200 OK`**

```json
{
  "order_id": 104,
  "order_number": "LM-2026-00104",
  "payment_attempt_id": 703,
  "payment_status": "completed",
  "order_status": "confirmed",
  "provider_payment_id": "pay_RP_abc123",
  "message": "Payment verified successfully."
}
```

If the provider reports an authorization that has not been captured, return `202 Accepted` with `payment_status: "pending"`; do not confirm the order as paid.

## 6. Razorpay webhook

### 6.1 Receive provider event — `POST /payments/razorpay/webhook/`

**Access:** Publicly reachable provider endpoint protected by signature verification. Do not require JWT authentication.

**Required headers**

```http
Content-Type: application/json
X-Razorpay-Signature: <HMAC-SHA256 signature>
x-razorpay-event-id: <unique provider event ID>
```

The webhook receiver must:

1. Read the original raw request bytes before JSON parsing or request-body normalization.
2. Compute HMAC-SHA256 using the configured Razorpay webhook secret and the raw bytes; compare it with `X-Razorpay-Signature` using constant-time comparison.
3. Reject invalid signatures before parsing the body or performing any business action.
4. Require `x-razorpay-event-id` and persist it with a unique database constraint. A repeated event ID is a duplicate delivery, not a new payment.
5. Durably record the verified event (or a minimal normalized, verified representation) before acknowledging it. Process slowly/externally through a worker if necessary.
6. Match provider order/payment identifiers to existing LensMarket payment attempts. An unknown provider ID must be logged for reconciliation and must not create an order or payment row automatically.
7. Process event types idempotently and tolerate out-of-order delivery. Do not downgrade a completed payment to failed because an older or later-delivered failure event arrives.
8. Return `2xx` only after the event is safely persisted or recognized as an already-persisted duplicate. Return a retryable non-2xx response if durable intake fails.

**Relevant initial payment events**

| Razorpay event | LensMarket handling |
|---|---|
| `payment.authorized` | Record/reconcile authorization; do not mark completed unless capture is confirmed |
| `payment.captured` | Mark the matching attempt completed, aggregate order payment completed and apply the permitted order transition once |
| `payment.failed` | Mark the matching attempt failed only if it has not already been completed; retain the order for retry when policy allows |
| `order.paid` | Reconcile the associated captured payment/order; make the operation idempotent with `payment.captured` |

Subscribe only to the event types that the implemented flow needs. Do not use webhook event arrival order as a state machine. Provider event payloads are snapshots and may describe the state at event time rather than the latest state.

**Success — `200 OK`**

```json
{
  "received": true,
  "duplicate": false
}
```

A duplicate already accepted event also returns `200 OK`:

```json
{
  "received": true,
  "duplicate": true
}
```

The webhook response must not reveal internal order/customer data.

## 7. HTTP status and error codes

| HTTP | Code | Meaning |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Invalid query/body field or malformed request |
| `400` | `PAYMENT_SIGNATURE_INVALID` | Checkout callback signature does not match |
| `400` | `WEBHOOK_SIGNATURE_INVALID` | Provider webhook signature does not match |
| `401` | `AUTHENTICATION_REQUIRED` | Missing/invalid JWT on a customer endpoint |
| `403` | `ACCOUNT_BLOCKED` / `PERMISSION_DENIED` | Customer account is blocked or role is not permitted |
| `404` | `NOT_FOUND` | Order does not exist or does not belong to this customer |
| `409` | `CANCELLATION_NOT_ALLOWED` | Order is not in a cancellation-eligible state |
| `409` | `ORDER_NOT_PAYABLE` | Order is completed, cancelled, expired or otherwise not payable |
| `409` | `PAYMENT_ATTEMPT_IN_PROGRESS` | An active provider payment attempt already exists |
| `409` | `PAYMENT_ALREADY_COMPLETED` | A full payment has already been captured |
| `409` | `PAYMENT_ORDER_MISMATCH` | Provider IDs do not map to this LensMarket order/attempt |
| `409` | `IDEMPOTENCY_KEY_REUSED` | Same idempotency key is used for a different request |
| `429` | `TOO_MANY_REQUESTS` | API throttling limit reached |
| `500` | `INTERNAL_ERROR` | Unexpected internal error |
| `503` | `WEBHOOK_INTAKE_UNAVAILABLE` | Verified webhook could not be durably stored; provider should retry |

For non-owned order IDs, return `404` rather than exposing that another customer's order exists.

## 8. Data model mapping and required schema additions

### 8.1 Existing ERD tables reused

| Table | Use in this module |
|---|---|
| `orders` | Customer ownership, order number/status/payment status/totals/address snapshot |
| `order_items` | Immutable product, variant, condition, SKU, unit-price, quantity and line-total snapshots |
| `payments` | One row per payment attempt/collection record; provider order/payment IDs; verification flag; status and timestamps |
| `order_status_history` | Audit trail for customer cancellation request and system/admin order transitions |
| `inventory_movements` | Stock movement audit only after the inventory reservation/deduction policy is agreed |
| `product_variants` | Live inventory reference for fulfilment/reconciliation, not for rebuilding purchase snapshots |

The current ERD allows multiple `payments` rows per order and has unique nullable `provider_order_id` and `provider_payment_id` fields. Preserve these uniqueness constraints. `order_items` and shipping details on `orders` remain purchase-time snapshots.

### 8.2 Recommended durable idempotency storage

The Checkout contract already requires order-creation idempotency. This module also needs payment-creation idempotency. The ERD currently has no durable record for application idempotency keys.

Recommended `api_idempotency_keys` table:

| Field | Type / rule | Purpose |
|---|---|---|
| `id` | integer PK | Record ID |
| `user_id` | FK to users, not null | Key owner |
| `scope` | varchar(80), not null | Endpoint/action scope such as `order_create` or `razorpay_create` |
| `idempotency_key` | varchar(128), not null | Client-generated opaque key |
| `request_hash` | char(64), not null | Detect reuse with a different payload |
| `resource_type` | varchar(40), not null | Created resource type |
| `resource_id` | integer, not null | Created order/payment resource |
| `created_at` | timestamp, not null | Creation time |
| `expires_at` | timestamp, not null | Retention/cleanup policy |

Unique constraint: `(user_id, scope, idempotency_key)`. Store enough result/resource data to reproduce the original successful response safely. The same key and same request returns the original result; the same key with a different request hash returns `409 IDEMPOTENCY_KEY_REUSED`.

### 8.3 Recommended webhook inbox table

The current ERD has no durable Razorpay event inbox. Add a table such as `payment_webhook_events`:

| Field | Type / rule | Purpose |
|---|---|---|
| `id` | integer PK | Record ID |
| `provider` | varchar(30), not null | `razorpay` |
| `provider_event_id` | varchar(150), not null, unique per provider/account | Deduplicate deliveries using `x-razorpay-event-id` |
| `event_type` | varchar(100), not null | Provider event name |
| `provider_order_id` | varchar(150), nullable | Matching reference |
| `provider_payment_id` | varchar(150), nullable | Matching reference |
| `payload_hash` | char(64), not null | Audit hash of the signed raw body |
| `processing_status` | enum/string, not null | `received`, `processed`, `failed` |
| `received_at` | timestamp, not null | Intake timestamp |
| `processed_at` | timestamp, nullable | Processing completion |

Persist only the minimum normalized fields required for processing. Avoid retaining unnecessary personal/payment-instrument data from webhook payloads. If asynchronous processing is used, persist the event before returning `2xx`; a worker updates the processing state.

### 8.4 Inventory schema is not final

Do not implement a 15-minute hold or a stock deduction/release workflow from this document alone. The Checkout discussion's proposed 15-minute reservation was not confirmed. If stock reservation is selected, the ERD needs a clear representation of reservation quantity, status, expiry, consumption and release; the existing `inventory_reason` enum does not yet define reservation/expiry reasons. Ensure stock is never deducted twice (once at reservation and again at capture).

## 9. Security and integrity rules

1. Derive customer ownership from JWT; never accept `user_id` as a request field.
2. Scope every customer order/payment query by both order ID and authenticated customer ID.
3. The client cannot set order totals, statuses, payment statuses, payment method, `signature_verified`, provider IDs or timestamps.
4. Keep Razorpay Key ID (public) separate from Key Secret and Webhook Secret (server-only secrets). Never return or log the secrets.
5. Checkout signature verification and webhook signature verification are different procedures and use different inputs/secrets.
6. Verify Checkout signatures using the provider order ID stored by LensMarket, not an untrusted order ID as the source of truth.
7. Verify the provider payment's captured state, amount, currency and provider order relationship before marking the payment completed.
8. Verify webhooks against the untouched raw request body before parsing it.
9. Treat webhooks as at-least-once and potentially out of order. Use unique event IDs and idempotent business transitions.
10. Use database transactions and row locks for order/payment state changes. Keep gateway network calls outside long-lived database locks.
11. Never overwrite an earlier failed payment attempt when retrying; create a new attempt under the same order.
12. Prevent a second captured payment from silently completing the same order; flag it for payment reconciliation/refund.
13. Do not restore or decrement stock in this module until the approved inventory policy defines the exact transition and idempotency reference.
14. Never delete historical orders, items, payment attempts or status-history rows as part of normal customer actions.
15. Apply throttling to customer order/payment endpoints. Restrict webhook request size and validate expected content type.

## 10. Test checklist

| Scenario | Expected result |
|---|---|
| Customer lists orders | Only their own orders are returned |
| Customer requests another customer's order ID | `404 NOT_FOUND` |
| Order detail after product price/name changes | Original order snapshots remain unchanged |
| Customer lists payment attempts | Only attempts for their owned order are returned |
| COD order payment history | COD pending/collection status shown without Razorpay IDs |
| Create Razorpay attempt for COD order | `409 ORDER_NOT_PAYABLE` or method-specific conflict |
| Create Razorpay attempt for completed order | `409 PAYMENT_ALREADY_COMPLETED` |
| Create Razorpay attempt when one is already pending | Return the same attempt for same idempotent request or `409 PAYMENT_ATTEMPT_IN_PROGRESS`; never create parallel attempts |
| Retry after a failed attempt | New payment row under the same order; old failed row preserved |
| Same idempotency key and same request retried | Original payment attempt/result returned; no duplicate provider order |
| Same idempotency key reused for another order/request | `409 IDEMPOTENCY_KEY_REUSED` |
| Invalid Checkout signature | Reject; do not update payment/order state |
| Valid signature but provider payment only authorized | Keep payment pending until captured |
| Valid captured payment | Mark matching attempt/order completed once; confirm eligible pending order once |
| Same successful verification submitted twice | Return current successful state; no duplicate side effects |
| Different captured payment appears for an already-paid order | Conflict and reconciliation; do not silently collect twice |
| Invalid webhook signature | Reject before parsing or changing records |
| Same webhook event ID delivered twice | One durable event/business effect; duplicate acknowledged |
| `payment.authorized` arrives after `payment.captured` | Do not downgrade completed state |
| `payment.failed` arrives after capture | Do not downgrade completed state |
| Webhook inbox database unavailable | Return retryable non-2xx; do not falsely acknowledge |
| Customer cancellation request on eligible order | Status becomes `cancellation_requested`; reason audited; no automatic refund/stock change |
| Customer cancellation request after shipment | `409 CANCELLATION_NOT_ALLOWED` |
| Duplicate cancellation request | Return existing requested state; no duplicate history row |

## 11. Open decisions before implementation

| Decision | Current state | Recommendation / required action |
|---|---|---|
| Razorpay stock reservation | **Not approved**; prior assistant proposal of 15 minutes was not confirmed | Choose reservation vs deduction on capture; define timeout, retries and release semantics before inventory code |
| COD initial order status | Unresolved in API Guide and Checkout contract | Confirm whether COD becomes `confirmed` immediately or waits for admin acceptance |
| Razorpay retry window | Not confirmed | Set expiry duration, retry count and whether payment retries reuse an order reservation |
| Checkout payment capture mode | Needs Razorpay account configuration decision | Confirm automatic capture vs manual capture and ensure backend only treats captured payments as completed |
| Cancellation eligibility/approval | Proposed pre-shipment request; exact matrix unresolved | Confirm allowed statuses, auto-cancel cases and admin approval requirements |
| Refund for paid cancellation | Not fully specified in current schema/module | Define who initiates refund and whether it goes through a separate refund endpoint/record |
| Idempotency schema | Required by Checkout and payment creation but absent from current ERD | Add `api_idempotency_keys` or equivalent durable storage |
| Webhook inbox schema | Required for event deduplication but absent from current ERD | Add `payment_webhook_events` or equivalent durable inbox |
| Inventory movement policy | Existing enum has `order_confirmation`, `cancellation`, `return_restock`, `manual_adjustment` only | Reconcile with reservation/expiry model before migration |
| COD collection recording | Current `payments` supports `cod` and `pending/completed` but operational update route is in Admin Orders | Define which admin fulfilment action marks COD payment completed |

## 12. External provider documentation references

The implementation must be checked against the Razorpay account's current Standard Checkout and Webhook configuration. These provider references were consulted while drafting this contract:

- Razorpay Standard Checkout integration — callback fields and server-side payment signature verification: https://hdfcbank-collectnow-docs.razorpay.com/payments/server-integration/python/integration-steps/
- Razorpay Validate and Test Webhooks — `X-Razorpay-Signature`, HMAC-SHA256 over the raw body, event ID deduplication and out-of-order events: https://hdfcbank-collectnow-docs.razorpay.com/webhooks/validate-test/
- Razorpay Create an Order API — amount in currency subunits and INR order creation: https://hdfcbank-collectnow-docs.razorpay.com/api/orders/create/

Provider event names, callback payloads, account settings and capture behaviour must be verified in Razorpay Test Mode before production use. This document is a planning contract, not evidence of a completed gateway integration.
