# LensMarket — Admin Management API Module

**Module:** 7 — Admin Management API  
**Module version:** 0.1.0  
**Status:** Planning contract — not yet implemented or tested  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`  
**OpenAPI file:** `LensMarket_Admin_Management_OpenAPI_v0.1.yaml`

> This module defines the administrator workflows across LensMarket. Product, variant, price, stock-adjustment and image operations are already fully specified in **LensMarket Products API v0.2**. This document carries those operations into the admin module map and defines the remaining customer, category, order, return and refund administration rules. It does not replace the Products API contract.

## 1. Scope and boundaries

The admin role is the only role allowed to access `/admin/...` endpoints. Customers must receive `403 PERMISSION_DENIED` even if they know an endpoint URL. The backend derives the acting administrator from the authenticated JWT; clients must never submit `admin_id`, `changed_by`, `blocked_by` or similar identity fields.

This module covers:

1. Customer account lookup, detail, block and unblock.
2. Category listing, creation, editing, reactivation and soft deactivation.
3. Product, variant, price, image and manual inventory operations by reference to Products API v0.2.
4. Order search, detail and permitted fulfilment status changes.
5. Return review, receipt, inspection and refund initiation.

It does **not** duplicate customer-side order/payment endpoints or customer return submission. Those remain in Orders & Payments API v0.1. Razorpay payment verification and webhooks remain in that module too.

## 2. Endpoint map

### Customers

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/customers/` | Search/filter/paginate customers |
| GET | `/admin/customers/{user_id}/` | Retrieve customer detail and order summary |
| POST | `/admin/customers/{user_id}/block/` | Block a customer account |
| POST | `/admin/customers/{user_id}/unblock/` | Unblock a customer account |

### Categories

| Method | Endpoint | Purpose |
|---|---|---|
| GET / POST | `/admin/categories/` | List all categories or create one |
| GET / PATCH / DELETE | `/admin/categories/{category_id}/` | View, update/reactivate or soft-deactivate a category |

### Products, variants, inventory and images

These remain detailed in **LensMarket Products API v0.2**. Included operations:

| Method | Endpoint | Purpose |
|---|---|---|
| GET / POST | `/admin/products/` | List or create products |
| GET / PATCH | `/admin/products/{product_id}/` | Retrieve or update product details |
| PATCH | `/admin/products/{product_id}/status/` | Activate/deactivate product |
| POST | `/admin/products/{product_id}/variants/` | Create variant |
| PATCH | `/admin/variants/{variant_id}/` | Update variant descriptive fields |
| PATCH | `/admin/variants/{variant_id}/price/` | Update price and write price history |
| PATCH | `/admin/variants/{variant_id}/status/` | Activate/deactivate variant |
| POST / GET | `/admin/variants/{variant_id}/stock-adjustments/` | Adjust stock / view adjustment history |
| GET | `/admin/variants/{variant_id}/price-history/` | View price history |
| POST | `/admin/products/{product_id}/images/` | Upload product-level image |
| POST | `/admin/variants/{variant_id}/images/` | Upload variant-specific image |
| PATCH / DELETE | `/admin/images/{image_id}/` | Update image metadata or permanently delete image |

### Orders

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/orders/` | Search/filter all orders |
| GET | `/admin/orders/{order_id}/` | Retrieve order, payment attempts and status history |
| PATCH | `/admin/orders/{order_id}/status/` | Apply an allowed order status transition |

### Returns and refunds

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/admin/returns/` | List/filter return requests |
| GET | `/admin/returns/{return_id}/` | Retrieve return, order, payment and refund data |
| PATCH | `/admin/returns/{return_id}/status/` | Approve/reject, receive and inspect return |
| POST | `/admin/returns/{return_id}/refunds/` | Initiate eligible refund |

## 3. Shared admin rules

- Require `Authorization: Bearer <access_token>` and an authenticated account with `role = admin`.
- Reject blocked/inactive administrators; the admin role must be checked server-side on every request.
- Use JSON request/response bodies except product image uploads, which use `multipart/form-data` as specified in Products API v0.2.
- Use integer IDs and trailing slashes.
- Monetary values are decimal strings with two fractional digits (INR), never JavaScript floating-point totals.
- All admin changes to orders, customers, catalogue, inventory and returns must be validated server-side and written transactionally where multiple records change.
- Never expose password hashes, OTP hashes, JWTs, provider secrets, raw payment signatures or internal image storage keys.
- Use pagination for list endpoints. Default `page=1`, `page_size=12`, maximum `48`, unless deployment configuration changes these values consistently.
- Return the standard error format:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please check the submitted information.",
  "field_errors": {
    "name": ["A category with this name already exists."]
  }
}
```

## 4. Customer administration

### 4.1 List customers — `GET /admin/customers/`

**Query parameters:**

| Parameter | Type | Meaning |
|---|---|---|
| `search` | string | Case-insensitive search by customer name, email or phone |
| `is_blocked` | boolean | Filter blocked/unblocked accounts |
| `email_verified` | boolean | Filter verified/unverified accounts |
| `page` | positive integer | Page number, defaults to 1 |
| `page_size` | integer 1–48 | Defaults to 12 |

Return customer accounts only (`role = customer`); never include administrator accounts in the customer-management list. Default ordering is newest first. Never return password data or authentication secrets.

**Response — `200 OK` (illustrative)**

```json
{
  "count": 1,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 42,
      "name": "Arjun Sharma",
      "email": "arjun@example.com",
      "phone": "9876543210",
      "role": "customer",
      "is_blocked": false,
      "email_verified": true,
      "created_at": "2026-11-21T10:00:00Z"
    }
  ]
}
```

### 4.2 Customer detail — `GET /admin/customers/{user_id}/`

Return the customer profile's non-secret fields and high-level order counts / last order date. Do not dump full order history here; use the Admin Orders endpoints for order detail. A missing ID or ID belonging to a non-customer account returns `404 NOT_FOUND`.

### 4.3 Block customer — `POST /admin/customers/{user_id}/block/`

No request body is required in v0.1. The backend sets `users.is_blocked = true` and returns the updated account state.

Rules:

1. Only customer-role accounts can be blocked. Administrators cannot be blocked through this endpoint.
2. An administrator cannot block their own account.
3. Blocking does not delete the user, cart, wishlist, orders or payment history.
4. Every protected customer endpoint must re-check the current blocked state; a still-valid JWT must not bypass a newly blocked account.
5. Login and refresh flows must refuse blocked accounts. If token blacklisting is configured, revoke refresh tokens as an additional defence; do not depend on JWT expiry alone.
6. Repeating a block request is idempotent and returns the already-blocked state.

### 4.4 Unblock customer — `POST /admin/customers/{user_id}/unblock/`

Set `users.is_blocked = false`. Do not alter `email_verified`, password, role, orders or payment history. Repeating the request is idempotent.

**Customer data mapping:** `users` (`id`, `name`, `email`, `phone`, `role`, `is_blocked`, `email_verified`, `created_at`, `updated_at`). The acting admin is derived from JWT; current ERD does not store an account-block audit history. Add one if the project needs actor, timestamp and reason auditing.

## 5. Category administration

### 5.1 List — `GET /admin/categories/`

Return active and inactive categories. Query parameters: `search`, `is_active`, `page`, `page_size`. Search applies to name (and optionally slug). Default ordering is alphabetical by name.

### 5.2 Create — `POST /admin/categories/`

Request:

```json
{
  "name": "Mirrorless Cameras",
  "slug": "mirrorless-cameras",
  "description": "Digital mirrorless cameras and related equipment.",
  "is_active": true
}
```

The initial API draft requires `name` and `slug`; the server validates uniqueness for both. A newly created category is active by default unless `is_active` is explicitly set false. Do not accept IDs or timestamps.

### 5.3 Retrieve/update — `GET/PATCH /admin/categories/{category_id}/`

PATCH accepts one or more of `name`, `slug`, `description`, `is_active`. It may reactivate a previously deactivated category. Empty PATCH bodies are rejected. Validate `name` and `slug` uniqueness before saving.

### 5.4 Soft-deactivate — `DELETE /admin/categories/{category_id}/`

This is a soft deactivation, not SQL deletion. Set `is_active = false`, update `updated_at`, and preserve product/category relationships. Inactive categories are hidden from public category navigation and cannot be assigned to newly created products. Existing products are not deleted or reassigned automatically.

**Data-model conflict to reconcile:** the current ERD includes both `categories.slug` and unique constraints on `categories.name` and `categories.slug`. An older Categories API section says the ERD has no slug and does not mark name unique. This v0.1 contract follows the retrieved ERD's current columns, but the ERD and older Category OpenAPI need one authoritative decision before migrations. <FileCite ref_id="turn6file0"/> <FileCite ref_id="turn14file16"/>

## 6. Product, variant, image and inventory administration

The latest detailed contract is **LensMarket Products API v0.2**. Do not implement a second set of serializers or invent alternate field names in this module.

Key rules carried forward:

- Products and variants are deactivated, not physically deleted.
- Product activation requires at least one active variant and at least one product-level image.
- New variants start inactive with zero stock; SKU is generated by the backend.
- Price changes and price-history writes are one transaction.
- Manual stock changes and adjustment-history writes are one transaction. Stock cannot become negative; reason is mandatory; actor is derived from JWT.
- Product image files and database metadata must remain consistent; do not expose `storage_key`.
- Price/stock snapshots already stored in orders must never change when catalogue data changes.
- Manual adjustments must not be used to represent order-placement, cancellation or return-restock movements.

Refer to Products API v0.2 for the complete fields, endpoints, examples, image validation and error responses. <FileCite ref_id="turn14file0"/>

## 7. Admin order management

### 7.1 Search orders — `GET /admin/orders/`

Query parameters:

| Parameter | Type | Meaning |
|---|---|---|
| `search` | string | Search order number and customer name/email |
| `status` | order status | Filter by order status |
| `payment_status` | payment status | Filter by payment status |
| `created_from` | ISO date-time | Lower date/time boundary |
| `created_to` | ISO date-time | Upper date/time boundary |
| `page`, `page_size` | integer | Pagination; defaults 1 and 12, maximum 48 |

Default ordering is newest first. Include customer identity summary, order number, order status, payment status, total and creation time. All customer orders are searchable; do not scope to the requesting admin.

### 7.2 Order detail — `GET /admin/orders/{order_id}/`

Return:

- Order number, customer summary, order/payment status and timestamps.
- Subtotal, shipping charge, discount and total as decimal strings.
- Immutable shipping address snapshot stored on `orders`.
- Immutable item snapshots: product name, variant name, condition, SKU, unit price, quantity and line total.
- All payment attempts, with safe provider references and statuses.
- Order status history (`old_status`, `new_status`, `changed_by`, note and timestamp).
- Related return summary if one exists.

Never rebuild historical order item descriptions, price or address from live product/variant/address tables.

### 7.3 Update order status — `PATCH /admin/orders/{order_id}/status/`

Request:

```json
{
  "status": "shipped",
  "note": "Handed over to the courier."
}
```

The endpoint changes **order fulfilment status only**. It must not mark a Razorpay payment completed or failed; payment state is handled by the payment verification/webhook logic. `changed_by` is derived from the authenticated admin.

Proposed transition matrix (must be confirmed before implementation):

| Current status | Permitted next statuses |
|---|---|
| `pending_payment` | `confirmed`, `cancelled` (confirmation requires payment success or an approved COD policy) |
| `confirmed` | `shipped`, `cancellation_requested`, `cancelled` |
| `cancellation_requested` | `confirmed` (request rejected), `cancelled` |
| `shipped` | `out_for_delivery` |
| `out_for_delivery` | `delivered` |
| `delivered` | `return_requested` (only through an eligible return workflow) |
| `return_requested` | `returned` (after return/refund workflow is completed) |
| `cancelled`, `returned` | No further order-status transition |

Backend rules:

1. Reject any transition not in the configured state machine with `409 INVALID_STATUS_TRANSITION`.
2. Enforce prerequisites: Razorpay orders cannot become confirmed until captured payment is confirmed; shipment cannot occur before confirmation; delivery cannot occur before dispatch.
3. A rejected cancellation request returns to the last valid fulfilment state. Since the ERD has no cancellation-rejected enum, record the rejection in status history note and return status to `confirmed` only where the fulfilment state has not advanced.
4. Each successful transition appends one `order_status_history` record in the same transaction as the order update.
5. Never let the admin patch `payment_status`, amount fields, address snapshots or item snapshots.
6. Do not restore stock on a cancellation request alone. Stock handling must follow the separate approved reservation/deduction policy.

**COD collection note:** `payments` supports `method = cod` and `status = pending/completed`, but the project has not yet specified which fulfilment action records cash collection. Define this before implementation; do not infer that marking an order `delivered` automatically means cash was collected.

## 8. Return review and refund administration

The MVP supports one whole-order return request per order. There is no `return_items` table, so partial item-level returns are out of scope. <FileCite ref_id="turn9file0"/>

### 8.1 Return queue — `GET /admin/returns/`

Query parameters: `status`, `search` (return ID, order number or customer identity), `page`, `page_size`. Default newest requests first.

### 8.2 Return detail — `GET /admin/returns/{return_id}/`

Return the request reason/status/timestamps, customer summary, order snapshot, related successful payment attempts, admin notes and refund records. Mask unnecessary personal information in list responses; detail is admin-only.

### 8.3 Update return status — `PATCH /admin/returns/{return_id}/status/`

Request examples:

Approve:

```json
{"status": "approved", "admin_note": "Return is eligible. Please send the item back."}
```

Reject:

```json
{"status": "rejected", "admin_note": "The return request is outside the approved return window."}
```

Inspection:

```json
{"status": "inspected", "admin_note": "Inspected; packaging and accessories received.", "restockable": true}
```

Allowed transitions:

| Current status | Permitted next statuses |
|---|---|
| `requested` | `approved`, `rejected` |
| `approved` | `received_at_warehouse` |
| `received_at_warehouse` | `inspected` |
| `inspected` | `completed` only after eligible refund is processed (or a specifically approved no-refund outcome is recorded) |
| `rejected`, `completed` | Terminal |

`restockable` is required when moving to `inspected`. If true, restore returned quantity only after inspection using an atomic, idempotent `inventory_movements` record with reason `return_restock`. If false, do not increase stock. Do not process refund merely on request or approval; inspection must be completed first.

**Schema addition recommended:** add `return_requests.restockable` (nullable until inspected) and optionally an explicit inspection outcome field. The existing ERD has `admin_note`, `inspected_at` and status timestamps, but no structured restockability field. Do not store this only in free-text admin notes if it controls inventory. <FileCite ref_id="turn6file0"/>

### 8.4 Initiate refund — `POST /admin/returns/{return_id}/refunds/`

Request:

```json
{
  "payment_id": 703,
  "reason": "Approved whole-order return"
}
```

The client does **not** submit `amount`, currency, provider refund ID or refund status. The backend calculates the eligible amount from the selected successful payment and original order/payment records. The payment must belong to the return's order and be eligible for a refund; prevent duplicate full refunds and over-refunds.

Rules:

1. Return must have reached `inspected` and passed eligibility checks.
2. Current MVP refund is whole-order only; no item-level partial refund allocation.
3. For Razorpay, create the provider refund using server-held credentials and record the provider refund reference. Reconcile asynchronous result/webhook before marking it processed.
4. Create/update `refunds` transactionally and idempotently. Keep refund states `pending`, `processed`, `failed`.
5. Mark return `completed` and order `returned` only after the refund is confirmed processed, unless a documented no-refund outcome is approved.
6. Do not expose provider secrets or raw gateway payloads to the admin frontend.

**COD refund remains unresolved:** the current `refunds.payment_id` relation exists, but the project has not selected an off-platform bank/UPI payout process or fields for its reference. Do not assume Razorpay can refund a COD payment. Add a documented manual-transfer workflow before supporting COD refunds.

## 9. Security, audit and consistency

1. Enforce admin role permissions at the backend view/permission layer, not only by hiding frontend controls.
2. Derive the actor from `request.user`; never accept actor IDs from the client.
3. Use transactions and row locks for blocking/unblocking, order transitions, return transitions, refund writes and inventory changes where multiple records are involved.
4. Enforce foreign keys and uniqueness in the database; API-level checks alone are insufficient.
5. Prevent an admin from modifying immutable order snapshots or payment verification data.
6. All stock changes must use a controlled inventory service and write an idempotent movement/history record.
7. Keep enough audit detail for status changes. The existing `order_status_history` table supports order actions; the ERD has no separate customer block history or return status history table.
8. Apply request throttling to list/search and mutation endpoints; use stricter throttles for block, refund and status-changing operations.
9. Do not permanently delete category, product, variant or order records that are referenced by historical commerce records.
10. Log admin actor, resource ID, action result and timestamp without recording passwords, tokens, provider secrets or unnecessary PII.

## 10. Data model mapping and reconciliation list

| Admin feature | Existing table(s) | Notes / missing fields |
|---|---|---|
| Customer management | `users` | `is_blocked` supports block/unblock; separate audit history is not present |
| Category management | `categories` | ERD has `name`, `slug`, `description`, `is_active`; older category API text conflicts on slug/uniqueness |
| Product / variant / images | `products`, `product_variants`, `product_images` | Reconcile ERD `is_published` / `is_deleted`, `variant_name` / `condition_notes`, and `new` / `used` with Products API v0.2 `is_active`, `name` / `condition_description`, and `new` / `pre_owned` before migrations |
| Manual stock adjustment | `product_variants`, `variant_stock_adjustments` as defined by Products API v0.2 | Current ERD excerpt instead includes `inventory_movements`; reconcile table/history responsibility and avoid two competing stock ledgers |
| Order management | `orders`, `order_items`, `payments`, `order_status_history` | Historical snapshots must remain immutable |
| Return review | `return_requests` | One request per order; add structured restockable/inspection fields |
| Refunds | `refunds`, `payments` | COD payout workflow and provider refund event lifecycle need decisions |

**Important inventory reconciliation:** Products API v0.2 documents manual `variant_stock_adjustments` history, while the ERD contains `inventory_movements` with unique `reference_key` and `inventory_reason`. Before migrations, decide whether one table replaces the other or whether manual adjustment history is a filtered type of inventory movement. Do not keep two independent stock history ledgers that can disagree.

## 11. Error conventions

| HTTP | Error code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid fields, invalid transition request or missing reason |
| 401 | `AUTHENTICATION_REQUIRED` | Missing/invalid admin access token |
| 403 | `PERMISSION_DENIED` | Authenticated non-admin or blocked administrator |
| 404 | `NOT_FOUND` | Resource does not exist or is not an eligible resource type |
| 409 | `RESOURCE_CONFLICT` | Duplicate category name/slug, invalid state, stock conflict, duplicate refund or transition conflict |
| 413 | `FILE_TOO_LARGE` | Product image exceeds configured upload size (Products API) |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Unsupported image format (Products API) |
| 429 | `TOO_MANY_REQUESTS` | Throttling limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server failure |

## 12. Admin test checklist

| Test | Expected result |
|---|---|
| Customer token calls any `/admin/` endpoint | `403 PERMISSION_DENIED` |
| Customer list query | Only `role=customer` records; no secrets |
| Block an admin account or self | Rejected; account unchanged |
| Block an already blocked customer | Idempotent success; no duplicate side effects |
| Blocked customer uses valid old access token | Protected API rejects due to current blocked state |
| Duplicate category name or slug | `409 RESOURCE_CONFLICT` |
| Deactivate category | `is_active=false`; row and product relations remain |
| Deactivate a product/variant | Historical orders and item snapshots remain intact |
| Stock adjustment would make stock negative | Reject and do not write history |
| Change order to an invalid status | `409 INVALID_STATUS_TRANSITION` |
| Mark Razorpay order confirmed before captured payment | Reject |
| Update payment status through order-status endpoint | Reject; payment module owns this state |
| Attempt return refund before inspection | Reject |
| Submit arbitrary refund amount | Reject; amount is server-calculated |
| Mark inspected return not restockable | No stock increase |
| Repeat same restock/refund operation | Idempotent; no duplicate inventory movement/refund |
| Attempt partial return | Not supported in MVP; reject clearly |

## 13. Open decisions before implementation

1. **Order status transition policy:** confirm the proposed matrix and who can approve/reject cancellation requests.
2. **COD fulfilment/payment:** decide when cash collection is recorded and who marks the COD payment completed.
3. **COD refunds:** choose manual bank/UPI transfer workflow and required audit/reference fields, or explicitly exclude COD refunds from MVP.
4. **Return inspection:** confirm required inspection outcome fields and whether `restockable` should be added to `return_requests`.
5. **Inventory ledger:** reconcile `variant_stock_adjustments` in Products API v0.2 with `inventory_movements` in the ERD.
6. **Category schema:** reconcile slug and uniqueness behaviour between the current ERD and older Categories API contract.
7. **Admin audit log:** decide whether customer block/unblock and return status changes require a dedicated audit table.
8. **Razorpay refund webhook:** include provider refund events in the payment webhook inbox and define the authoritative completion event.
9. **Stock reservation:** the prior 15-minute Razorpay reservation proposal is still unapproved. Do not implement reservation/release semantics until approved and the inventory reason model is reconciled.

## 14. Implementation status

This is a planning contract. The OpenAPI companion combines the current Products API v0.2 admin operations with the customer, category, order, return and refund admin operations described here. Syntax/reference checks are not implementation tests. Before coding, reconcile the schema issues above and validate all endpoint permissions, state transitions, transactions, inventory side effects and gateway interactions in Django/Postman.
