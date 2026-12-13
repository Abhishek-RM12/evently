# Evently — Full-Stack Event Ticket Booking Platform

A full-stack, transaction-safe Event Ticket Booking Platform built using Node.js, Express, Prisma ORM, MySQL 8.0, React, Vite, and Tailwind CSS.

> **Status:** Complete and verified — backend (`16` suites / `101` tests), frontend (`7` files / `53` tests), Vite production build, MySQL 8.0 persistence & InnoDB concurrency, live application screenshots (`screenshots/01..12*.png`), technical documentation, and redacted prompt exports are all verified.

---

## 1. Project Overview & Problem Statement

Event ticketing platforms must prevent overselling under concurrent checkout demand, preserve historical pricing even if event prices change later, enforce strict ownership and role-based access rules, and protect ticket inventory integrity when bookings are cancelled.

**Evently** solves this with:
- A modular **Node.js / Express** REST API layered cleanly (`Routes → Middleware → Controllers → Services → Repositories → Prisma`).
- A persistent **MySQL 8.0** database enforcing foreign-key history preservation (`ON DELETE RESTRICT`) and `CHECK` constraints alongside InnoDB row-level `SELECT ... FOR UPDATE` transactions.
- A light-theme, responsive, accessible **React + Vite + Tailwind CSS** web application secured via `HttpOnly` JWT cookies and CSRF protection.

---

## 2. Main Features

- **Authentication & Role-Based Access Control:** Registration (`MEMBER` default), login, session inspection (`/api/auth/me`), logout, `bcryptjs` hashing, `HS256` JWTs (`issuer`/`audience` verified), rate limiting, and `ADMIN` vs `MEMBER` route protection.
- **Event Management (`ADMIN`):** Create future events with unique normalized uppercase `eventCode`, update event details (recalculating `availableSeats` while preserving already-booked seats), delete unbooked events (`409 EVENT_HAS_BOOKINGS` when bookings exist), and add seats atomically (`POST /api/events/:id/add-seats`).
- **Event Discovery & Filtering (Public / Member):** Browse upcoming events, search (`q`, `name`, `venue`, `category`), filter by category, exact date, UTC date range (`dateFrom`–`dateTo`), and price range (`minPrice`–`maxPrice`), sort deterministically, and paginate (`includePast=true` restricted to `ADMIN`).
- **Ticket Booking (`MEMBER`):** Interactive ticket selector (`1..availableSeats`), booking confirmation preview, server-authoritative unit price snapshot and integer-cent total calculation, and `INSUFFICIENT_SEATS` availability recovery.
- **Booking History & Cancellation (`MEMBER` / Owner):** Paginated booking history retaining both `CONFIRMED` and `CANCELLED` bookings (`newest-first`), ownership verification (`403 FORBIDDEN`), pre-start cancellation validation, and atomic single-execution seat restoration.
- **Frontend Resilience & Accessibility:** Cross-user TanStack Query cache isolation on account switching, shared accessible modal dialogs (`Escape`, `Tab`/`Shift+Tab` trap, focus restoration), responsive layouts (`390px`, `768px`, `1366px`, `1440px`), and `>= 44px` touch targets below `1024px`.

---

## 3. Technology Stack

- **Frontend:** React 18, Vite 7, JavaScript, Tailwind CSS 3, React Router v6, TanStack Query v5, React Hook Form, Zod, Axios, Lucide React
- **Backend:** Node.js (`>= 20`), Express 4, JavaScript, `jsonwebtoken`, `bcryptjs`, Zod, Helmet, CORS, `express-rate-limit`, Morgan, `cookie`
- **Database:** MySQL 8.0 (Docker Compose with UTC timezone & persistent named volume) + Prisma ORM (`@prisma/client` v6)
- **Testing:** Jest & Supertest against real isolated MySQL `event_booking_test` (Backend); Vitest & React Testing Library + jsdom (Frontend)
- **Monorepo:** npm workspaces (`apps/*`)

---

## 4. System Architecture

- **Backend Request Lifecycle:** `RequestId` → `Helmet` → `CORS` → `RateLimiter` → `JSON parser (100kb)` → `Morgan` → `Routes` → `authenticate / authorizeRoles` → `Zod validateRequest` → `Controller` → `Service` → `Repository` → `MySQL 8.0`.
- **Browser vs. API Auth Transport:** Browser sessions use `HttpOnly` `SameSite=Lax` cookies (`access_token`) paired with `X-CSRF-Token` validation (`crypto.timingSafeEqual`) without returning raw JWTs in JSON bodies or storing tokens in `localStorage`. CLI/Supertest clients use `Authorization: Bearer <token>`.
- **Frontend State & Isolation:** Protected routes enforce role access (`MEMBER`, `ADMIN`); `AuthContext` clears user-scoped query caches (`['my-bookings']`, `['admin-events']`) and bumps session epochs on `login`/`logout` so rapid account switches never expose stale data.

See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) for complete architectural details.

---

## 5. Repository Structure

```text
.
├── apps/
│   ├── backend/
│   │   ├── prisma/              # schema.prisma & 3 SQL migrations
│   │   ├── src/
│   │   │   ├── config/          # env validation, CORS, logger, Prisma, test DB guard
│   │   │   ├── middlewares/     # authenticate, authorizeRoles, rateLimiters, validate, errorHandler
│   │   │   ├── modules/         # auth, events, bookings, health (routes/controller/service/repo/schema)
│   │   │   ├── routes/          # API router mounting (/auth, /events, /bookings)
│   │   │   ├── scripts/         # seedAdmin.js one-time admin provisioner
│   │   │   ├── utils/           # AppError, apiResponse, asyncHandler, authCookies, jwt
│   │   │   ├── app.js           # Stateless Express app
│   │   │   └── server.js        # Startup DB retry & graceful shutdown
│   │   └── tests/               # Jest + Supertest unit, integration & concurrency suites
│   └── frontend/
│       └── src/
│           ├── components/      # auth, bookings, events, common & ui (incl. ModalDialog)
│           ├── context/         # AuthContext (cookie hydration & session query isolation)
│           ├── layouts/         # MainLayout (desktop nav + mobile/tablet nav drawer)
│           ├── lib/             # apiClient, authApi, eventsApi, bookingsApi, queryClient
│           ├── pages/           # Home, Events, EventDetail, MyBookings, AdminDashboard, Login, Register
│           ├── utils/           # currency & date formatters
│           └── __tests__/       # Vitest + React Testing Library suites
├── docker/mysql/init.sql        # Initializes isolated event_booking_test schema & grants
├── docs/                        # Architecture, Schema, API, Testing, AI Usage & Checklist
├── prompts/                     # Chronological redacted AI conversation history exports
├── screenshots/                 # Live browser screenshots (01-login.png through 12-mobile-view.png)
├── docker-compose.yml           # Persistent MySQL 8.0 (+00:00 UTC) + healthcheck
├── .env.example                 # Docker Compose MySQL environment template
└── package.json                 # npm workspace scripts
```

---

## 6. Prerequisites

- **Node.js** `>= 20.0.0` (verified on `v22.17.1`)
- **npm** `>= 10.0.0` (verified on `10.9.2`)
- **Docker** & **Docker Compose** (provides persistent MySQL 8.0 without local MySQL installation)
- **Git**

---

## 7. Environment Setup

1. Install workspace dependencies from the repository root:
   ```bash
   npm install
   ```

2. Create local environment files from templates (never commit `.env` or `.env.test` files):
   - Copy `.env.example` → `.env` at repository root and set strong values for `MYSQL_ROOT_PASSWORD` and `MYSQL_PASSWORD`.
   - Copy `apps/backend/.env.example` → `apps/backend/.env`, aligning `DATABASE_URL` credentials and setting a 32+ character `JWT_SECRET`.
   - Copy `apps/backend/.env.test.example` → `apps/backend/.env.test` pointing to `event_booking_test`.
   - Copy `apps/frontend/.env.example` → `apps/frontend/.env`.

### Environment Variable Reference

| File | Variable | Purpose |
| :--- | :--- | :--- |
| Root `.env` | `MYSQL_PORT`, `MYSQL_ROOT_PASSWORD`, `MYSQL_DATABASE`, `MYSQL_USER`, `MYSQL_PASSWORD` | Docker Compose MySQL container port (`3307`), credentials, and default dev DB (`event_booking_dev`). |
| `apps/backend/.env` | `NODE_ENV`, `PORT` | Runtime mode and HTTP listen port (`5000`). |
| `apps/backend/.env` | `DATABASE_URL`, `DB_CONNECT_MAX_RETRIES`, `DB_CONNECT_RETRY_DELAY_MS` | MySQL connection string and startup retry configuration. |
| `apps/backend/.env` | `JWT_SECRET`, `JWT_EXPIRES_IN`, `JWT_ISSUER`, `JWT_AUDIENCE` | HS256 JWT signing secret (`>= 32` chars), lifetime (`1d`), issuer, and audience. |
| `apps/backend/.env` | `BCRYPT_SALT_ROUNDS`, `CORS_ORIGIN` | Password hashing cost (`12` dev / `4` test) and allowed frontend origins (`http://localhost:5173`). |
| `apps/backend/.env.test` | `DATABASE_URL` | Isolated test schema (`event_booking_test`, enforced by `testDatabaseGuard.js`). |
| `apps/frontend/.env` | `VITE_API_BASE_URL` | Backend base URL (`http://localhost:5000`). |

---

## 8. MySQL Docker Setup

Ensure Docker Desktop is running, then start and inspect the persistent MySQL 8.0 container:

```bash
# Start MySQL container in detached mode (configured for UTC +00:00)
docker compose up -d

# Verify healthy status on host port 3307 -> container port 3306
docker compose ps
docker compose logs -f mysql

# Stop container while preserving persistent volume (mysql_data)
docker compose down

# Stop container and remove volume (destructive local reset)
docker compose down -v
```

---

## 9. Database Migration, Admin Setup & Optional Demo Seeding

Once `docker compose ps` reports MySQL `healthy`:

```bash
# Generate Prisma Client & validate schema
npm run prisma:generate
npm run prisma:validate

# Apply committed migrations to development database (event_booking_dev)
npm --workspace=apps/backend run prisma:migrate:deploy

# Apply committed migrations to isolated test database (event_booking_test)
npm --workspace=apps/backend run prisma:migrate:test

# Inspect migration status on both databases
npm --workspace=apps/backend run prisma:migrate:status
npm --workspace=apps/backend run prisma:migrate:status:test
```

> **Note:** Prisma migrations create an **empty database** (`0` users and `0` upcoming events). Public registration (`/register`) creates `MEMBER` accounts, while events can only be created or owned by an `ADMIN`.

### Step 1: Seed Initial Admin Account (Operator-Provided Credentials)

Provision an `ADMIN` user via environment variables (no credentials are hardcoded; requires `ALLOW_ADMIN_SEED=true` if `NODE_ENV=production`; refuses to promote an existing `MEMBER`):

```powershell
# PowerShell example
$env:ADMIN_NAME="Platform Admin"
$env:ADMIN_EMAIL="admin@example.com"
$env:ADMIN_PASSWORD="StrongAdminPassword123!"
npm run seed:admin
```

### Step 2: Seed Optional Development Demo Events (Development-Only)

For local evaluation and first-run browsing, you can optionally populate **7 realistic upcoming events** across `Conference`, `Technology`, `Design`, `Music`, and `Workshop`:

```bash
npm run seed:demo
```

- **Admin ownership required first:** `seed:demo` assigns events to an existing `ADMIN` account created via Step 1 (or creates one if `ADMIN_NAME`, `ADMIN_EMAIL`, and `ADMIN_PASSWORD` are supplied in the environment). Without an `ADMIN`, the command stops with setup instructions.
- **Idempotent & non-destructive:** Re-running `npm run seed:demo` skips existing `DEMO-*` codes and never overwrites admin-edited or user-created events.
- **Development-only safety:** Strictly refused when `NODE_ENV=production` or `NODE_ENV=test`, and not needed in production deployments.

---

## 10. Running Backend, Frontend & Production Build

- **Start Backend API (`http://localhost:5000`):**
  ```bash
  npm run dev:backend      # nodemon watch mode
  # or
  npm run start:backend    # production node entry point
  ```
- **Start Frontend Dev Server (`http://localhost:5173`):**
  ```bash
  npm run dev:frontend
  ```
- **Build Frontend Production Bundle (`apps/frontend/dist`):**
  ```bash
  npm run build:frontend
  ```

---

## 11. Test Execution Commands & Verified Results

- **Run Backend Suite (Jest + Supertest against real MySQL `event_booking_test`):**
  ```bash
  npm run test:backend
  ```
  Verified output: **16 suites passed, 101 tests passed, 0 failed** (includes 5 InnoDB concurrency tests, demo-seed idempotency/guard tests, and database constraint checks).

- **Run Frontend Suite (Vitest + React Testing Library, `apiClient` mocked at HTTP boundary):**
  ```bash
  npm run test:frontend
  ```
  Verified output: **7 test files passed, 53 tests passed, 0 failed** (`46` component/filter/auth tests + `7` modal accessibility/responsive tests).

- **Run All Workspace Tests:**
  ```bash
  npm test
  ```

- **Production Build (`npm run build:frontend`):**
  Verified output: `vite build` transformed `1744 modules` and produced `dist/index.html`, CSS, and JS bundles cleanly with exit code `0`.

---

## 12. API Endpoint Summary

| Method | Path | Access | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Express + MySQL connectivity check (`200` / `503`). |
| `POST` | `/api/auth/register` | Public | Register `MEMBER` user; normalized email, `bcryptjs` hash, rate-limited. |
| `POST` | `/api/auth/login` | Public | Authenticate credentials; sets `HttpOnly` JWT & CSRF cookies; rate-limited. |
| `GET` | `/api/auth/me` | Authenticated | Reload current safe user profile from MySQL + CSRF token. |
| `POST` | `/api/auth/logout` | Session | Clear auth cookies (CSRF enforced on cookie sessions). |
| `GET` | `/api/events` | Public (`includePast=true` Admin only) | Paginated, sorted upcoming events (`createdById` omitted). |
| `GET` | `/api/events/search` | Public (`includePast=true` Admin only) | Search & filter by `q`, `name`, `venue`, `category`, `date`, `dateFrom`, `dateTo`, `minPrice`, `maxPrice`. |
| `GET` | `/api/events/:id` | Public | Event detail by UUID (`404 EVENT_NOT_FOUND` if missing). |
| `POST` | `/api/events` | `ADMIN` | Create future event with unique uppercase `eventCode`. |
| `PUT` | `/api/events/:id` | `ADMIN` | Lock event row, update details, preserve booked-seat delta; blocks `availableSeats` override. |
| `POST` | `/api/events/:id/add-seats` | `ADMIN` | Lock event row and atomically increment `totalSeats` and `availableSeats`. |
| `DELETE` | `/api/events/:id` | `ADMIN` | Delete event when no bookings exist (`409 EVENT_HAS_BOOKINGS`). |
| `POST` | `/api/events/:id/book` | `MEMBER` | Lock event row, book multiple tickets atomically with price snapshot (`201`). |
| `GET` | `/api/bookings/me` | `MEMBER` | Paginated booking history (`CONFIRMED` & `CANCELLED`), newest first. |
| `POST` | `/api/bookings/:id/cancel` | Owner | Lock event then booking, verify `CONFIRMED` & pre-start, restore seats atomically. |

---

## 13. Business Rules, Roles & Concurrency Protection

- **Roles:** Only `ADMIN` can create/update/delete events, add seats, or query `includePast=true`; only `MEMBER` can book tickets or access `/api/bookings/me`; only the booking owner (`booking.userId === req.user.id`) can cancel a booking.
- **Booking & Pricing Invariants:** Ticket quantity must be an integer `>= 1`; past/started events cannot be booked (`409 EVENT_ALREADY_STARTED`); `unitPriceSnapshot` is read from the locked DB event row inside the transaction; integer-cent arithmetic validates `totalAmount <= 9,999,999,999.99` (`DECIMAL(12,2)` ceiling, rejecting overflow cleanly with `400 BOOKING_AMOUNT_OVERFLOW`).
- **Cancellation Rules:** Rejected if booking is missing (`404`), owned by another user (`403`), already `CANCELLED` (`409 BOOKING_ALREADY_CANCELLED`), or at/after `eventDate` (`409 EVENT_ALREADY_STARTED`). Cancelled bookings remain persisted for audit history.
- **Concurrency Safety:** `updateEvent`, `addSeats`, `bookTickets`, and `cancelBooking` all run in MySQL InnoDB transactions locking `events` first (`SELECT ... FOR UPDATE`), with `cancelBooking` locking `bookings` second. Conditional updates (`available_seats >= quantity`, `available_seats + quantity <= total_seats`) plus MySQL `CHECK` constraints guarantee zero overselling, zero double cancellation, and deadlock-free serialization.

---

## Screenshots

Captured from the live running stack (`npm run start:backend` + `npm run dev:frontend` + MySQL 8.0) using synthetic demo data across desktop (`1440×900`) and mobile (`390×844`) viewports. See [`screenshots/README.md`](./screenshots/README.md) for the complete `12`-screen index.

### Upcoming Events & Combined Filters (`1440×900`)
![Upcoming Events and Combined Filters](./screenshots/04-events-search-filter.png)

### Ticket Booking & Confirmation Receipt (`1440×900`)
![Event Detail Booking Panel](./screenshots/05-event-detail-booking.png)
![Booking Confirmation Receipt](./screenshots/06-booking-confirmation.png)

### Booking History & Cancellation (`1440×900`)
![My Bookings History](./screenshots/07-my-bookings.png)
![Cancel Booking Modal](./screenshots/08-booking-cancellation.png)

### Admin Console & Seat Management (`1440×900`)
![Admin Event Management Dashboard](./screenshots/09-admin-dashboard.png)
![Admin Add Seats Modal](./screenshots/11-admin-add-seats.png)

### Mobile Responsive Catalog (`390×844`)
![Mobile Responsive Events Catalog](./screenshots/12-mobile-view.png)

---

## My AI Usage

This project was developed in disciplined TDD stages with **Google Antigravity** powered by **Gemini 4 Hydrogen (High)** (`gemini-4-hydrogen-high`), alongside the **Google Antigravity Browser Subagent** (`flash` model) for live multi-viewport UI verification and screenshot capture.

- **How AI Was Used:**
  - Scaffolded the npm workspace monorepo, Docker Compose MySQL 8.0 setup, Prisma migrations (`CHECK` + `ON DELETE RESTRICT`), Express middleware pipeline, and React + Vite light-theme layout.
  - Followed **RED → GREEN → REFACTOR** TDD across authentication (`register`, `login`, `me`, `logout`, `HttpOnly` + CSRF cookies), event management (`POST/GET/PUT/DELETE`), transactional ticket booking (`book`, `add-seats`, `my-bookings`, `cancel`), and 5 real MySQL concurrency tests (`Promise.all` + `SELECT ... FOR UPDATE`).
  - Conducted structured read-only engineering audits (Phases `1.1`, `2.1`, and `4`) to identify defects and isolate fixes into gated remediation stages (`2A–2E`), plus technical documentation and transcript extraction.
- **Impact on Development:**
  - **Accelerated delivery & test depth:** Enabled systematic edge-case and InnoDB race-condition coverage (`101` Jest integration/unit tests + `53` Vitest UI/accessibility tests) while keeping security and verification rigorous.
  - **Importance of human oversight & audit gates:** Developer checkpoints and read-only audits caught subtle issues early—removing unrequested `/api/v1` prefixes, enforcing `includePast=true` admin restriction, fixing TanStack Query cross-user cache isolation (`AUD-M1`), preventing `DECIMAL(12,2)` booking overflow (`AUD-L1`), correcting weak test assertions (`AUD-L2`), and hardening modal focus traps and mobile touch targets (`AUD-L3`/`AUD-L4`). Every change was reviewed and verified against live MySQL and browser tests.

Supporting artifacts:
- Detailed AI Usage Log: [`docs/MY_AI_USAGE.md`](./docs/MY_AI_USAGE.md)
- Redacted Prompt & Conversation History: [`prompts/README.md`](./prompts/README.md)
- Additional Architecture, Schema, API, Testing & Compliance Docs: [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md), [`docs/DATABASE_SCHEMA.md`](./docs/DATABASE_SCHEMA.md), [`docs/API_DOCUMENTATION.md`](./docs/API_DOCUMENTATION.md), [`docs/TESTING_STRATEGY.md`](./docs/TESTING_STRATEGY.md), [`docs/SUBMISSION_CHECKLIST.md`](./docs/SUBMISSION_CHECKLIST.md)

---

## 14. Known Limitations

- **Frontend Unit Test Mocking Boundary:** Vitest suites mock `apiClient` at the HTTP boundary; true end-to-end persistence and API integration are verified separately via the live MySQL Jest/Supertest suite (`101` tests) and live Chromium workflows.
- **Native Markdown Export Format:** Google Antigravity stores sessions in internal JSONL rather than a one-click markdown export button, so `prompts/01..05*.md` contain verbatim redacted user prompts and assistant responses extracted directly from `transcript_full.jsonl` up through Final Submission Preparation.
