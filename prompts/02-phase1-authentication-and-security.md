# Phase 1 — Authentication, RBAC, Security Audit & Hardening

> Chronological export of authentic user prompts and assistant responses from the development transcript. Personal machine paths, local credentials, and internal tool metadata have been redacted.

---

## User Prompt (Step 276 · 2026-12-13T12:20:10Z)

Phase 1 — Authentication & Role-Based Access Control (TDD)
You are implementing Phase 1 of the existing Incubyte Event Ticket Booking System.
Act as a senior backend engineer. Continue the existing architecture. Do not recreate the project or modify completed infrastructure unnecessarily.
1. Existing verified infrastructure
Frontend: React + Vite + Tailwind CSS.
Backend: Node.js + Express.js (JavaScript).
Database: MySQL 8.0 + Prisma ORM.
Development database: event_booking_dev.
Test database: event_booking_test.
Docker host port: 3307.
Docker container port: 3306.
Authentication: JWT.
Password hashing: bcryptjs.
Backend testing: Jest + Supertest.
Database isolation guard: implemented and verified.
Phase 0, 0.5 and 0.6: completed.
2. Phase 1 objectives
Implement:
A. User Registration
Endpoint: POST /api/auth/register
Request:
{
"name": "Test User",
"email": "[test@example.com](mailto:test@example.com)",
"password": "StrongPassword123"
}
Requirements:
Validate all required fields.
Normalize email addresses.
Validate email format.
Enforce password policy.
Hash passwords using bcryptjs.
Never store plaintext passwords.
Assign the default MEMBER role.
Prevent duplicate email registrations.
Return a safe user response without password hashes.
Return appropriate HTTP status codes.
B. User Login
Endpoint: POST /api/auth/login
Request:
{
"email": "[test@example.com](mailto:test@example.com)",
"password": "StrongPassword123"
}
Requirements:
Validate credentials.
Compare passwords using bcryptjs.
Return a signed JWT.
Include user ID and role in the token claims.
Respect JWT_SECRET and JWT_EXPIRES_IN.
Use generic authentication failure messages.
Never expose password hashes or secrets.
C. JWT Authentication Middleware
Implement reusable authentication middleware.
Requirements:
Extract Bearer tokens.
Verify JWT signatures.
Reject expired or malformed tokens.
Load the authenticated user from the database.
Reject tokens belonging to deleted users.
Attach a safe authenticated user object to the request.
D. Role-Based Access Control
Implement reusable role authorization middleware.
Roles:
ADMIN
MEMBER
Requirements:
Only ADMIN can access admin-protected routes.
MEMBER must not access admin-only functionality.
Unauthenticated requests return 401.
Authenticated but unauthorized requests return 403.
Do not create public admin registration.
Provide a safe mechanism for creating the initial admin account, preferably a documented seed script or protected one-time setup process. Never hardcode production credentials.
3. TDD requirements — Mandatory
Follow genuine RED → GREEN → REFACTOR.
Before implementing each feature:
Write the tests.
Run the tests and demonstrate expected failures.
Implement the minimum code to pass.
Run the tests again.
Refactor without breaking tests.
Create comprehensive tests for:
Registration:
Successful registration.
Missing fields.
Invalid email.
Weak password.
Duplicate email.
Password hashing verification.
Response does not contain password hash.
Login:
Successful login.
Incorrect password.
Unknown email.
Missing credentials.
JWT verification.
Expired token.
Middleware:
Missing token.
Invalid token.
Expired token.
Deleted user.
Valid authenticated user.
RBAC:
ADMIN access.
MEMBER denied from admin route.
Unauthenticated access.
Missing or invalid role.
Include integration tests using Supertest and real test database operations where appropriate.
Do not rely exclusively on mocked database operations.
4. Frontend implementation
Implement polished, responsive authentication screens.
Pages:
/register
/login
Requirements:
Premium, clean, light-theme-only interface.
Responsive desktop, tablet and mobile layouts.
Form validation.
Loading states.
Clear error messages.
Password visibility toggle.
Successful registration redirects to login.
Successful login stores the authentication session securely.
Protected frontend routes.
Role-aware navigation.
Security:
Do not store passwords.
Do not put JWT secrets in frontend code.
Avoid localStorage for authentication tokens; prefer a secure HttpOnly cookie strategy if compatible with the existing architecture.
Configure CORS and cookie settings correctly if cookies are used.
Protect against CSRF where cookie-based authentication requires it.
5. API and architecture
Maintain the existing layered backend structure:
Routes → Controllers → Services → Repositories → Prisma.
Keep:
Validation separate.
Error handling centralized.
Authentication middleware reusable.
Role authorization reusable.
Business logic outside controllers.
Follow existing API response conventions.
6. Restrictions
Do not implement event management or ticket booking yet.
Do not modify completed database infrastructure without justification.
Do not delete or reset databases.
Do not delete Docker volumes.
Do not use in-memory storage as a replacement for MySQL.
Do not hardcode credentials.
Do not create Git commits.
Do not invent an AI co-author identity.
Do not begin Phase 2.
7. Required final report
Provide:
Files created and modified.
API endpoints implemented.
Database changes and migrations, if any.
RED → GREEN → REFACTOR evidence.
Backend test results.
Frontend test results.
Production build results.
Security checks performed.
Manual testing instructions with example requests.
Known limitations and remaining issues.
Stop after Phase 1. Await review before proceeding to Phase 2.

### Assistant Response (Step 293 · 2026-12-13T12:21:14Z)

Validating updated Prisma schema and regenerating Prisma Client.

### Assistant Response (Step 297 · 2026-12-13T12:21:40Z)

Applying the `0002_role_member_enum` migration to `event_booking_dev` and `event_booking_test`.

### Assistant Response (Step 301 · 2026-12-13T12:22:36Z)

Applied `0002_role_member_enum` to both databases; waiting for `prisma migrate status` to finish.

### Assistant Response (Step 310 · 2026-12-13T12:24:04Z)

Running registration integration tests to capture the expected RED failure before implementation.

### Assistant Response (Step 410 · 2026-12-13T12:30:21Z)

Re-running frontend Vitest tests and production build after fixing button-inside-link semantics.

### Assistant Response (Step 415 · 2026-12-13T12:30:57Z)

Running frontend Vitest tests and Vite production build.

### Assistant Response (Step 419 · 2026-12-13T12:31:22Z)

# Phase 1 — Authentication & Role-Based Access Control Report

Phase 1 implementation and verification are complete. No Git commits were created, no secrets were exposed or committed, and Phase 2 has not been started.

---

## 1. Files Created and Modified

### Backend (`apps/backend`)
- **Database Migration & Schema:**
  - Modified: [schema.prisma](file:///<REPO_ROOT>/apps/backend/prisma/schema.prisma) (`Role` enum `MEMBER` | `ADMIN`, default `MEMBER`)
  - Created: [migration.sql](file:///<REPO_ROOT>/apps/backend/prisma/migrations/0002_role_member_enum/migration.sql)
- **Utilities & Middleware:**
  - Created: [jwt.js](file:///<REPO_ROOT>/apps/backend/src/utils/jwt.js)
  - Created: [authCookies.js](file:///<REPO_ROOT>/apps/backend/src/utils/authCookies.js)
  - Created: [authenticate.js](file:///<REPO_ROOT>/apps/backend/src/middlewares/authenticate.js)
  - Created: [authorizeRoles.js](file:///<REPO_ROOT>/apps/backend/src/middlewares/authorizeRoles.js)
  - Modified: [cors.js](file:///<REPO_ROOT>/apps/backend/src/config/cors.js) (added `X-CSRF-Token` to `allowedHeaders`)
- **Auth Module & Seed Script:**
  - Created: [auth.schema.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.schema.js)
  - Created: [auth.repository.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.repository.js)
  - Created: [auth.service.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.service.js)
  - Created: [auth.controller.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.controller.js)
  - Created: [auth.routes.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.routes.js)
  - Created: [seedAdmin.js](file:///<REPO_ROOT>/apps/backend/src/scripts/seedAdmin.js)
  - Modified: [index.js](file:///<REPO_ROOT>/apps/backend/src/routes/index.js) (mounted `/api/auth`)
  - Modified: [apps/backend/package.json](file:///<REPO_ROOT>/apps/backend/package.json) (added `seed:admin` script)
- **Backend Tests:**
  - Created: [dbTestHelper.js](file:///<REPO_ROOT>/apps/backend/tests/helpers/dbTestHelper.js)
  - Created: [auth.register.test.js](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.register.test.js)
  - Created: [auth.login.test.js](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.login.test.js)
  - Created: [auth.middleware.test.js](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.middleware.test.js)

### Frontend (`apps/frontend`)
- **Auth Session & Client:**
  - Modified: [apiClient.js](file:///<REPO_ROOT>/apps/frontend/src/lib/apiClient.js) (`withCredentials: true`, `X-CSRF-Token` attachment; removed `localStorage`/Bearer token reliance)
  - Created: [authApi.js](file:///<REPO_ROOT>/apps/frontend/src/lib/authApi.js)
  - Created: [AuthContext.jsx](file:///<REPO_ROOT>/apps/frontend/src/context/AuthContext.jsx)
- **Components & Pages:**
  - Modified: [Button.jsx](file:///<REPO_ROOT>/apps/frontend/src/components/ui/Button.jsx) (added `getButtonClasses` helper to avoid `<button>` inside `<Link>`)
  - Created: [FormField.jsx](file:///<REPO_ROOT>/apps/frontend/src/components/ui/FormField.jsx) (`FormField` & `PasswordInput` with visibility toggle)
  - Created: [ProtectedRoute.jsx](file:///<REPO_ROOT>/apps/frontend/src/components/auth/ProtectedRoute.jsx)
  - Created: [RegisterPage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/RegisterPage.jsx)
  - Created: [LoginPage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/LoginPage.jsx)
  - Created: [MemberDashboardPage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/MemberDashboardPage.jsx)
  - Created: [AdminDashboardPage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/AdminDashboardPage.jsx)
  - Modified: [MainLayout.jsx](file:///<REPO_ROOT>/apps/frontend/src/layouts/MainLayout.jsx) (role-aware desktop & mobile nav + sign out)
  - Modified: [HomePage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/HomePage.jsx)
  - Modified: [NotFoundPage.jsx](file:///<REPO_ROOT>/apps/frontend/src/pages/NotFoundPage.jsx)
  - Modified: [App.jsx](file:///<REPO_ROOT>/apps/frontend/src/App.jsx)
- **Frontend Tests:**
  - Modified: [App.test.jsx](file:///<REPO_ROOT>/apps/frontend/src/__tests__/App.test.jsx)
  - Created: [Auth.test.jsx](file:///<REPO_ROOT>/apps/frontend/src/__tests__/Auth.test.jsx)

### Documentation
- Modified: [README.md](file:///<REPO_ROOT>/README.md)
- Modified: [DATABASE_SCHEMA.md](file:///<REPO_ROOT>/docs/DATABASE_SCHEMA.md)
- Modified: [API_DOCUMENTATION.md](file:///<REPO_ROOT>/docs/API_DOCUMENTATION.md)

---

## 2. API Endpoints Implemented

- `POST /api/auth/register` — Public registration (Zod validation, email normalization, `bcryptjs` hashing, forced `MEMBER` role, `409 EMAIL_ALREADY_EXISTS` on duplicates, `201` safe user response).
- `POST /api/auth/login` — Credential verification with `bcryptjs`, returns signed HS256 JWT (`sub`, `role`) + `csrfToken`, sets `HttpOnly` `SameSite=Lax` `access_token` cookie and `csrf_token` cookie, returns generic `401 Invalid email or password.` on bad credentials.
- `GET /api/auth/me` — Protected by `authenticate` (Bearer token or `HttpOnly` cookie), verifies user still exists in MySQL, returns safe user profile.
- `POST /api/auth/logout` — Clears `access_token` and `csrf_token` cookies (enforces `X-CSRF-Token` when authenticated via cookie).

---

## 3. Database Changes and Migrations

- Added additive migration [`0002_role_member_enum/migration.sql`](file:///<REPO_ROOT>/apps/backend/prisma/migrations/0002_role_member_enum/migration.sql) altering `users.role` from `ENUM('USER', 'ADMIN')` to `ENUM('MEMBER', 'ADMIN') NOT NULL DEFAULT 'MEMBER'`.
- Applied cleanly to both `event_booking_dev` and `event_booking_test` without resetting or deleting databases/volumes:
  - `prisma:migrate:status` (`event_booking_dev`): `2 migrations found in prisma/migrations`, `Database schema is up to date!`
  - `prisma:migrate:status:test` (`event_booking_test`): `2 migrations found in prisma/migrations`, `Database schema is up to date!`

---

## 4. RED → GREEN → REFACTOR Evidence

1. **Cycle 1 — Registration (`auth.register.test.js`):**
   - **RED:** Ran `tests/integration/auth.register.test.js` first → 6/6 tests failed with `404` (`POST /api/auth/register` unmounted).
   - **GREEN:** Implemented `auth.schema.js`, `auth.repository.js`, `auth.service.js`, `auth.controller.js`, `auth.routes.js` → 6/6 tests passed against live `event_booking_test` MySQL.
2. **Cycle 2 — Login & JWT (`auth.login.test.js`):**
   - **RED:** Ran `tests/integration/auth.login.test.js` first → 5/5 tests failed (`404` on `/api/auth/login`, `Cannot find module '../../src/utils/jwt'`).
   - **GREEN:** Implemented `jwt.js`, `authCookies.js`, `loginUser`, `login` controller & route → 5/5 tests passed against live `event_booking_test` MySQL.
3. **Cycle 3 — Auth & RBAC Middleware (`auth.middleware.test.js`):**
   - **RED:** Ran `tests/integration/auth.middleware.test.js` first → 10/10 tests failed (`Cannot find module '../../src/middlewares/authenticate'`, `404` on `/api/auth/me`).
   - **GREEN:** Implemented `authenticate.js`, `authorizeRoles.js`, `GET /api/auth/me`, `POST /api/auth/logout`, `cors.js` header update, and `seedAdmin.js` → 10/10 tests passed.
   - **REFACTOR:** Extracted `setCsrfCookie` in `authCookies.js` to remove duplicate cookie options in `auth.controller.js`, added edge-case tests for non-Bearer `Authorization` headers and CSRF-protected `POST /api/auth/logout` → all 31/31 backend tests passed.

---

## 5. Backend Test Results

Executed `npm run test:backend` (`cross-env NODE_ENV=test jest --runInBand`):

- **Test Suites:** `5 passed, 5 total`
- **Tests:** `31 passed, 31 total`
  - `tests/integration/auth.register.test.js`: **6/6 passed** (real MySQL `event_booking_test` via Supertest + Prisma)
  - `tests/integration/auth.login.test.js`: **5/5 passed** (real MySQL `event_booking_test` via Supertest + Prisma)
  - `tests/integration/auth.middleware.test.js`: **11/11 passed** (real MySQL `event_booking_test` via Supertest + Prisma, including deleted-user token rejection, cookie session, CSRF enforcement, and `ADMIN`/`MEMBER` RBAC)
  - `tests/integration/health.test.js`: **5/5 passed** (mocks `checkDatabaseHealth` for deterministic 200/503 HTTP/middleware tests)
  - `tests/unit/testDatabaseGuard.test.js`: **4/4 passed** (unit tests for `event_booking_test` DB guard)

---

## 6. Frontend Test Results

Executed `npm run test:frontend` (`vitest run`):

- **Test Files:** `2 passed (2)`
- **Tests:** `11 passed (11)` (with `apiClient` spied/mocked in unit/component tests)
  - `src/__tests__/App.test.jsx`: **3/3 passed** (layout, overview, 404 route, `LoadingState`/`EmptyState`/`ErrorState`)
  - `src/__tests__/Auth.test.jsx`: **8/8 passed** (`/register` validation, password visibility toggle, redirect to `/login`, duplicate email error alert, `/login` password toggle, `localStorage.length === 0` check, unauthenticated redirect from `/dashboard`, `MEMBER` blocked from `/admin`, `ADMIN` access & nav)

---

## 7. Production Build Results

Executed `npm run build:frontend` (`vite build`):

- `vite v7.3.8 building client environment for production...`
- `1729 modules transformed.`
- Built `dist/index.html` (`0.78 kB`), `dist/assets/index-BJUfHcS0.css` (`16.56 kB`), `dist/assets/index-C9qV_UYO.js` (`383.66 kB`) in `6.61s` (`exit code 0`).

---

## 8. Security Checks Performed

- Verified `bcryptjs` password hashing in `users` table (`passwordHash` starts with `$2`, never returned in API JSON responses or attached `req.user`).
- Verified public registration ignores client-supplied `role` and always assigns `MEMBER`.
- Verified login uses constant-time-safe `bcryptjs.compare` fallback (`DUMMY_BCRYPT_HASH`) for unknown emails and identical `401 Invalid email or password.` messages.
- Verified JWT signing/verification enforces `HS256`, `JWT_SECRET`, and `JWT_EXPIRES_IN`, and `authenticate` verifies the user still exists in MySQL on every request.
- Verified frontend stores **zero** tokens or passwords in `localStorage`/`sessionStorage`, uses `withCredentials: true` for `HttpOnly` `SameSite=Lax` cookies, and enforces double-submit `X-CSRF-Token` validation (`crypto.timingSafeEqual`) on cookie-authenticated mutations.
- Verified initial admin seeding (`seedAdmin.js`) requires operator-supplied environment variables (`ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`) with zero hardcoded credentials.

---

## 9. Manual Testing Instructions & Example Requests

1. Start backend & frontend in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```
2. Optional: seed an initial `ADMIN` account (never commit credentials):
   ```powershell
   $env:ADMIN_NAME="Platform Admin"
   $env:ADMIN_EMAIL="admin@evently.local"
   $env:ADMIN_PASSWORD="<REDACTED>"
   npm --workspace=apps/backend run seed:admin
   ```
3. Example API requests (PowerShell / curl):
   ```bash
   # Register a new MEMBER
   curl -X POST http://localhost:5000/api/auth/register \
     -H "Content-Type: application/json" \
     -d '{"name":"Test User","email":"test@example.com","password":"StrongPassword123"}'

   # Login (captures JWT + sets HttpOnly access_token & csrf_token cookies)
   curl -i -X POST http://localhost:5000/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"email":"test@example.com","password":"StrongPassword123"}'

   # Verify authenticated session via Bearer token
   curl http://localhost:5000/api/auth/me \
     -H "Authorization: Bearer <YOUR_JWT_TOKEN>"
   ```
4. Manual UI check: open `http://localhost:5173/register`, create an account, confirm redirect to `/login`, sign in, verify `/dashboard` loads and `/admin` returns `Access denied` for `MEMBER` (and succeeds for a seeded `ADMIN`).

---

## 10. Known Limitations and Remaining Issues

1. **Events & Booking endpoints/UI:** Intentionally not implemented yet (scheduled for Phases 2+); `/dashboard` and `/admin` are Phase 1 protected role-aware shells.
2. **React Router v6 future-flag warnings in Vitest:** `App.test.jsx` and `Auth.test.jsx` emit standard React Router v6 console warnings (`v7_startTransition`, `v7_relativeSplatPath`).
3. **Admin seed script execution test:** `seedAdmin.js` shares the verified `auth.schema.js` Zod validators and Prisma `User` model, and was not executed directly against `event_booking_dev` during automated tests to avoid writing test data to `event_booking_dev`.
4. **Git commit pending:** Still awaiting your explicit confirmation of the AI co-author `Co-authored-by:` trailer before creating any Git commits.

Ready for your review before proceeding to **Phase 2**.

---

## User Prompt (Step 420 · 2026-12-13T12:32:39Z)

# Phase 1.1 — Authentication Security & Migration Audit

Act as a senior application security engineer reviewing the completed Incubyte Event Ticket Booking System.

Perform a READ-ONLY audit of the existing Phase 1 implementation.

Do not recreate files, refactor code, modify database records, change migrations, or implement Phase 2.

## 1. JWT security

Inspect:
- auth.controller.js
- jwt.js
- authenticate.js
- authCookies.js
- apiClient.js
- AuthContext.jsx

Verify:

1. Is the access JWT returned in the login JSON response?
2. Is the JWT exclusively stored in an HttpOnly cookie for browser authentication?
3. Are JWT algorithms explicitly restricted to HS256?
4. Are expiry, issuer and audience validated where configured?
5. Can a user modify their JWT role claim?
6. Does authentication verify that the user still exists?
7. Are deleted or disabled users rejected?

Identify any unnecessary token exposure.

## 2. Cookie and CSRF security

Inspect cookie configuration and middleware.

Verify:
- HttpOnly access cookie.
- Secure flag in production.
- SameSite configuration.
- Appropriate cookie path and expiration.
- CSRF token generation and validation.
- CSRF enforcement on every cookie-authenticated state-changing endpoint.
- Timing-safe comparison.
- Logout clears cookies using matching cookie attributes.
- CORS credentials and allowed origins are correctly configured.

Explain whether the current localhost frontend/backend setup works correctly with credentials.

## 3. Role-Based Access Control

Verify:
- Public registration always creates MEMBER.
- Client-supplied ADMIN roles are ignored.
- authorizeRoles is reusable.
- ADMIN and MEMBER permissions are enforced server-side.
- Missing or invalid roles are rejected.
- Admin-only routes cannot be accessed through alternative paths.

Identify whether authorization tests cover the actual middleware rather than only frontend navigation.

## 4. Database migration safety

Inspect:
- Previous migration.
- New role migration.
- Prisma schema.
- Actual MySQL user records in development and test databases.

Verify:
- Existing USER records were safely migrated to MEMBER.
- No user records were lost.
- No invalid enum values exist.
- Prisma schema and MySQL enum agree.
- Migration is repeatable through Prisma's normal migration workflow.

Use read-only database queries.

## 5. Admin seed script

Inspect seedAdmin.js.

Verify:
- Requires operator-provided credentials.
- Password is hashed.
- Existing ADMIN accounts are handled safely.
- Existing MEMBER accounts cannot silently become ADMIN.
- Repeated execution is safe.
- Secrets are never printed.
- Production execution is appropriately controlled.

Do not execute the script against development or production databases during this audit.

## 6. Testing

Run existing backend and frontend test suites.

Add no tests or modify files during this read-only audit.

Report:
- Existing test coverage.
- Missing security test coverage.
- Any discrepancies between reported tests and actual implementation.

## 7. Final report format

For every finding, provide:
- Severity: Critical / High / Medium / Low / Informational.
- File and function.
- Evidence.
- Security or correctness impact.
- Recommended correction.

Conclude with one of:

A. PASS — Safe to proceed to Phase 2.
B. PASS WITH CONDITIONS — Specific low-risk corrections required.
C. FAIL — Security or correctness issues must be fixed first.

Do not create Git commits. Do not begin Phase 2. Do not expose credentials.

### Assistant Response (Step 440 · 2026-12-13T12:33:30Z)

Waiting for the backend/frontend test suites and Prisma migration status checks to finish.

### Assistant Response (Step 442 · 2026-12-13T12:33:48Z)

# Phase 1.1 — Authentication Security & Migration Audit Report

Read-only audit completed against the Phase 1 codebase, Prisma migrations, and live MySQL `event_booking_dev` / `event_booking_test` databases. **Zero files were modified, zero database records were altered, zero Git commits were created, and `seedAdmin.js` was not executed.**

---

## Section-by-Section Verification Summary

### 1. JWT Security
- **Login JSON response:** `authController.login` returns `token` in the JSON body alongside setting the `HttpOnly` `access_token` cookie; `AuthContext.jsx` ignores `token` and uses only `user` + `csrfToken` with `withCredentials: true`.
- **Browser storage:** Browser authentication relies on the `HttpOnly` `access_token` cookie (no `localStorage` or `sessionStorage` writes exist in `apiClient.js` or `AuthContext.jsx`).
- **Algorithm restriction:** `signAuthToken` and `verifyAuthToken` in `jwt.js` explicitly restrict signing and verification to `HS256`.
- **Claims & user existence:** `exp` is enforced by `jwt.verify`; `iss` and `aud` are **not** configured/validated. `authenticate` loads the live user via `authRepository.findSafeUserById(payload.sub)`, preventing client-side role tampering and rejecting deleted users (`401 ACCOUNT_NOT_FOUND`). Soft-disabled users are not modeled in the `users` table.

### 2. Cookie, CSRF & Localhost Credential Compatibility
- `authCookies.js` sets `access_token` (`httpOnly: true`, `sameSite: 'lax'`, `secure: env.NODE_ENV === 'production'`, `path: '/'`, `maxAge` from `JWT_EXPIRES_IN`) and `csrf_token` (`httpOnly: false`, matching `sameSite`/`secure`/`path`/`maxAge`).
- `verifyCsrfForCookieSession` enforces double-submit `X-CSRF-Token` validation via `crypto.timingSafeEqual` on cookie-authenticated `POST`, `PUT`, `PATCH`, and `DELETE` requests (`authenticate.js` and `authController.logout`).
- `clearAuthCookies` clears both cookies using matching `sameSite`, `secure`, `path`, and `httpOnly` attributes.
- **Localhost (`http://localhost:5173` ↔ `http://localhost:5000`) compatibility:** Works correctly with credentials—cookies are host-scoped (port-agnostic per RFC 6265), `cors.js` sets `credentials: true` with explicit `CORS_ORIGINS` allowlist and `X-CSRF-Token` in `allowedHeaders`, and `apiClient.js` sends `withCredentials: true` plus `X-CSRF-Token` from in-memory `AuthContext` state (with `document.cookie` fallback).

### 3. Role-Based Access Control
- `registerSchema` strips unknown fields and `authService.registerUser` hardcodes `role: 'MEMBER'`; client-supplied `ADMIN` roles are ignored.
- `authorizeRoles(...allowedRoles)` is reusable across routes, returns `401` if `req.user` is missing, and returns `403 FORBIDDEN` for missing/invalid/disallowed roles.
- Backend tests (`auth.middleware.test.js`) exercise `authenticate` and `authorizeRoles` directly with Supertest against `event_booking_test`, not just frontend routing. No Phase 2 event/booking routes exist yet.

### 4. Database Migration Safety (Read-Only Queries)
- Inspected [`0001_init/migration.sql`](file:///<REPO_ROOT>/apps/backend/prisma/migrations/0001_init/migration.sql), [`0002_role_member_enum/migration.sql`](file:///<REPO_ROOT>/apps/backend/prisma/migrations/0002_role_member_enum/migration.sql), and [`schema.prisma`](file:///<REPO_ROOT>/apps/backend/prisma/schema.prisma).
- `0002_role_member_enum` safely widens `ENUM('USER','MEMBER','ADMIN')`, migrates `'USER'` → `'MEMBER'`, then narrows to `ENUM('MEMBER','ADMIN') NOT NULL DEFAULT 'MEMBER'`.
- Live MySQL read-only checks on both `event_booking_dev` and `event_booking_test` confirmed:
  - `users` row count: `0` in `event_booking_dev`, `0` in `event_booking_test` (no lost or invalid rows).
  - `information_schema.COLUMNS`: `users.role` is `enum('MEMBER','ADMIN')` with `COLUMN_DEFAULT = MEMBER` in both DBs (matching `schema.prisma`).
  - `_prisma_migrations`: both `0001_init` and `0002_role_member_enum` recorded in both DBs; `prisma migrate status` reports `Database schema is up to date!` for both.

### 5. Admin Seed Script (`seedAdmin.js`)
- Requires `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` from env, validates via `seedAdminSchema`, hashes with `bcryptjs`, skips idempotently if `ADMIN` exists, throws if `MEMBER` exists with that email, and logs only `id` and `email` (never passwords).

### 6. Test Execution Results (Audit Run — No Edits)
- **Backend (`npm run test:backend`):** **5 suites passed, 31/31 tests passed** (`auth.register.test.js` 6/6, `auth.login.test.js` 5/5, `auth.middleware.test.js` 11/11 against real MySQL `event_booking_test`; `health.test.js` 5/5 with mocked `checkDatabaseHealth`; `testDatabaseGuard.test.js` 4/4).
- **Frontend (`npm run test:frontend`):** **2 files passed, 11/11 tests passed** (`App.test.jsx` 3/3, `Auth.test.jsx` 8/8 with `apiClient` mocked).
- **Discrepancy / coverage note:** All reported Phase 1 tests pass and match the implementation, with minor security test gaps detailed in Finding #6 below.

---

## Audit Findings

### Finding 1 — Access JWT Returned in Login JSON Response Body
- **Severity:** Low
- **File & Function:** [`auth.controller.js`](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.controller.js#L25-L39) → `login`
- **Evidence:** `login` sets the `HttpOnly` cookie via `setAuthCookies(res, token, csrfToken)` and also returns `data: { user, token, csrfToken }`.
- **Security / Correctness Impact:** Browser JS (`AuthContext.jsx`) discards `token`, but returning the raw JWT in the JSON response means an XSS bug on `/login` could read the JWT from the HTTP response body despite `HttpOnly` cookie protection. (Kept intentionally for Bearer-token API/Supertest clients.)
- **Recommended Correction:** If browser-only strictness is desired later, support an explicit client mode/header (or separate API token flow) so browser login omits `token` from JSON while API clients still receive Bearer tokens.

### Finding 2 — Missing JWT `issuer` (`iss`) and `audience` (`aud`) Claims Validation
- **Severity:** Low
- **File & Function:** [`jwt.js`](file:///<REPO_ROOT>/apps/backend/src/utils/jwt.js#L4-L22) → `signAuthToken`, `verifyAuthToken`
- **Evidence:** `jwt.sign` sets `{ sub: userId, role }` with `{ algorithm: 'HS256', expiresIn }`; `jwt.verify` specifies only `{ algorithms: ['HS256'] }`.
- **Security / Correctness Impact:** Without `iss` and `aud` validation, tokens signed with a shared secret across multiple services/environments could not be distinguished by service audience.
- **Recommended Correction:** Add `issuer` and `audience` options (e.g., `'incubyte-event-booking-api'` / `'incubyte-event-booking-web'` or env-configured values) to both `signAuthToken` and `verifyAuthToken`.

### Finding 3 — No Dedicated Brute-Force Rate Limiter on `/api/auth/login` and `/api/auth/register`
- **Severity:** Low
- **File & Function:** [`app.js`](file:///<REPO_ROOT>/apps/backend/src/app.js#L20-L36), [`auth.routes.js`](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.routes.js#L9-L19)
- **Evidence:** Only a global rate limit of `300` requests per 15 minutes exists in `app.js`; `auth.routes.js` has no tighter endpoint-specific limiter.
- **Security / Correctness Impact:** Allows up to 300 login/registration attempts per 15-minute window per IP before throttling.
- **Recommended Correction:** Add a stricter rate limiter (e.g., 10–20 requests per 15 minutes) on `POST /api/auth/login` and `POST /api/auth/register` in non-test environments.

### Finding 4 — Cookie `maxAge` Parser Supports Only `s|m|h|d` Units
- **Severity:** Low
- **File & Function:** [`jwt.js`](file:///<REPO_ROOT>/apps/backend/src/utils/jwt.js#L24-L48) → `parseDurationToMs`
- **Evidence:** Regex `/^(\d+)([smhd])$/i` silently defaults any other `JWT_EXPIRES_IN` string (e.g. `1w` or `86400` as numeric string) to `24 * 60 * 60 * 1000` (24h).
- **Security / Correctness Impact:** If `JWT_EXPIRES_IN` uses weeks or plain seconds strings, cookie `maxAge` and JWT `exp` could drift out of sync.
- **Recommended Correction:** Support `w` and numeric-seconds strings explicitly, or validate `JWT_EXPIRES_IN` format in `env.js` to match `^(\d+)([smhd])$`.

### Finding 5 — Missing Explicit Production Gate on `seedAdmin.js`
- **Severity:** Low
- **File & Function:** [`seedAdmin.js`](file:///<REPO_ROOT>/apps/backend/src/scripts/seedAdmin.js#L25-L74) → `runSeedAdmin`
- **Evidence:** `runSeedAdmin` checks `existing` by `email` and creates an `ADMIN` whenever `ADMIN_NAME`/`ADMIN_EMAIL`/`ADMIN_PASSWORD` are valid, with no `NODE_ENV === 'production'` confirmation guard.
- **Security / Correctness Impact:** Repeated runs with the same email are safe, but an accidental run in production with different env credentials would create another `ADMIN` without an explicit opt-in guard.
- **Recommended Correction:** Require `ALLOW_ADMIN_SEED=true` (or refuse execution when `NODE_ENV === 'production'` unless explicitly acknowledged).

### Finding 6 — Minor `logout` Header Check & Missing Security Test Cases
- **Severity:** Low
- **File & Function:** [`auth.controller.js`](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.controller.js#L59-L63) (`logout`), [`auth.middleware.test.js`](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.middleware.test.js), [`Auth.test.jsx`](file:///<REPO_ROOT>/apps/frontend/src/__tests__/Auth.test.jsx)
- **Evidence:**
  1. `logout` checks `if (cookies[ACCESS_COOKIE_NAME] && !req.headers.authorization)` rather than verifying `Bearer ` prefix (low browser risk due to CORS preflight).
  2. Missing tests for: (a) non-empty mismatched `X-CSRF-Token` value, (b) CORS rejection of disallowed `Origin` with `credentials: true`, (c) `seedAdmin.js` idempotency & `MEMBER` escalation refusal, and (d) `AuthContext.jsx` mount hydration via `GET /api/auth/me` + `logout()` flow (currently tested with `initialUser`).
- **Security / Correctness Impact:** Core paths work and are covered, but edge-case regressions in `seedAdmin`, CORS preflight, tampered CSRF values, and SPA session hydration are untested.
- **Recommended Correction:** Add the four missing test cases and tighten `logout` header check before or during Phase 2 hardening.

### Finding 7 — No Soft-Disable (`isActive`) User State in Schema
- **Severity:** Informational
- **File & Function:** [`schema.prisma`](file:///<REPO_ROOT>/apps/backend/prisma/schema.prisma#L20-L34) (`User`), [`authenticate.js`](file:///<REPO_ROOT>/apps/backend/src/middlewares/authenticate.js#L86-L93)
- **Evidence:** `User` models hard record existence only (`deleted` users are rejected with `401 ACCOUNT_NOT_FOUND`); there is no `disabled`/`isActive` flag.
- **Security / Correctness Impact:** Because `bookings` and `events` use `ON DELETE RESTRICT`, users with booking history cannot be hard-deleted once Phase 2+ records exist; disabling compromised accounts later would require an `isActive` column.
- **Recommended Correction:** Consider adding `isActive Boolean @default(true)` in a future phase if account suspension is needed.

---

## Audit Verdict

**B. PASS WITH CONDITIONS — Specific low-risk corrections required**

There are **zero Critical, High, or Medium** security or migration defects. The implementation is safe to carry forward into Phase 2 once the low-risk hardening items above (especially JWT `iss`/`aud` claims, tighter `/api/auth/login` & `/api/auth/register` rate limiting, `seedAdmin` production guard, and the four missing security test cases) are addressed.

Stopping here as instructed—no files modified, no Git commits created, and Phase 2 has not started.

---

## User Prompt (Step 443 · 2026-12-13T12:35:43Z)

# Phase 1.2 — Authentication Security Hardening (TDD)

Continue the existing Incubyte Event Ticket Booking System.

The Phase 1.1 audit returned PASS WITH CONDITIONS. Address all six low-severity findings through targeted changes.

Do not recreate the authentication module or modify completed infrastructure unnecessarily.

## 1. JWT issuer and audience

Update jwt.js.

- Add configurable JWT issuer and audience.
- Include issuer and audience when signing tokens.
- Validate both when verifying tokens.
- Add environment configuration and safe development/test defaults.
- Reject tokens with incorrect issuer or audience.
- Preserve HS256 algorithm restriction.

Add tests for valid, incorrect and missing issuer/audience claims.

## 2. Authentication rate limiting

Implement dedicated rate limits for:
- POST /api/auth/login
- POST /api/auth/register

Requirements:
- Use the existing express-rate-limit dependency if available.
- Configure a reasonable limit, such as 10 login attempts and 10 registration attempts per 15 minutes per IP.
- Return HTTP 429 with a consistent error response.
- Keep automated tests deterministic; disable or configure rate limiting appropriately in test mode.
- Do not weaken the global rate limiter.

Add tests verifying that the limits are enforced.

## 3. JWT cookie expiration

Fix parseDurationToMs in jwt.js.

Requirements:
- Support seconds, minutes, hours and days.
- Either support weeks and numeric-seconds strings correctly or reject unsupported formats through environment validation.
- Never silently substitute an unrelated 24-hour default for an invalid value.
- Ensure cookie expiration and JWT expiration remain consistent.

Add unit tests for valid and invalid durations.

## 4. Admin seed production protection

Update seedAdmin.js.

Requirements:
- Require explicit ALLOW_ADMIN_SEED=true when NODE_ENV=production.
- Reject production seeding if explicit authorization is absent.
- Preserve existing behavior for duplicate ADMIN accounts.
- Never silently promote an existing MEMBER to ADMIN.
- Keep passwords hashed.
- Never log secrets.

Add tests for:
- Production without authorization.
- Production with authorization.
- Existing ADMIN.
- Existing MEMBER.
- Repeated execution.

Do not execute the seed script against any real database during implementation tests unless using an isolated test database and controlled fixtures.

## 5. Logout and CSRF hardening

Update logout authentication logic.

- Recognize only a valid Bearer authorization scheme when deciding whether the request is using Bearer authentication.
- Ensure cookie-authenticated logout always validates CSRF.
- Reject non-empty mismatched CSRF tokens.
- Preserve timing-safe comparison.
- Ensure cookie clearing remains correct.

Add tests for mismatched CSRF tokens and malformed Authorization headers.

## 6. Additional security tests

Add:
- CORS rejection for disallowed origins.
- CSRF tampering rejection.
- Admin seed idempotency.
- MEMBER promotion refusal.
- AuthContext initial hydration using GET /api/auth/me.
- Logout session cleanup and frontend state reset.

Test actual middleware and integration behavior wherever practical, not merely mocked frontend behavior.

## 7. JWT response exposure

Review the login response.

The browser must not need access to the raw JWT because it uses HttpOnly cookies.

Prefer separating browser-cookie authentication from Bearer-token API authentication, without breaking existing legitimate API clients or integration tests.

Document the chosen behavior.

## 8. Restrictions

- Do not add isActive to the User model in this phase; defer it.
- Do not modify completed database constraints or historical migrations.
- Do not delete databases or Docker volumes.
- Do not reset the test database unnecessarily.
- Do not implement Phase 2.
- Do not create Git commits.
- Preserve genuine RED → GREEN → REFACTOR evidence.

## 9. Final report

Provide:
1. Files changed.
2. Each audit finding addressed.
3. RED → GREEN → REFACTOR evidence.
4. Backend and frontend test results.
5. Prisma validation and migration status.
6. Security regression results.
7. Any remaining limitations.

Stop after Phase 1.2 and await review.

### Assistant Response (Step 473 · 2026-12-13T12:37:55Z)

Running all backend test suites after applying Phase 1.2 security hardening.

### Assistant Response (Step 487 · 2026-12-13T12:39:04Z)

Running full backend Jest suite, frontend Vitest suite, Vite production build, Prisma schema validation, and migration status checks.

### Assistant Response (Step 489 · 2026-12-13T12:39:34Z)

Backend tests (44/44) and Prisma migration status checks passed; waiting for frontend tests and production build to finish.

### Assistant Response (Step 493 · 2026-12-13T12:39:52Z)

# Phase 1.2 — Authentication Security Hardening Report

All six low-severity findings from the Phase 1.1 audit have been addressed via TDD. No `isActive` column was added to `User`, no historical migrations or database constraints were altered, no Git commits were created, and Phase 2 has not been started.

---

## 1. Files Changed

### Backend (`apps/backend`)
- Modified: [env.js](file:///<REPO_ROOT>/apps/backend/src/config/env.js) (`JWT_ISSUER`, `JWT_AUDIENCE`, strict `JWT_EXPIRES_IN` regex validation)
- Modified: [cors.js](file:///<REPO_ROOT>/apps/backend/src/config/cors.js) (added `X-Auth-Transport` to `allowedHeaders`)
- Modified: [jwt.js](file:///<REPO_ROOT>/apps/backend/src/utils/jwt.js) (strict `parseDurationToMs`, `issuer` & `audience` signing/verification, `HS256` preserved)
- Created: [rateLimiters.js](file:///<REPO_ROOT>/apps/backend/src/middlewares/rateLimiters.js) (`createAuthRateLimiter`, `loginRateLimiter`, `registerRateLimiter`)
- Modified: [auth.routes.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.routes.js) (mounted `registerRateLimiter` and `loginRateLimiter`)
- Modified: [auth.controller.js](file:///<REPO_ROOT>/apps/backend/src/modules/auth/auth.controller.js) (browser cookie vs Bearer token transport separation on `login`; strict Bearer header & CSRF validation on `logout`)
- Modified: [seedAdmin.js](file:///<REPO_ROOT>/apps/backend/src/scripts/seedAdmin.js) (`ALLOW_ADMIN_SEED=true` guard when `NODE_ENV=production`)
- Modified: [.env.example](file:///<REPO_ROOT>/apps/backend/.env.example) & [.env.test.example](file:///<REPO_ROOT>/apps/backend/.env.test.example)
- Modified: [setup.js](file:///<REPO_ROOT>/apps/backend/tests/setup.js) & [auth.middleware.test.js](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.middleware.test.js)
- Created (TDD): [jwt.test.js](file:///<REPO_ROOT>/apps/backend/tests/unit/jwt.test.js)
- Created (TDD): [auth.security.test.js](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.security.test.js)

### Frontend (`apps/frontend`) & Docs
- Modified: [authApi.js](file:///<REPO_ROOT>/apps/frontend/src/lib/authApi.js) (`loginRequest` sends `X-Auth-Transport: cookie`)
- Modified: [Auth.test.jsx](file:///<REPO_ROOT>/apps/frontend/src/__tests__/Auth.test.jsx) (added `AuthContext` mount hydration, fallback, and `logout` cleanup tests)
- Modified: [API_DOCUMENTATION.md](file:///<REPO_ROOT>/docs/API_DOCUMENTATION.md) (documented browser-cookie vs Bearer-token transport separation and auth rate limits)

---

## 2. Each Audit Finding Addressed

1. **JWT response exposure (`auth.controller.js`, `authApi.js`, `cors.js`):**
   - `login` now checks `isBrowserCookieTransport(req)`: requests sending `X-Auth-Transport: cookie` (used by the frontend SPA) or carrying a browser `Origin` header (unless overridden with `X-Auth-Transport: bearer`) receive `{ user, csrfToken }` with **no raw JWT in the JSON body**, relying exclusively on the `HttpOnly` `access_token` cookie. Non-browser API/Supertest clients continue to receive `{ user, token, csrfToken }`.
2. **JWT `issuer` and `audience` (`jwt.js`, `env.js`):**
   - Added configurable `JWT_ISSUER` (default `incubyte-event-booking-api`) and `JWT_AUDIENCE` (default `incubyte-event-booking-web`), enforced on both `signAuthToken` and `verifyAuthToken` alongside `HS256`.
3. **Auth rate limiting (`rateLimiters.js`, `auth.routes.js`):**
   - Added separate `express-rate-limit` middleware instances (`loginRateLimiter`, `registerRateLimiter`: `10` requests per `15` minutes per IP, `429 RATE_LIMIT_EXCEEDED`), skipped in `test` unless `ENABLE_AUTH_RATE_LIMIT_IN_TEST=true`. Global limiter in `app.js` remains intact.
4. **JWT cookie expiration (`jwt.js`, `env.js`):**
   - `parseDurationToMs` now supports positive integers (seconds) and `s|m|h|d|w` units, throws explicitly on invalid/zero/negative/unsupported values instead of falling back to `24h`, and `signAuthToken` derives `expiresIn` in seconds from `parseDurationToMs(env.JWT_EXPIRES_IN)` so JWT `exp` and cookie `maxAge` always match.
5. **Admin seed production protection (`seedAdmin.js`):**
   - `runSeedAdmin` rejects `NODE_ENV=production` unless `ALLOW_ADMIN_SEED=true` is explicitly set, preserves `ADMIN` idempotency, refuses to promote an existing `MEMBER`, hashes with `bcryptjs`, and never logs passwords.
6. **Logout, CSRF & missing security tests (`auth.controller.js`, `jwt.test.js`, `auth.security.test.js`, `Auth.test.jsx`):**
   - `logout` recognizes only valid `Bearer <token>` headers (`/^Bearer\s+\S+$/i`), rejects malformed `Authorization` headers (`401 INVALID_TOKEN`), and enforces timing-safe CSRF validation on all cookie-authenticated logouts.
   - Added tests for CORS disallow/credentials, mismatched non-empty CSRF tokens, `seedAdmin` production guard/idempotency/`MEMBER` refusal, and frontend `AuthContext` `/api/auth/me` hydration + `logout` cleanup.

---

## 3. RED → GREEN → REFACTOR Evidence

- **RED:** Created [`jwt.test.js`](file:///<REPO_ROOT>/apps/backend/tests/unit/jwt.test.js) and [`auth.security.test.js`](file:///<REPO_ROOT>/apps/backend/tests/integration/auth.security.test.js) first and ran Jest → **10 failed / 3 passed (13 total)**:
  - `parseDurationToMs('1w')` returned `86400000` (24h fallback) instead of `604800000`; invalid durations did not throw.
  - `verifyAuthToken` accepted tokens without `iss`/`aud` (`decoded.iss` was `undefined`).
  - Browser-mode `/api/auth/login` exposed `data.token`.
  - Malformed `Authorization: Basic ...` on `/api/auth/logout` returned `200` instead of `401`.
  - Auth rate limits returned `401`/`400` on the 11th request instead of `429 RATE_LIMIT_EXCEEDED`.
  - `seedAdmin` tests rejected on schema validation before checking `ALLOW_ADMIN_SEED=true` and `skipConnect`.
- **GREEN:** Implemented all backend hardening changes → **44/44 backend tests passed** across all 7 suites.
- **REFACTOR:** Removed synthetic `X-Forwarded-For` headers from `auth.security.test.js` (eliminating `express-rate-limit` `ERR_ERL_UNEXPECTED_X_FORWARDED_FOR` console warnings), added frontend `AuthContext` hydration/logout tests, and re-ran full backend, frontend, Prisma, and Vite build verification cleanly.

---

## 4. Backend and Frontend Test Results

- **Backend (`npm run test:backend`):** **7 suites passed, 44/44 tests passed** (`jwt.test.js` 4/4, `testDatabaseGuard.test.js` 4/4, `health.test.js` 5/5 with mocked DB health, `auth.register.test.js` 6/6, `auth.login.test.js` 5/5, `auth.middleware.test.js` 11/11, `auth.security.test.js` 9/9 — integration suites running against real `event_booking_test` MySQL).
- **Frontend (`npm run test:frontend`):** **2 files passed, 14/14 tests passed** (`App.test.jsx` 3/3, `Auth.test.jsx` 11/11 with `apiClient` spied/mocked).
- **Frontend Production Build (`npm run build:frontend`):** `vite v7.3.8` built `dist/` cleanly (`1729 modules transformed`, `exit code 0`).

---

## 5. Prisma Validation and Migration Status

- `npm run prisma:validate`: `The schema at prisma\schema.prisma is valid 🚀` (`exit code 0`).
- `npm --workspace=apps/backend run prisma:migrate:status`: `event_booking_dev` (`localhost:3307`) — `2 migrations found`, `Database schema is up to date!`.
- `npm --workspace=apps/backend run prisma:migrate:status:test`: `event_booking_test` (`localhost:3307`) — `2 migrations found`, `Database schema is up to date!`.

---

## 6. Security Regression Results

- Verified `iss`/`aud`/`exp`/`HS256` rejection on forged, missing-claim, and expired tokens.
- Verified `429 RATE_LIMIT_EXCEEDED` enforcement on both `POST /api/auth/login` and `POST /api/auth/register`.
- Verified `403 CORS_FORBIDDEN` on disallowed origins and `Access-Control-Allow-Credentials: true` on `http://localhost:5173`.
- Verified `403 CSRF_TOKEN_INVALID` on tampered `X-CSRF-Token` and `401 INVALID_TOKEN` on malformed `Authorization` headers during cookie-backed logout.
- Verified browser-mode login omits `token` from JSON while setting `HttpOnly` `access_token`.
- Verified `seedAdmin.js` production guard (`ALLOW_ADMIN_SEED=true`), repeated execution idempotency, and `MEMBER` promotion refusal against `event_booking_test`.

---

## 7. Remaining Limitations

1. Soft-disable (`isActive`) user state remains deferred as instructed.
2. React Router v6 future-flag warnings (`v7_startTransition`, `v7_relativeSplatPath`) still appear in Vitest output (non-blocking).
3. Git commits remain paused awaiting your confirmation of the AI co-author `Co-authored-by:` trailer.

Stopping after Phase 1.2 for your review before Phase 2.

