# LensMarket — API Specification

**Document version:** 0.7.0  
**Modules:** Authentication and Categories (public and admin)  
**Status:** Planning contract — not yet implemented  
**Frontend:** React  
**Backend:** Django REST Framework  
**Database:** MySQL  
**Development base URL:** `http://localhost:8000/api`

> This file documents the agreed authentication contract for LensMarket. It is a planning specification, not evidence that the endpoints have been implemented or tested in Django.

## 1. Purpose and scope

This document defines how the React frontend communicates with the Django REST Framework backend for registration, email verification, login, token refresh, logout and password recovery.

## 2. API conventions

- Request and response bodies use JSON unless an endpoint explicitly says otherwise.
- JSON requests use `Content-Type: application/json`.
- Protected endpoints use `Authorization: Bearer <access_token>`.
- The backend is authoritative for account role, active status and email verification.
- Passwords and OTPs must never be returned in API responses.
- Every error response uses the standard error shape in Section 4.
- Timestamps are ISO 8601 date-time values in API responses.

## 3. Authentication data model mapping

### 3.1 `users`

The latest project discussion confirms that the user model includes a `phone` field. Ensure the saved ERD contains it before treating this schema as final.

| Field | Purpose in authentication |
|---|---|
| `id` | User identifier |
| `name` | Customer's display name |
| `email` | Unique login and contact identifier |
| `phone` | Optional contact number, if collected during registration |
| `password` | Django-encoded password hash; never plaintext |
| `email_verified` | Must be false until email verification succeeds |
| `role` | Set by the backend; public registration always creates `customer` |
| `is_active` | Account enabled/disabled flag |
| `created_at`, `updated_at` | Audit timestamps |

**Registration defaults:** the backend sets `role = customer`, `is_active = true`, and `email_verified = false`. The client cannot set these fields.

### 3.2 `auth_otp`

The current ERD names the table `auth_otp`; use this exact name consistently in the ERD, SQL migration and Django model.

| Field | Purpose |
|---|---|
| `id` | OTP challenge identifier |
| `user_id` | Foreign key to `users.id` |
| `purpose` | `email_verification` or `password_reset` |
| `otp_hash` | 64-character HMAC-SHA256 hexadecimal digest |
| `expires_at` | OTP expiry timestamp |
| `attempt_count` | Incorrect attempts for this challenge; create with value `0` |
| `used_at` | Set after successful use |
| `revoked_at` | Set when challenge is invalidated or superseded |
| `created_at` | Challenge creation timestamp |

The backend must query OTPs by user and purpose. An email-verification OTP must never be accepted for password reset, or vice versa. Before creating a replacement OTP for the same user and purpose, revoke the previous active challenge.

### 3.3 Password and OTP security

- Use Django's password management (`set_password()` / `check_password()`) with a suitable password hasher. PBKDF2 is the initial project choice; review Argon2id before production if desired.
- Generate six-digit OTPs using Python's `secrets` module.
- Store an HMAC-SHA256 digest, not the raw OTP. Bind the HMAC message to the user ID and purpose, and keep the HMAC secret outside the database (environment configuration or a secrets manager).
- Compare OTP digests using `hmac.compare_digest()`.
- Never log raw OTPs, passwords or the HMAC secret.
- Proposed initial OTP policy: 10-minute validity, maximum five incorrect attempts per challenge, and 60-second resend cooldown.
- Apply additional rate limits across challenges by account/email and IP address. Resending must not reset cumulative abuse protection.
- These OTP durations and thresholds are project policy proposals and must be confirmed before implementation.

## 4. Standard error response

All documented API errors use this shape:

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Please check the submitted information.",
  "field_errors": {
    "email": ["Enter a valid email address."]
  }
}
```

`field_errors` may be omitted when an error is not tied to individual input fields.

## 5. Authentication endpoints

### 5.1 Register customer

**Method and path:** `POST /auth/register/`  
**Full development URL:** `http://localhost:8000/api/auth/register/`  
**Access:** Public; no access token required.  
**Purpose:** Create a customer account and initiate email verification.

**Headers**

```http
Content-Type: application/json
```

**Request body**

```json
{
  "name": "Alex Thomas",
  "email": "alex@example.com",
  "phone": "+919876543210",
  "password": "StrongPass@123"
}
```

`phone` is optional unless the final registration screen/business requirements make it mandatory. If omitted, store null when the database column permits it. If the project decides not to collect phone during registration, remove it from this request schema and allow the customer to add it later through profile management.

**Success — `201 Created`**

```json
{
  "message": "Registration successful. Check your email for the verification code.",
  "status": "verification_required"
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing or invalid input |
| 409 | `EMAIL_ALREADY_EXISTS` | Email conflicts with an existing account |
| 429 | `OTP_RATE_LIMITED` | Registration/verification delivery is rate-limited |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Validate the name, email, optional phone and password.
2. Enforce email uniqueness.
3. Hash the password using Django's password hasher before storing it.
4. Ignore/reject client-supplied `role`, `is_active` and `email_verified` fields.
5. Set `role = customer`, `is_active = true` and `email_verified = false` on the backend.
6. Create an `auth_otp` challenge with purpose `email_verification`.
7. Send the raw OTP to the customer's email; do not return it in the API response.

**Database mapping:** `users`, `auth_otp`.

### 5.2 Verify registration email

**Method and path:** `POST /auth/email/verify/`  
**Access:** Public; possession of the OTP is the verification proof.  
**Purpose:** Verify the email address and consume the verification challenge.

**Request body**

```json
{
  "email": "alex@example.com",
  "otp": "482913"
}
```

**Success — `200 OK`**

```json
{
  "message": "Email verified successfully.",
  "email_verified": true
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `OTP_INVALID` | Submitted OTP does not match the active challenge |
| 400 | `OTP_EXPIRED` | Challenge has expired |
| 400 | `OTP_UNAVAILABLE` | Challenge is already used, revoked or otherwise invalid |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | Challenge/account verification limit reached |
| 429 | `TOO_MANY_REQUESTS` | Account/IP throttle reached |

**Business rules**

1. Find the account and an active challenge with purpose `email_verification`.
2. Validate the OTP digest, expiry, `used_at`, `revoked_at` and attempt/rate limits.
3. On a wrong OTP, increment `attempt_count`; after the per-challenge limit, revoke the challenge.
4. An expired OTP is rejected; expiry alone does not count as an incorrect guess.
5. On success, set `users.email_verified = true` and set `auth_otp.used_at`.
6. A challenge is single-use and cannot be reused.
7. Do not change `email_verified` on any failed attempt.

**Database mapping:** `users`, `auth_otp`.

### 5.3 Resend registration OTP

**Method and path:** `POST /auth/email/verify/resend/`  
**Access:** Public.  
**Purpose:** Issue a replacement email-verification OTP when the account is eligible.

**Request body**

```json
{
  "email": "alex@example.com"
}
```

**Success — `200 OK`**

```json
{
  "message": "If the account needs verification, a new code has been sent."
}
```

Return the same generic response for unknown, already-verified or otherwise ineligible email addresses so the endpoint does not reveal account existence or verification state.

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid email format |
| 429 | `OTP_RATE_LIMITED` | Resend cooldown or rate limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only eligible accounts receive a registration OTP.
2. Revoke the previous active `email_verification` challenge before creating a replacement.
3. Create the replacement challenge with `attempt_count = 0` and a fresh expiry.
4. Apply the resend cooldown and account/IP rate limits.
5. Do not reset cumulative account/IP abuse controls when resending.
6. Return the same public response regardless of whether an OTP was actually sent.

**Database mapping:** `users`, `auth_otp`.

### 5.4 Login

**Method and path:** `POST /auth/login/`  
**Access:** Public.  
**Purpose:** Authenticate a customer or administrator and issue JWT tokens.

**Request body**

```json
{
  "email": "alex@example.com",
  "password": "StrongPass@123"
}
```

**Success — `200 OK`**

```json
{
  "access": "<jwt_access_token>",
  "refresh": "<jwt_refresh_token>",
  "user": {
    "id": 12,
    "name": "Alex Thomas",
    "email": "alex@example.com",
    "phone": "+919876543210",
    "role": "customer"
  }
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing or invalid input |
| 401 | `INVALID_CREDENTIALS` | Email/password combination is invalid |
| 403 | `EMAIL_NOT_VERIFIED` | Email verification is incomplete |
| 403 | `ACCOUNT_INACTIVE` | Account is disabled |
| 429 | `LOGIN_RATE_LIMITED` | Login attempt limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Verify the submitted password using Django's password verification.
2. Do not reveal whether the email or password was the incorrect part.
3. Require `email_verified = true` and `is_active = true` before issuing tokens.
4. Admin accounts may log in only if provisioned through the controlled admin process and eligible for login.
5. Never return the password or password hash.
6. Apply login throttling.

**Database mapping:** `users`.

### 5.5 Refresh access token

**Method and path:** `POST /auth/token/refresh/`  
**Access:** Public endpoint; a valid refresh token is required in the request body.  
**Purpose:** Issue a new access token without asking the user to re-enter credentials.

**Request body**

```json
{
  "refresh": "<jwt_refresh_token>"
}
```

**Success — `200 OK`**

```json
{
  "access": "<new_jwt_access_token>"
}
```

**Possible errors:** `400 VALIDATION_ERROR`; `401 TOKEN_INVALID` for an invalid, expired or revoked refresh token; `403 ACCOUNT_INACTIVE` if the associated account is disabled.

**Business rules**

1. Validate the refresh token's signature, expiry and revocation state.
2. Check that the associated account remains active.
3. Do not issue a token for an inactive account.
4. Token rotation/blacklisting policy must be configured consistently in the chosen JWT library.

**Database mapping:** JWT library token records/blacklist if enabled; `users` for account status.

### 5.6 Logout

**Method and path:** `POST /auth/logout/`  
**Access:** Authenticated; requires a valid access token and the current refresh token.  
**Purpose:** Revoke the refresh token for the current session.

**Headers**

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request body**

```json
{
  "refresh": "<jwt_refresh_token>"
}
```

**Success — `200 OK`**

```json
{
  "message": "Logged out successfully."
}
```

**Possible errors:** `400 VALIDATION_ERROR`; `401 TOKEN_INVALID` if access or refresh token is invalid.

**Business rules**

1. Revoke/blacklist the submitted refresh token using the selected JWT library's revocation feature.
2. React clears locally held tokens after successful logout.
3. Refresh-token revocation does not automatically invalidate an already-issued access token. Keep access tokens short-lived, or implement a separate access-token denylist if immediate revocation is required.

**Implementation dependency:** A JWT library with refresh-token blacklist/revocation support must be selected and configured.

### 5.7 Request password reset

**Method and path:** `POST /auth/password/reset/request/`  
**Access:** Public.  
**Purpose:** Start password recovery by sending a reset OTP to an eligible account email.

**Request body**

```json
{
  "email": "alex@example.com"
}
```

**Success — `200 OK`**

```json
{
  "message": "If an account exists for this email, password reset instructions have been sent."
}
```

**Possible errors:** `400 VALIDATION_ERROR`; `429 OTP_RATE_LIMITED`; `500 INTERNAL_ERROR`.

**Business rules**

1. Return the same response whether or not the email exists.
2. For an eligible account, revoke any previous active `password_reset` challenge, generate a new OTP and send it by email.
3. Store only the HMAC digest in `auth_otp.otp_hash`.
4. Use purpose `password_reset`; never accept an email-verification OTP for this operation.
5. Apply expiry, attempt, resend and account/IP rate limits.

**Database mapping:** `users`, `auth_otp`.

### 5.8 Confirm password reset

**Method and path:** `POST /auth/password/reset/confirm/`  
**Access:** Public; a valid password-reset OTP is required.  
**Purpose:** Verify the password-reset challenge and set a new password.

**Request body**

```json
{
  "email": "alex@example.com",
  "otp": "731604",
  "new_password": "MyNewStrongPass@123"
}
```

**Success — `200 OK`**

```json
{
  "message": "Password has been reset successfully. Please log in again."
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid input or new password |
| 400 | `OTP_INVALID` | Submitted OTP is incorrect |
| 400 | `OTP_EXPIRED` | Challenge has expired |
| 400 | `OTP_UNAVAILABLE` | Challenge is used, revoked or invalid |
| 429 | `OTP_ATTEMPTS_EXCEEDED` | Attempt limit reached |
| 429 | `TOO_MANY_REQUESTS` | Account/IP rate limit reached |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Find an active challenge with purpose `password_reset` for the supplied account.
2. Validate OTP digest, expiry, use/revocation state and attempt limits.
3. Validate the new password using the configured Django password validators.
4. Hash the new password using Django's password management and update `users.password`.
5. Mark the challenge `used_at` only after successful verification.
6. Invalidate outstanding refresh tokens after the password reset, according to the configured JWT revocation policy.
7. Perform password update and challenge consumption atomically.
8. Never return the password, password hash or OTP.

**Database mapping:** `users`, `auth_otp`, plus JWT blacklist/revocation storage if enabled.

## 6. Authentication permission summary

| Endpoint | Guest | Customer | Admin |
|---|---:|---:|---:|
| Register | Yes | Yes | Yes (creates a customer only) |
| Verify/resend registration OTP | Yes | Yes | Yes |
| Login | Yes | Yes | Yes |
| Refresh token | Valid refresh token required | Valid refresh token required | Valid refresh token required |
| Password reset | Yes | Yes | Yes |
| Logout | No | Yes | Yes |

## 7. Decisions to confirm before implementation

1. Confirm the `phone` column is present in the saved `users` ERD and decide whether registration requires it or treats it as optional.
2. Confirm OTP policy: six digits, 10-minute expiry, five incorrect attempts, 60-second resend cooldown.
3. Select/configure the JWT package and token lifetimes; enable refresh-token revocation/blacklisting for logout.
4. Select the transactional email provider.
5. Define the cache/throttling configuration for account/IP limits and cumulative OTP abuse protection.
6. Decide whether duplicate registration should explicitly return `409 EMAIL_ALREADY_EXISTS` or use a more generic response to reduce account enumeration.

## 8. Implementation status

This module is a documented contract only. It has not been implemented or tested against a running Django API. The OpenAPI file is a companion machine-readable draft and must be validated with an OpenAPI validator before handoff.


# 9. Public Category API

## 9.1 List categories

**Method and path:** `GET /categories/`  
**Full development URL:** `http://localhost:8000/api/categories/`  
**Access:** Public; no access token required.  
**Purpose:** Return active product categories for navigation and product discovery.

**Query parameters**

| Parameter | Required | Example | Purpose |
|---|---|---|---|
| `search` | No | `search=camera` | Search category names |
| `page` | No | `page=1` | Select a page of results; defaults to 1 |

Example request:

```http
GET /api/categories/?search=camera&page=1
```

**Request body:** None.

**Success — `200 OK`**

```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "name": "Cameras",
      "description": "Digital cameras and mirrorless cameras"
    },
    {
      "id": 2,
      "name": "Camera Accessories",
      "description": "Accessories for photography equipment"
    }
  ]
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `INVALID_PAGE` | Page value is not a valid positive integer |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Public category listing returns only categories where `is_active = true`.
2. Search is applied to category names.
3. Results are paginated using the project's configured page size.
4. The API does not allow guests to create, update or deactivate categories; those operations belong to the Admin API module.
5. The current ERD has no `slug` column, so the public response uses the category `id` and does not invent a slug.

**Database mapping:** `categories` (`id`, `name`, `description`, `is_active`).

**Relationship to products:** Product listing filters can use the category identifier, for example `GET /products/?category=1`. The `products.category_id` foreign key links a product to its category.

**Related Admin operations:** Administrative category listing, detail retrieval, creation, updating/reactivation and soft deactivation are specified in Section 10.


# 10. Admin Category APIs

These endpoints allow administrators to manage product categories. All Admin endpoints require a valid JWT access token and an authenticated user with the `admin` role.

## 10.1 List all categories (Admin)

**Method and path:** `GET /admin/categories/`  
**Full development URL:** `http://localhost:8000/api/admin/categories/`  
**Access:** Admin only.  
**Purpose:** Return active and inactive categories for the Admin category-management screen.

**Headers**

```http
Authorization: Bearer <access_token>
```

**Query parameters**

| Parameter | Required | Example | Purpose |
|---|---|---|---|
| `search` | No | `search=camera` | Search category names |
| `is_active` | No | `is_active=false` | Filter by active state; omitted means include both states |
| `page` | No | `page=1` | Select a page; defaults to 1 |

**Request body:** None.

**Success — `200 OK`**

```json
{
  "count": 2,
  "next": null,
  "previous": null,
  "results": [
    {
      "id": 1,
      "name": "Cameras",
      "description": "Digital cameras and mirrorless cameras.",
      "is_active": true,
      "created_at": "2026-11-23T10:00:00Z",
      "updated_at": "2026-11-23T10:00:00Z"
    },
    {
      "id": 5,
      "name": "Camera Accessories",
      "description": "Accessories for cameras.",
      "is_active": false,
      "created_at": "2026-11-20T10:00:00Z",
      "updated_at": "2026-11-22T10:00:00Z"
    }
  ]
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid page or `is_active` value |
| 401 | `UNAUTHORIZED` | Missing or invalid access token |
| 403 | `PERMISSION_DENIED` | Authenticated user is not an admin |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only administrators can access this endpoint.
2. Return both active and inactive categories by default.
3. If `is_active` is supplied, filter using that boolean value.
4. Search matches category names.
5. Results are paginated.
6. This endpoint does not modify category records.

**Database mapping:** `categories` (`id`, `name`, `description`, `is_active`, `created_at`, `updated_at`).

## 10.2 Create category

**Method and path:** `POST /admin/categories/`  
**Full development URL:** `http://localhost:8000/api/admin/categories/`  
**Access:** Admin only.  
**Purpose:** Create a new product category.

**Headers**

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Request body**

```json
{
  "name": "Mirrorless Cameras",
  "description": "Digital mirrorless cameras and photography equipment."
}
```

**Success — `201 Created`**

```json
{
  "id": 5,
  "name": "Mirrorless Cameras",
  "description": "Digital mirrorless cameras and photography equipment.",
  "is_active": true,
  "created_at": "2026-11-23T10:00:00Z",
  "updated_at": "2026-11-23T10:00:00Z"
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Missing or invalid name/description |
| 401 | `UNAUTHORIZED` | Missing or invalid access token |
| 403 | `PERMISSION_DENIED` | Authenticated user is not an admin |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only administrators can create categories.
2. `name` is required and limited to 100 characters.
3. `description` is required because the current ERD marks it `NOT NULL`.
4. The backend generates `id`, `created_at` and `updated_at`.
5. New categories default to `is_active = true`.
6. The client cannot submit `id`, timestamps or an administrator/user identifier.
7. The current ERD does not mark `categories.name` as unique. Whether duplicate names should be rejected is an open business/database decision; this contract does not assume uniqueness.

**Database mapping:** `categories` (`name`, `description`, `is_active`, `created_at`, `updated_at`).

## 10.3 Retrieve one category (Admin)

**Method and path:** `GET /admin/categories/{category_id}/`  
**Full development URL:** `http://localhost:8000/api/admin/categories/{category_id}/`  
**Access:** Admin only.  
**Purpose:** Retrieve one category, including its active state, for an Admin details or edit screen.

**Path parameters**

| Parameter | Type | Required | Description |
|---|---|---|---|
| `category_id` | Integer | Yes | ID of the category to retrieve |

**Headers**

```http
Authorization: Bearer <access_token>
```

**Request body:** None.

**Success — `200 OK`**

```json
{
  "id": 5,
  "name": "Mirrorless Cameras",
  "description": "Digital mirrorless cameras and photography equipment.",
  "is_active": true,
  "created_at": "2026-11-23T10:00:00Z",
  "updated_at": "2026-11-23T10:00:00Z"
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHORIZED` | Missing or invalid access token |
| 403 | `PERMISSION_DENIED` | Authenticated user is not an admin |
| 404 | `CATEGORY_NOT_FOUND` | No category exists with this ID |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only administrators can access this endpoint.
2. Both active and inactive categories can be retrieved by Admin.
3. The endpoint does not modify the category.

**Database mapping:** `categories` (all fields).

## 10.4 Update or reactivate category

**Method and path:** `PATCH /admin/categories/{category_id}/`  
**Full development URL:** `http://localhost:8000/api/admin/categories/{category_id}/`  
**Access:** Admin only.  
**Purpose:** Partially update a category or reactivate it.

**Path parameters:** `category_id` — integer ID of the category to update.

**Headers**

```http
Authorization: Bearer <access_token>
Content-Type: application/json
```

**Example request body — update description only**

```json
{
  "description": "Professional digital cameras and mirrorless photography equipment."
}
```

**Example request body — reactivate category**

```json
{
  "is_active": true
}
```

At least one editable field must be supplied. Editable fields are `name`, `description` and `is_active`.

**Success — `200 OK`**

```json
{
  "id": 5,
  "name": "Mirrorless Cameras",
  "description": "Professional digital cameras and mirrorless photography equipment.",
  "is_active": true,
  "created_at": "2026-11-23T10:00:00Z",
  "updated_at": "2026-11-23T11:00:00Z"
}
```

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Invalid field value or empty update body |
| 401 | `UNAUTHORIZED` | Missing or invalid access token |
| 403 | `PERMISSION_DENIED` | Authenticated user is not an admin |
| 404 | `CATEGORY_NOT_FOUND` | No category exists with this ID |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only administrators can update categories.
2. The category must exist.
3. Only supplied fields are changed; omitted fields remain unchanged.
4. `is_active = true` reactivates an inactive category.
5. `updated_at` is refreshed by the backend.
6. Updating a category does not automatically change its associated products.
7. The client cannot change the category ID or timestamps.

**Database mapping:** `categories` (`name`, `description`, `is_active`, `updated_at`).

## 10.5 Deactivate category (soft delete)

**Method and path:** `DELETE /admin/categories/{category_id}/`  
**Full development URL:** `http://localhost:8000/api/admin/categories/{category_id}/`  
**Access:** Admin only.  
**Purpose:** Deactivate a category without physically deleting its database record.

**Path parameters:** `category_id` — integer ID of the category to deactivate.

**Headers**

```http
Authorization: Bearer <access_token>
```

**Request body:** None.

**Success — `204 No Content`**

No response body is returned. The backend sets `is_active = false` and refreshes `updated_at`.

**Possible errors**

| Status | Code | Meaning |
|---|---|---|
| 401 | `UNAUTHORIZED` | Missing or invalid access token |
| 403 | `PERMISSION_DENIED` | Authenticated user is not an admin |
| 404 | `CATEGORY_NOT_FOUND` | No category exists with this ID |
| 500 | `INTERNAL_ERROR` | Unexpected server error |

**Business rules**

1. Only administrators can deactivate categories.
2. The category must exist.
3. Set `is_active = false`; do not physically delete the row.
4. Preserve existing product-to-category relationships.
5. Inactive categories are excluded from the public category listing.
6. Inactive categories cannot be assigned to newly created products.
7. Admin can reactivate a category using `PATCH /admin/categories/{category_id}/` with `{"is_active": true}`.
8. Refresh `updated_at` when the category is deactivated.

**Database mapping:** `categories` (`id`, `is_active`, `updated_at`).

## 10.6 Category data-model notes and open decisions

The current ERD `categories` table contains:

| Field | Type / constraint shown in ERD |
|---|---|
| `id` | INT, primary key, auto-increment |
| `name` | VARCHAR(100), NOT NULL |
| `description` | TEXT, NOT NULL |
| `is_active` | BOOLEAN, NOT NULL, default TRUE |
| `created_at` | TIMESTAMP |
| `updated_at` | TIMESTAMP |

The ERD does not show a `slug` field and does not mark `name` as unique. The API therefore does not expose a category slug. Confirm whether duplicate category names should be allowed before adding a uniqueness constraint or returning a duplicate-name conflict.

Products reference categories through `products.category_id`. Deactivating a category must preserve those existing relationships. The exact public visibility rule for products already assigned to an inactive category will be finalized in the Products API module.

## 10.7 Implementation status

The category endpoints in this section are planning contracts only. They have not been implemented or tested against a running Django API. The OpenAPI companion describes these endpoints and must be formally validated before implementation handoff.
