# Database Schema Design

## Overview

Persistence runs on **MySQL 8.0** (configured in UTC via `--default-time-zone=+00:00`) using **Prisma ORM migrations** (`0001_init`, `0002_role_member_enum`, `0003_events_total_seats_positive`).

All primary keys are `UUID` strings (`CHAR(36)`).

---

## Models

### 1. `users` (`User`)

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `CHAR(36)` | `PRIMARY KEY` | UUID |
| `name` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `email` | `VARCHAR(255)` | `NOT NULL`, `UNIQUE` | Normalized lowercase login email |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | `bcryptjs` hash (`BCRYPT_SALT_ROUNDS`) |
| `role` | `ENUM('MEMBER','ADMIN')` | `NOT NULL`, `DEFAULT 'MEMBER'` | Migrated safely in `0002_role_member_enum` |
| `created_at` | `DATETIME(3)` | `NOT NULL`, `DEFAULT CURRENT_TIMESTAMP(3)` | UTC timestamp |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | UTC timestamp |

**Indexes:** `users_email_key` (unique), `users_role_idx`.

---

### 2. `events` (`Event`)

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `CHAR(36)` | `PRIMARY KEY` | UUID |
| `event_code` | `VARCHAR(64)` | `NOT NULL`, `UNIQUE` | Uppercase normalized business code |
| `name` | `VARCHAR(200)` | `NOT NULL` | Event title |
| `description` | `TEXT` | `NULL` | Optional event summary |
| `venue` | `VARCHAR(200)` | `NOT NULL` | Venue name/location |
| `category` | `VARCHAR(100)` | `NOT NULL` | Event category |
| `event_date` | `DATETIME(3)` | `NOT NULL` | Scheduled event start (UTC) |
| `ticket_price` | `DECIMAL(10, 2)` | `NOT NULL` | Exact monetary decimal |
| `total_seats` | `INTEGER` | `NOT NULL` | Signed 32-bit `INT` capacity (`1..2147483647`) |
| `available_seats` | `INTEGER` | `NOT NULL` | Remaining bookable seats |
| `created_by_id` | `CHAR(36)` | `NOT NULL`, `FK → users(id)` | `ON DELETE RESTRICT` |
| `created_at` | `DATETIME(3)` | `NOT NULL` | UTC timestamp |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | UTC timestamp |

**Database CHECK Constraints:**
- `chk_events_ticket_price_non_negative`: `ticket_price >= 0`
- `chk_events_total_seats_positive`: `total_seats >= 1` *(tightened in migration `0003_events_total_seats_positive`)*
- `chk_events_available_seats_non_negative`: `available_seats >= 0`
- `chk_events_available_lte_total_seats`: `available_seats <= total_seats`

**Indexes:** `events_event_code_key` (unique), `events_event_date_idx`, `events_category_idx`, `events_venue_idx`, `events_ticket_price_idx`, `events_name_idx`, `events_created_by_id_idx`.

---

### 3. `bookings` (`Booking`)

| Column | Type | Constraints | Notes |
| :--- | :--- | :--- | :--- |
| `id` | `CHAR(36)` | `PRIMARY KEY` | UUID |
| `user_id` | `CHAR(36)` | `NOT NULL`, `FK → users(id)` | `ON DELETE RESTRICT` |
| `event_id` | `CHAR(36)` | `NOT NULL`, `FK → events(id)` | `ON DELETE RESTRICT` |
| `quantity` | `INTEGER` | `NOT NULL` | Whole number ≥ 1 |
| `unit_price_snapshot` | `DECIMAL(10, 2)` | `NOT NULL` | Ticket price captured at booking time |
| `total_amount` | `DECIMAL(12, 2)` | `NOT NULL` | Integer-cent product (`max 9,999,999,999.99`) |
| `status` | `ENUM('CONFIRMED','CANCELLED')` | `NOT NULL`, `DEFAULT 'CONFIRMED'` | Preserves full booking history |
| `booked_at` | `DATETIME(3)` | `NOT NULL` | UTC booking time |
| `cancelled_at` | `DATETIME(3)` | `NULL` | UTC cancellation timestamp |
| `created_at` | `DATETIME(3)` | `NOT NULL` | UTC timestamp |
| `updated_at` | `DATETIME(3)` | `NOT NULL` | UTC timestamp |

**Database CHECK Constraints:**
- `chk_bookings_quantity_positive`: `quantity >= 1`
- `chk_bookings_unit_price_non_negative`: `unit_price_snapshot >= 0`
- `chk_bookings_total_amount_non_negative`: `total_amount >= 0`

**Indexes:** `bookings_user_id_booked_at_idx`, `bookings_event_id_status_idx`.

---

## Integrity & Concurrency Strategy

- **History Preservation:** Both `Booking → User` and `Booking → Event` enforce `ON DELETE RESTRICT`; `DELETE /api/events/:id` returns `409 EVENT_HAS_BOOKINGS` when bookings exist, and cancelled bookings remain stored as `CANCELLED` rows.
- **Consistent Row-Lock Ordering (`Event → Booking`):** All capacity-modifying transactions (`updateEvent`, `addSeats`, `bookTickets`, `cancelBooking`) acquire InnoDB `SELECT ... FOR UPDATE` on `events` **first** (`lockEventByIdForUpdate`), and `cancelBooking` locks `bookings` **second** (`lockBookingByIdForUpdate`). This prevents deadlocks, stale reads, lost updates, overselling, and duplicate seat restoration.
- **Atomic Seat Inventory Updates:** `decrementAvailableSeats` (`available_seats >= quantity`) and `incrementAvailableSeats` (`available_seats + quantity <= total_seats`) run within the same transaction before booking/cancellation commits.
- **Monetary Boundary Protection:** `bookings.service.js` calculates `unitPriceSnapshot` and `totalAmount` using integer-cent string arithmetic and validates against `MAX_BOOKING_TOTAL_CENTS` (`999,999,999,999` cents = `9,999,999,999.99`, the exact ceiling of `DECIMAL(12, 2)`), rejecting overflows cleanly with `400 BOOKING_AMOUNT_OVERFLOW` before any seat deduction.
