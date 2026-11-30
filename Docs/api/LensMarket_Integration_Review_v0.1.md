# LensMarket — Final API Integration Review

**Review version:** 0.1.0  
**Status:** Integration review / pre-implementation planning  
**Stack:** React · Django REST Framework · MySQL  
**Base URL:** `http://localhost:8000/api`  
**Companion file:** `LensMarket_Unified_OpenAPI_v0.1.yaml`

> This review consolidates the current LensMarket API contracts and compares them with the saved ERD, project scope and UI/API traceability matrix. It does not mark any endpoint as implemented. The consolidated OpenAPI is a planning artifact; it still contains explicitly marked provisional operations where the newer standalone module contract is missing.

## 1. Executive summary

The current API set covers the main customer and administrator e-commerce journeys. The consolidated OpenAPI contains **73 operations across 59 paths**:

| Area | Operations | Contract status |
|---|---:|---|
| Authentication | 8 | Authentication Markdown v0.4; OpenAPI v0.3 needs synchronization |
| Public catalogue | 4 | Products API v0.2 plus public Categories draft |
| Customer profile and addresses | 9 | Provisional carry-forward from the older combined OpenAPI |
| Cart and wishlist | 8 | Cart & Wishlist API v0.1 |
| Checkout and order placement | 2 | Checkout API v0.1 |
| Customer orders and payments | 7 | Orders & Payments API v0.1 |
| Customer returns | 3 | Provisional carry-forward from the older combined OpenAPI |
| Admin management | 32 | Admin Management API v0.1, with product detail rules in Products API v0.2 |
| **Total** | **73** | **60 from current module contracts; 12 provisional legacy operations; 1 public-category operation needing schema alignment** |

The machine-readable file parsed as YAML. The integration check found 73 unique operation IDs and resolved all **583 local `$ref` references**. This is a syntax/reference-integrity check, not a formal OpenAPI conformance certification and not a Django runtime test.

### Overall assessment

**The API structure is broad enough to begin implementation planning, but database migrations should not begin until the P0 schema and inventory decisions in this document are closed.** The largest implementation blockers are the account/OTP field mapping, product/variant field and enum mapping, price/stock history persistence, idempotency/webhook storage, and stock deduction/reservation semantics.

## 2. Contract sources and authority

Use the following authority order to avoid implementing older drafts over newer module decisions:

| Domain | Authoritative current contract | Integration note |
|---|---|---|
| Authentication | `LensMarket_Authentication_API_Contract_v0.4.md` | Its companion OpenAPI is still v0.3. The ERD mapping in v0.4 itself must be reconciled with the current DBML. |
| Public products and admin catalogue | `LensMarket_Products_API_v0.2.md` and its OpenAPI | Use v0.2 as the detailed source for variants, price, stock and images. |
| Public categories | Section 9 of `LensMarket_API_Documentation_v0.7.md` | Its description of the current category schema is stale; see Section 4. |
| Admin categories, customers, orders, returns and refunds | `LensMarket_Admin_Management_API_v0.1.md` and its OpenAPI | Product/variant/image details remain governed by Products API v0.2. |
| Cart and wishlist | `LensMarket_Cart_Wishlist_API_v0.1.md` and its OpenAPI | Preserve unavailable cart rows and block checkout until removed. |
| Checkout | `LensMarket_Checkout_API_v0.1.md` and its OpenAPI | `POST /orders/` belongs to Checkout; it creates an order from the cart. |
| Customer order and payment lifecycle | `LensMarket_Orders_Payments_API_v0.1.md` and its OpenAPI | Payment retries stay under the same LensMarket order. |
| Profile, addresses and customer returns | Older `LensMarket_OpenAPI.yaml` / `LensMarket_API_Guide.md` | These operations are retained in the unified file but marked provisional until separately versioned and reviewed. |

### Important route ownership

- `POST /orders/` — Checkout owns order creation.
- `GET /orders/`, `GET /orders/{order_id}/`, cancellation request and payment-attempt routes — Orders & Payments owns the customer order lifecycle.
- `/payments/razorpay/webhook/` — provider-to-server endpoint; webhook signature verification, not customer JWT, protects it.
- Public `/products/`, `/products/{product_id}/` and `/brands/` — Products API.
- `/admin/products/...`, `/admin/variants/...` and `/admin/images/...` — admin-only; detailed product behaviour remains the Products API v0.2 contract.
- Customer return submission and return status are distinct from admin return review and refund initiation.

The admin product operations appear in both the Products and Admin Management documents by design. The unified OpenAPI includes them once, using the Admin Management path definitions and the Products v0.2 contract as their detailed behavioural authority.

## 3. Endpoint coverage and gaps

### Covered by current module contracts

- Registration, email verification, login, refresh and logout.
- Public category/product discovery and search/filter/sort/pagination.
- Product/variant/image administration, price changes and manual stock adjustment/history.
- Cart and wishlist, including duplicate handling, cart quantity rules and unavailable-row retention.
- Checkout quote, order placement, address/item snapshots and order idempotency requirement.
- Customer order history, order detail, cancellation request, payment attempt history, Razorpay create/verify and webhook handling.
- Admin customer block/unblock, category management, admin order status, return review and refund initiation.

### Present in the older combined spec but not yet finalized as standalone module contracts

| Area | Existing operations | Required follow-up |
|---|---|---|
| Profile | `GET/PATCH /users/me/`, `POST /users/me/password-change/` | Produce a Customer Profile API contract with editable fields, password rules, account permissions and error responses. |
| Addresses | `GET/POST /addresses/`, `GET/PATCH/DELETE /addresses/{address_id}/`, `POST /addresses/{address_id}/default/` | Produce an Address API contract with ownership, validation, default-address and deletion behaviour. |
| Customer returns | `GET /returns/`, `POST /orders/{order_id}/return-requests/`, `GET /returns/{return_id}/` | Produce a Customer Returns contract: eligibility window, reasons, duplicate request behaviour, whole-order scope and what refund/inspection status the customer sees. |
| Public categories | `GET /categories/` | Align response and slug fields with the current ERD and Admin Category contract. |

These 13 carried-forward operations are present in the consolidated YAML, but 12 are marked `x-contract-status: provisional-legacy-baseline`; public categories is marked `draft-needs-schema-alignment`.

### Additional functional gaps to close

1. **COD collection recording:** the admin order-status endpoint changes fulfilment status only. It must not mutate payment status. Define the workflow/operation that changes a COD payment from `pending` to `completed` when cash is actually collected.
2. **Refund visibility and reconciliation:** specify the customer-facing refund status/reference after an admin initiates a refund, including COD refunds. Decide whether the current return detail response is sufficient or a dedicated refund read endpoint is needed.
3. **Cancellation after capture:** define who initiates the refund, how refund state is tracked and how the order remains consistent while a refund is pending/failed.
4. **Invoice:** invoice download is in project scope “as time permits”, but no invoice endpoint or document-generation contract is currently defined. Keep it optional for MVP unless the rubric requires it.
5. **Admin audit history:** customer block/unblock and admin return inspection/status changes should be auditable. The current ERD has order status history but no general admin-action log. Decide whether domain history rows are enough for MVP.
6. **Serviceability and shipping configuration:** the ERD stores distance-band rates and the order stores calculated distance, but does not define dispatch origin, geocoding/distance provider or serviceable regions. Configure these server-side before enabling shipping quotes.

## 4. ERD and API schema reconciliation

The current DBML contains 17 tables and 10 enums. The rows below are real differences between the retrieved ERD and API contracts—not proposed implementation details.

| Priority | ERD currently contains | API contract expects / serializes | Required resolution |
|---|---|---|---|
| P0 | `users.is_blocked`, `users.email_verified`, `users.phone`; no `users.is_active` | Auth v0.4 refers to `is_active`; it also claims `phone` and `email_verified` are absent | Keep `is_blocked` as the admin block control and `email_verified` for OTP. Decide whether a separate account-enabled flag is needed. Do not silently equate `is_active` with `NOT is_blocked`. Update Auth v0.4 because the saved ERD already has `phone` and `email_verified`. |
| P0 | `email_otp_challenges` with nullable `user_id`, `email`, `purpose` enum (`registration`, `password_reset`, `email_change`), `otp_hash`, `expires_at`, `verified_at`, `attempt_count`, `created_at` | Auth docs use `email_verification`, a 64-character HMAC digest, `used_at` and `revoked_at` | Choose one vocabulary and mapping. Recommended: `registration` is the persisted purpose for registration verification; use a `CHAR(64)` digest if HMAC-SHA256 hex is selected; rename/map `verified_at` to `used_at`; add `revoked_at` if superseded challenge invalidation is required. Keep `email_change` only if it is intentionally in scope. |
| P0 | `products.is_published`, `products.is_deleted` | Products v0.2 exposes `is_active` | Prefer an explicit serializer mapping: API `is_active = is_published AND NOT is_deleted`. Status changes update `is_published`; soft delete remains separate. Do not add a duplicate product `is_active` column unless the team intentionally changes the data model. |
| P0 | `product_variants.variant_name`, `condition_notes` | API uses `name`, `condition_description` | Map the API names to the existing DB columns in the ORM/serializer, or migrate the column names once. Do not keep separate meanings. |
| P0 | `product_condition` enum is `new`, `used` | API condition is `new`, `pre_owned` | Recommended API-to-DB mapping: `pre_owned` ↔ `used`. Document it and test query filters, snapshots and order serialization. |
| P0 | `condition_grade` enum is `like_new`, `excellent`, `good`, `fair` | Products v0.2 accepts `excellent`, `good`, `fair`, `poor` | Decide whether `like_new` remains a supported fifth grade or is migrated to another value after review; add/remove `poor` consistently. Do not silently discard an existing grade. |
| P1 | `product_images.image_path`, `sort_order` | API returns `url`, `display_order` and hides storage internals | Treat `url` as a resolved serializer field and map `display_order` to `sort_order`, or rename the columns deliberately. Define the stored path/key and public URL policy. |
| P0 | `categories.name` and `categories.slug` are both unique; slug column exists | Older Category API v0.7 says no slug and no unique name; Admin Management v0.1 accepts slug | Current DBML supports a slug and uniqueness. Update the older category documentation. Decide whether slug is generated by the backend or accepted as input; the public response should be consistent. |
| P0 | No `variant_price_history` table | Products v0.2 writes and reads `variant_price_history` | Add the table before implementing price-change history. Suggested fields: `id`, `variant_id`, `changed_by`, `old_price`, `new_price`, optional `reason`, `created_at`. Use a transaction for price update + history insert. |
| P0 | `inventory_movements` exists; no `variant_stock_adjustments` table | Products v0.2 refers to `variant_stock_adjustments`; the ERD records manual/order/cancellation/return movements in `inventory_movements` | Prefer one authoritative inventory ledger to avoid split stock history. Decide whether manual adjustments are represented as `inventory_movements` with `reason=manual_adjustment`; extend it with actor/note and stored before/after values if required by the response. Update the Products API wording instead of creating a second competing ledger unless there is a strong reason. |
| P0 | `return_requests` has `admin_note` and lifecycle timestamps; no `restockable`, inspection outcome or inspector field | Admin Management requires `restockable` during `inspected` transition | Add `restockable` (nullable until inspection), and decide whether `inspection_note` / `inspected_by` are separate fields or mapped to existing audit fields. Never restock an item unless inspection explicitly marks it restockable. |
| P0 | No durable API idempotency table or key field on `orders` | Checkout order placement and Razorpay create endpoints require durable idempotency | Add a durable `api_idempotency_keys` table or an equivalent unique storage model. Scope keys by user + action; persist request hash and created resource/result. |
| P0 | No webhook event inbox | Orders & Payments requires event-ID deduplication and durable webhook intake | Add `payment_webhook_events` (or equivalent) with provider/event ID unique constraint, event type, payload hash, processing state and timestamps. Persist before returning success to the provider. |
| P1 | `refunds.refund_reference` is the only external-looking refund reference | Refund workflow may need Razorpay provider refund reconciliation and COD manual transfer reference | Decide whether `refund_reference` is sufficient or add `provider_refund_id`, provider/method and failure details. Do not expose internal provider payloads to customers. |
| P1 | `addresses.is_default` has no visible one-default-per-user unique constraint | Address API has a “set default” operation | Enforce this transactionally: clear previous default for the same user, set the chosen row, and test concurrent requests. |
| P1 | `shipping_rates` has rate bands but no origin/provider/serviceability configuration | Checkout calculates distance server-side and rejects unserviceable addresses | Keep origin and distance provider in protected environment/config for MVP, or add a shipping configuration table if multiple origins/service areas are needed. Never accept a client-supplied distance. |
| P1 | Orders have subtotal, shipping, discount and total; no tax fields | Checkout deliberately does not invent GST/tax and does not expose a tax breakdown | Confirm whether variant prices are tax-inclusive. If a separate tax breakdown is required, add stored order-level/item-level tax snapshots before implementation. |

### Recommended mapping decisions

- Keep the customer-facing API names (`is_active`, `name`, `condition_description`) if they are already used by React, but map them explicitly to the current DB columns.
- Keep `is_blocked` separate from product `is_active`; account blocking is a permission restriction, not a catalogue visibility flag.
- Use one stock ledger. The existing `inventory_movements` design is closer to a general ledger than a separate manual-adjustment table, provided it records actor/reason/reference and is used consistently for order, cancellation and return movements.
- Add a distinct `variant_price_history` table because price changes are not stock movements.
- Do not implement the proposed 15-minute Razorpay stock reservation until the reservation/deduction policy is explicitly approved. The prior proposal remains unapproved.

## 5. Order, stock and payment consistency rules

These rules need to be implemented across Checkout, Orders & Payments and Admin—not independently in each view.

1. **One order, many payment attempts:** payment retries create new `payments` rows under the same `orders` row. Preserve failed attempts and their provider IDs.
2. **Captured means paid:** an authorized-but-uncaptured Razorpay payment remains pending. Only a server-confirmed captured payment may mark a payment attempt completed.
3. **Webhook idempotency:** verify the signature against the original raw request body; persist the provider event ID uniquely; accept duplicate deliveries without repeating side effects; tolerate out-of-order events.
4. **Order status is not payment status:** admin fulfilment transitions must not directly set payment status. Payment verification/webhooks own Razorpay status; COD collection requires its own agreed workflow.
5. **Snapshot integrity:** product name, variant name, condition, SKU, unit price and shipping address on an existing order never change when a catalogue row or address is edited.
6. **Stock policy must be finalized:** the cart does not reserve stock. Checkout revalidates under transaction/row locks, but locks alone do not prevent a later second order after the first transaction commits. Choose exactly when available stock is decremented or reserved for COD and Razorpay before coding order creation.
7. **Restock only after a confirmed outcome:** cancellation/return movement must be idempotent and only occur after the permitted state transition and, for returns, an explicit `restockable=true` inspection result.
8. **Idempotency is durable:** retrying the same order/payment request with the same key and request hash must return the original result; reusing a key for a different payload must conflict.

### Open business decisions (must not be guessed)

| Decision | Current state | Needed before implementation |
|---|---|---|
| COD order initial status | Unresolved | Confirm whether COD order becomes `confirmed` immediately or awaits admin acceptance. |
| Razorpay stock reservation | Not approved | Choose reserve-at-order vs deduct-on-capture, expiry window, retry and release behaviour. |
| Razorpay retry expiry/count | Unresolved | Define how long the order remains payable and the allowed retry policy. |
| Gateway capture mode | Unresolved | Confirm auto-capture/manual-capture settings and align status logic with the actual Razorpay account. |
| Cancellation transition matrix | Proposed in Admin contract, not approved | Approve eligible statuses, cancellation approval and captured-payment refund handling. |
| COD collection | No dedicated operation defined | Define who records collection and which fulfilment event/endpoint completes the COD payment row. |
| COD refunds | Unresolved | Decide manual bank/UPI transfer support and required audit/reference fields, or explicitly exclude from MVP. |
| Return eligibility window | Unresolved | Define days from delivery, accepted reasons and whole-order return eligibility. |
| GST/tax | Unresolved | Confirm tax-inclusive prices or add persisted tax snapshots. |
| Shipping serviceability | Unresolved | Configure dispatch origin, distance provider and unserviceable-area handling. |

## 6. UI/API traceability clean-up

The saved `LensMarket_UI_API_Traceability.csv` contains several older route names and does not reflect all of the newer endpoints. Update it after the contract decisions are frozen.

| Existing traceability item | Current contract route / issue |
|---|---|
| `/admin/product-images/{image_id}/` | Current Products API uses `DELETE /admin/images/{image_id}/`. |
| Product publish/unpublish action | Current Products API uses `PATCH /admin/products/{product_id}/status/`. |
| Cart states omit clear-cart | Cart API v0.1 adds `DELETE /cart/`. |
| Inventory row only lists POST | Products API v0.2 also has `GET /admin/variants/{variant_id}/stock-adjustments/` and `GET /admin/variants/{variant_id}/price-history/`. |
| UI/API matrix lacks profile/address contract ownership | Add a dedicated profile/address module reference when written. |
| Returns/refund frames point to customer status screens | Add the customer Returns contract and confirm refund status visibility fields. |

## 7. Implementation sequence

### Phase 0 — Freeze schema and decisions

- [ ] Approve the user status model (`is_blocked` vs a separate `is_active`).
- [ ] Align OTP purpose, digest length, consumption/revocation timestamps and user linkage.
- [ ] Freeze API-to-DB mappings for product status, variant fields, condition and grade.
- [ ] Decide whether `inventory_movements` becomes the sole stock ledger and add the missing price-history table.
- [ ] Add/approve idempotency and webhook inbox persistence.
- [ ] Add return inspection/restockability fields.
- [ ] Approve the stock deduction/reservation policy, COD status and payment collection/refund behaviour.
- [ ] Confirm tax inclusion and server-side shipping configuration.

### Phase 1 — Identity and customer account foundation

- [ ] Implement authentication and OTP flows.
- [ ] Implement profile and password-change endpoints.
- [ ] Implement address CRUD/default-address endpoints.
- [ ] Test customer/admin permissions, blocked accounts and object ownership.

### Phase 2 — Catalogue and inventory foundation

- [ ] Implement categories and slug handling.
- [ ] Implement products, variants, conditions, price history and status changes.
- [ ] Implement image uploads, image URL resolution, primary image rules and deletion constraints.
- [ ] Implement the canonical stock ledger and manual admin adjustments.
- [ ] Test public visibility and inactive/zero-stock variants.

### Phase 3 — Cart and wishlist

- [ ] Implement customer-scoped cart and wishlist endpoints.
- [ ] Preserve increment-on-add, replace-on-update and duplicate uniqueness rules.
- [ ] Retain unavailable cart rows, exclude them from payable subtotal and block checkout.
- [ ] Test concurrent add/update requests.

### Phase 4 — Checkout, orders and payments

- [ ] Implement short-lived checkout quote token and stale-quote detection.
- [ ] Implement durable order idempotency.
- [ ] Implement atomic order + item/address snapshots.
- [ ] Implement the approved stock deduction/reservation policy.
- [ ] Implement Razorpay create/verify, retries and webhook inbox.
- [ ] Implement COD collection and approved cancellation/refund handling.

### Phase 5 — Admin, returns and refunds

- [ ] Implement customer search/detail/block/unblock and required audit trail.
- [ ] Implement admin order search/detail and validated status transitions.
- [ ] Implement customer return submission/status and admin review/inspection.
- [ ] Implement refund initiation, status reconciliation and customer visibility.
- [ ] Update the traceability matrix and admin UI routes.

## 8. Cross-module test checklist

- [ ] Guest cannot access customer cart, wishlist, checkout, orders or addresses.
- [ ] Customer cannot access admin routes; admin-only operations reject customer tokens.
- [ ] Blocked customer cannot perform protected commerce operations even with a previously issued access token.
- [ ] Customers cannot read/update another user's cart row, address, order, payment or return by changing IDs.
- [ ] Product deactivation and variant deactivation change cart availability without deleting cart rows.
- [ ] Unavailable cart rows block both quote and order creation.
- [ ] Price, stock, address or shipping-rate changes after quote produce a stale-quote conflict.
- [ ] Concurrent order attempts cannot oversell the same variant under the approved inventory policy.
- [ ] Repeated order/payment requests with the same idempotency key do not create duplicate resources.
- [ ] Failed Razorpay attempts remain visible; retries create a new attempt under the same order.
- [ ] Invalid payment/webhook signatures have no state-changing effect.
- [ ] Duplicate/out-of-order webhooks do not duplicate or downgrade payment/order state.
- [ ] Order snapshots remain unchanged after product, variant or address edits.
- [ ] Admin cannot set arbitrary order transitions or directly mutate Razorpay payment status through fulfilment routes.
- [ ] Return inspection without `restockable=true` does not increase stock.
- [ ] Duplicate cancellation/refund/restock actions do not create duplicate ledger movements or refunds.
- [ ] COD payment is marked completed only after the agreed cash-collection event.

## 9. Definition of done

An API module is ready for implementation handoff only when:

1. Its route, request/response schema, permission and error behaviour are defined.
2. Its referenced database columns, enum values, foreign keys and unique constraints exist or have an approved migration.
3. State transitions and inventory/payment side effects are owned by one module and documented.
4. Successful and failure cases are covered by Django tests and Postman examples.
5. The unified OpenAPI imports without missing references or duplicate operation IDs.
6. The UI/API traceability matrix uses the same current endpoint paths.
7. It is explicitly marked implemented only after tests pass against the running application.

## 10. Final integration recommendation

Do not start with the payment gateway or admin dashboard. First reconcile the ERD and implement identity/address, catalog and inventory foundations. The highest-risk work is the shared inventory transaction model and payment/order state machine; those decisions affect Cart, Checkout, Orders, Admin and Returns simultaneously.

The unified OpenAPI v0.1 is a consolidated planning baseline. It intentionally marks the profile/address and customer-return legacy operations as provisional so they are visible without pretending that their detailed contracts have been approved.
