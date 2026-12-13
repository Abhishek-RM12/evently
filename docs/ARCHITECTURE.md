# System Architecture

## 1. Monorepo Architecture

The project uses **npm workspaces** (`apps/*`) to keep backend and frontend independently runnable while sharing root scripts, Docker setup, and documentation:

- `apps/backend` — CommonJS Node.js + Express REST API using Prisma ORM and MySQL 8.0.
- `apps/frontend` — ES Module React 18 + Vite SPA styled with Tailwind CSS (strictly light theme).

## 2. Backend Layered Design

```text
Client Request
  │
  ▼
[Express Middleware Stack]
  ├─ attachRequestId (X-Request-Id)
  ├─ helmet (HTTP security headers)
  ├─ cors (strict origin allowlist + credentials)
  ├─ express-rate-limit (global limiter + 10/15m auth limiters; bypassed when NODE_ENV=test)
  ├─ express.json / urlencoded (100kb limit)
  └─ httpLogger (morgan)
  │
  ▼
[Routes] ──▶ [authenticate / optionalAuthenticate / authorizeRoles] ──▶ [validateRequest (Zod)]
  │
  ▼
[Controllers]   (HTTP request/response envelope formatting only; zero business logic)
  │
  ▼
[Services]      (Business rules, transactions, price snapshots, capacity/ownership/date invariants)
  │
  ▼
[Repositories]  (Prisma queries, InnoDB SELECT ... FOR UPDATE locking, atomic seat updates)
  │
  ▼
[MySQL 8.0]
```

### Startup & Readiness

- `src/app.js` exports the configured Express `app` without binding a port, enabling deterministic Supertest integration execution.
- `src/server.js` runs `connectDatabaseWithRetry()` before `app.listen(...)` and drains HTTP/Prisma connections gracefully on `SIGINT`/`SIGTERM`.

### Authentication & Transport Separation

- **Browser Transport (`HttpOnly` Cookie + CSRF):** `POST /api/auth/login` (with `Origin` or `X-Auth-Transport: cookie`) sets an `HttpOnly`, `SameSite=Lax` `access_token` cookie (`Secure` in production) and a readable `csrf_token` cookie without returning the raw JWT in JSON. Cookie-authenticated mutating requests (`POST`, `PUT`, `PATCH`, `DELETE`, including `/api/auth/logout`) validate `X-CSRF-Token` using `crypto.timingSafeEqual`.
- **API Bearer Transport:** Non-browser API clients without an `Origin` header (or specifying `X-Auth-Transport: bearer`) receive the signed HS256 JWT (`issuer` + `audience` enforced) for `Authorization: Bearer <token>`.
- **Active Account Verification:** `authenticate` reloads the safe user record from MySQL on every request, rejecting deleted accounts (`401 ACCOUNT_NOT_FOUND`).

### Centralized Error Handling

All operational errors use `AppError` (`statusCode`, `code`, `message`, optional `details`) processed by `errorHandler.js`:
- `ZodError` → `400 VALIDATION_ERROR` with field paths.
- Malformed JSON `SyntaxError` → `400 INVALID_JSON`.
- Prisma `P2002` / `P2003` / `P2025` → mapped cleanly to `409` / `404` without exposing SQL.
- Unhandled errors → logged server-side (`stack` suppressed in production) and returned as generic `500 INTERNAL_SERVER_ERROR`.

## 3. Frontend Architecture

- **Design System:** Strictly light-theme palette (`#F8FAFC` canvas, `#FFFFFF` card surfaces, `#0F172A` ink, `#1D4ED8` cobalt accent, `#E2E8F0` borders) with `@media (prefers-reduced-motion: reduce)` support.
- **Routing, Cache Isolation & State:**
  - React Router v6 (`AppRoutes` decoupled from `BrowserRouter`).
  - Protected routes via `ProtectedRoute` supporting role restrictions (`MEMBER`, `ADMIN`) and explicit `Access denied` feedback.
  - TanStack Query v5 (`QueryClient`) with cross-user session isolation (`AuthContext` cancels/clears `['my-bookings']` and `['admin-events']` caches on `login`/`logout`, keys user queries by `user.id`, and guards in-flight fetches via `executeSessionQuery`).
  - React Hook Form + Zod (`LoginPage`, `RegisterPage`, `EventFormModal`) and Axios `apiClient` (`withCredentials: true`, automatic `X-CSRF-Token` injection, normalized `ApiClientError`).
- **Accessible Reusable UI:** Shared `ModalDialog` (`role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `Escape` dismissal guarded by submission state, initial focus entry, `Tab`/`Shift+Tab` focus containment, and trigger focus restoration), `Button` (`>= 44px` touch targets on `< 1024px`), `ErrorBoundary`, `LoadingState`, `EmptyState`, `ErrorState`, and `Pagination`.
