# Testing Strategy & Verification Report

## 1. TDD Discipline (RED → GREEN → REFACTOR)

Every domain feature and audit fix followed **RED → GREEN → REFACTOR**:
1. Write failing automated test(s) capturing the requirement or defect first.
2. Execute the suite and capture the failing **RED** output.
3. Implement the minimum required production code (**GREEN**).
4. Refactor while keeping tests green, then run full backend, frontend, and build regressions.

---

## 2. Backend Test Suite (`apps/backend` — Jest + Supertest + Real MySQL)

- **Isolation Guard:** [tests/setup.js](../apps/backend/tests/setup.js) loads `.env.test` with `override: true`, and [testDatabaseGuard.js](../apps/backend/src/config/testDatabaseGuard.js) verifies `DATABASE_URL` targets `event_booking_test` (never `event_booking_dev`).
- **Execution Mode:** `cross-env NODE_ENV=test jest --runInBand` against real Docker MySQL 8.0 (`event_booking_test`).
- **Verified Suites (`16 suites / 101 tests`):**
  - `tests/unit/testDatabaseGuard.test.js` (`4` tests) — Safe DB target enforcement.
  - `tests/unit/jwt.test.js` (`4` tests) — Duration parser validation (`s/m/h/d/w` & strict failure), `issuer`/`audience`/`HS256` verification.
  - `tests/integration/health.test.js` (`5` tests) — `/health` `200`/`503` (explicit DB health mock), `404 ROUTE_NOT_FOUND`, `400 INVALID_JSON`, `400 VALIDATION_ERROR`.
  - `tests/integration/auth.register.test.js` (`6` tests) — Email normalization, password policy, `bcryptjs` hashing, `409` duplicates, `ADMIN` self-assignment rejection.
  - `tests/integration/auth.login.test.js` (`5` tests) — JWT claims, `HttpOnly` cookie, generic 401 failure, expired JWT rejection.
  - `tests/integration/auth.middleware.test.js` (`11` tests) — Bearer/cookie extraction, deleted user rejection, CSRF checks on cookie mutations, `ADMIN`/`MEMBER` RBAC.
  - `tests/integration/auth.security.test.js` (`9` tests) — CORS disallow `403`, cookie/Bearer JWT response separation, CSRF tampering rejection, malformed logout headers, rate limiter `429`, production seed guard.
  - `tests/integration/events.create.test.js` (`5` tests) — `ADMIN` creation, `409` duplicate code, `AUD-L1` `totalSeats` boundaries (`1` to `2,147,483,647`), RBAC.
  - `tests/integration/events.read.test.js` (`5` tests) — Public upcoming browsing, pagination/sorting, multi-field search (`q`), category/date/price filters.
  - `tests/integration/events.manage.test.js` (`8` tests) — `PUT` booked-seat preservation & `AUD-L1` update bounds, `DELETE` `409 EVENT_HAS_BOOKINGS` restriction, RBAC.
  - `tests/integration/events.hardening.test.js` (`11` tests) — Transactional capacity updates, concurrent admin vs booking seat delta safety, `includePast=true` `403` guard, `chk_events_total_seats_positive` MySQL check, `dateFrom > dateTo` & `minPrice > maxPrice` rejection, public DTO `createdById` omission, `availableSeats` override protection.
  - `tests/integration/events.addSeats.test.js` (`4` tests) — `ADMIN` seat addition, RBAC, overflow rejection, `404`.
  - `tests/integration/bookings.book.test.js` (`7` tests) — Multi-ticket booking, price snapshot preservation, insufficient seats, past event rejection, exact `DECIMAL(12, 2)` `$9,999,999,999.99` ceiling & `400 BOOKING_AMOUNT_OVERFLOW` DB-unchanged check.
  - `tests/integration/bookings.history-cancel.test.js` (`6` tests) — Scoped newest-first pagination (`CONFIRMED` + `CANCELLED`), owner-only cancellation, started-event rejection, `403`/`404`.
  - `tests/integration/bookings.concurrency.test.js` (`5` tests) — Live MySQL InnoDB parallel `Promise.all` tests: last-seat race, partial-capacity race, duplicate cancellation race, concurrent `add-seats` + bookings, and interleaved bookings + cancellations.
  - `tests/integration/seed.demo.test.js` (`6` tests) — Development-only demo seed script (`npm run seed:demo`), `production`/`test` env guards, missing-admin guidance, `ADMIN_*` bootstrap, multi-category seeding, and idempotent preservation of modified/user events.

---

## 3. Frontend Test Suite (`apps/frontend` — Vitest + React Testing Library + jsdom)

- **Mocking Scope:** Component/integration tests spy on `apiClient` methods (`get`, `post`, `put`, `delete`) at the HTTP boundary while exercising real React Router routes, AuthContext, TanStack Query cache lifecycle, React Hook Form + Zod forms, and modals.
- **Verified Suites (`7 files / 53 tests`):**
  - `src/__tests__/App.test.jsx` (`3` tests) — Layout, overview route, 404 fallback, loading/empty/error states.
  - `src/__tests__/Auth.test.jsx` (`11` tests) — Registration, password toggle, login, zero `localStorage` token storage, session hydration, logout cleanup, protected routes.
  - `src/__tests__/AuthCacheIsolation.test.jsx` (`5` tests) — User-scoped query keys, logout/account-switch cache cleanup, in-flight contamination guard, public event cache preservation (`AUD-M1`).
  - `src/__tests__/Events.test.jsx` (`5` tests) — Catalog listing, search, error retry, admin event create/edit/delete workflows.
  - `src/__tests__/EventsFilters.test.jsx` (`6` tests) — `Date From`, `Date To`, `Min Price`, `Max Price`, combined filters, invalid range prevention, pagination reset, clear filters (`AUD-M2`).
  - `src/__tests__/Bookings.test.jsx` (`16` tests) — Quantity validation, booking receipt, `INSUFFICIENT_SEATS` refresh, past/guest/admin restrictions (`AUD-L2`), My Bookings history/pagination/cancellation/errors, `AddSeatsModal`.
  - `src/__tests__/AccessibilityResponsive.test.jsx` (`7` tests) — `Escape` dismissal (idle & busy), focus entry, `Tab`/`Shift+Tab` focus containment, trigger focus restoration across all 4 modals (`AUD-L3`), mobile `<nav>` landmark, touch targets, `h1 → h2` hierarchy, non-wrapping admin table (`AUD-L4`).
