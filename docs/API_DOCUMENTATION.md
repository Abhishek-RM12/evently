# API Documentation

Base URL (local development): `http://localhost:5000`

All endpoints preserve exact assessment paths (no `/api/v1` prefix) and return a standardized JSON envelope:

- **Success:** `{ "success": true, "data": ..., "message": "...", "meta": ... }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details": [...] } }`

---

## Health

### `GET /health` (Public)
Verifies Express service and MySQL connectivity (`SELECT 1`).
- **`200 OK`:** `{ "success": true, "data": { "status": "ok", "database": "connected", "timestamp": "..." } }`
- **`503 Service Unavailable`:** When MySQL is unreachable (`status: "degraded"`, `database: "disconnected"`).

---

## Authentication (`/api/auth`)

### `POST /api/auth/register` (Public)
Creates a `MEMBER` account (client-supplied roles are ignored) with trimmed lowercase email and `bcryptjs` password hash. Rate-limited to `10 requests / 15 min` per IP in non-test environments (`429 RATE_LIMIT_EXCEEDED`).
- **Request:** `{ "name": "Test User", "email": "test@example.com", "password": "StrongPassword123" }`
- **Validation:** Name `2–120` chars; valid email (`<= 255`); password `8–72` chars containing uppercase, lowercase, and digit.
- **Responses:**
  - `201 Created` → `{ user: { id, name, email, role: "MEMBER", createdAt, updatedAt } }`
  - `400 VALIDATION_ERROR` | `409 EMAIL_ALREADY_EXISTS` | `429 RATE_LIMIT_EXCEEDED`

### `POST /api/auth/login` (Public)
Verifies credentials with `bcryptjs` (constant-time dummy comparison on unknown email) and sets `HttpOnly` `SameSite=Lax` `access_token` and readable `csrf_token` cookies. Rate-limited (`10 / 15 min` per IP).
- **Browser vs. API Transport:**
  - Browser transport (`Origin` header present without `X-Auth-Transport: bearer`, or `X-Auth-Transport: cookie`) receives `{ user, csrfToken }` without exposing the raw JWT in JSON.
  - Non-browser API clients (or `X-Auth-Transport: bearer`) receive `{ user, token, csrfToken }`.
- **Responses:** `200 OK` | `400 VALIDATION_ERROR` | `401 INVALID_CREDENTIALS` | `429 RATE_LIMIT_EXCEEDED`

### `GET /api/auth/me` (Authenticated)
Returns the authenticated user's safe profile reloaded from MySQL (`401 ACCOUNT_NOT_FOUND` if user was deleted), plus `csrfToken` when authenticated via cookie.

### `POST /api/auth/logout` (Session)
Clears `access_token` and `csrf_token` cookies. Rejects malformed non-Bearer `Authorization` headers (`401 INVALID_TOKEN`) and enforces `X-CSRF-Token` validation on cookie sessions (`403 CSRF_TOKEN_INVALID`).

---

## Events (`/api/events`)

### `GET /api/events` (Public; `includePast=true` is `ADMIN` only)
Lists paginated upcoming events (`eventDate >= now` unless `includePast=true` by `ADMIN`), deterministically sorted (`eventDate asc, id asc` default). Public DTOs omit `createdById`.
- **Query Params:** `page` (`>= 1`, default `1`), `limit` (`1–100`, default `10`), `includePast` (`true` | `false`), `sortBy` (`eventDate` | `ticketPrice` | `name` | `createdAt`), `sortOrder` (`asc` | `desc`).
- **Responses:** `200 OK` (`{ data: { events }, meta }`) | `400 VALIDATION_ERROR` | `403 FORBIDDEN` (non-admin requesting `includePast=true`).

### `GET /api/events/search` (Public; `includePast=true` is `ADMIN` only)
Searches and filters upcoming events across name, venue, category, date/date range, and price range. Registered before `/:id`.
- **Query Params:** `q`, `name`, `venue`, `category`, `date` (`YYYY-MM-DD`), `dateFrom`, `dateTo`, `minPrice`, `maxPrice`, `includePast`, `page`, `limit`, `sortBy`, `sortOrder`.
- **Validation:** Rejects `minPrice > maxPrice` and `dateFrom > dateTo` with `400 VALIDATION_ERROR`.

### `GET /api/events/:id` (Public)
Returns single event by UUID without `createdById` (`400 VALIDATION_ERROR` for invalid UUID, `404 EVENT_NOT_FOUND` if missing).

### `POST /api/events` (`ADMIN` only)
Creates a future event (`eventDate > now`), normalizing `eventCode` to uppercase and assigning `createdById` from `req.user.id`.
- **Request:** `{ eventCode, name, venue, category, eventDate, ticketPrice, totalSeats, description?, availableSeats? }`
  - `ticketPrice`: finite `>= 0`, `<= 99999999.99`, max 2 decimal places.
  - `totalSeats`: integer `1..2147483647`.
- **Responses:** `201 Created` | `400 VALIDATION_ERROR` | `400 PAST_EVENT_DATE` | `401` | `403` | `409 EVENT_CODE_ALREADY_EXISTS`

### `PUT /api/events/:id` (`ADMIN` only)
Transactionally locks event row (`FOR UPDATE`), updates fields, recalculates `availableSeats` while preserving already-booked seats (`bookedSeats = oldTotalSeats - oldAvailableSeats`), and rejects direct `availableSeats` overrides (`strict()` Zod object).
- **Responses:** `200 OK` | `400 VALIDATION_ERROR` | `400 INVALID_SEAT_CONFIGURATION` | `400 PAST_EVENT_DATE` | `404 EVENT_NOT_FOUND` | `409 EVENT_CODE_ALREADY_EXISTS`

### `POST /api/events/:id/add-seats` (`ADMIN` only)
Transactionally locks event row (`FOR UPDATE`) and increments both `totalSeats` and `availableSeats` by `seats`, preserving booked seat count and preventing 32-bit `INT` overflow.
- **Request:** `{ "seats": 50 }` (`1..1,000,000`)
- **Responses:** `200 OK` | `400 VALIDATION_ERROR` | `400 INVALID_SEAT_CONFIGURATION` | `401` | `403` | `404 EVENT_NOT_FOUND`

### `DELETE /api/events/:id` (`ADMIN` only)
Deletes an event only when zero booking records reference it (`ON DELETE RESTRICT` + explicit count check).
- **Responses:** `200 OK` | `401` | `403` | `404 EVENT_NOT_FOUND` | `409 EVENT_HAS_BOOKINGS`

---

## Bookings (`/api/events/:id/book` & `/api/bookings`)

### `POST /api/events/:id/book` (`MEMBER` only)
Acquires `SELECT ... FOR UPDATE` on the event row inside a MySQL transaction, validates event start time (`eventDate > now`), validates `availableSeats >= tickets`, verifies integer-cent total does not exceed `DECIMAL(12, 2)` max (`9,999,999,999.99`), atomically decrements seats, and inserts a `CONFIRMED` booking storing `unitPriceSnapshot` and `totalAmount`.
- **Request:** `{ "tickets": 2 }` (`1..100,000` whole number)
- **Responses:** `201 Created` (`{ data: { booking } }`) | `400 VALIDATION_ERROR` | `400 BOOKING_AMOUNT_OVERFLOW` | `401` | `403` | `404 EVENT_NOT_FOUND` | `409 EVENT_ALREADY_STARTED` | `409 INSUFFICIENT_SEATS`

### `GET /api/bookings/me` (`MEMBER` only)
Returns paginated booking history (both `CONFIRMED` and `CANCELLED`) strictly scoped to `req.user.id`, sorted deterministically newest-first (`bookedAt desc, createdAt desc, id desc`) with embedded event summary.
- **Query Params:** `page` (`>= 1`), `limit` (`1–100`), optional `status` (`CONFIRMED` | `CANCELLED`).

### `POST /api/bookings/:id/cancel` (Booking Owner only)
Transactionally locks the event row first and the booking row second (`FOR UPDATE`), verifies ownership (`booking.userId === req.user.id`), confirms `status === 'CONFIRMED'` and `eventDate > now`, atomically restores seats, and marks booking `CANCELLED` with `cancelledAt`.
- **Responses:** `200 OK` | `400 VALIDATION_ERROR` | `401` | `403 FORBIDDEN` | `404 BOOKING_NOT_FOUND` | `409 BOOKING_ALREADY_CANCELLED` | `409 EVENT_ALREADY_STARTED`
