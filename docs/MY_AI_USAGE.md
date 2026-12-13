# My AI Usage

## 1. AI Tools Used

Verified from the session conversation transcript logs:
- **Google Antigravity** running **Gemini 4 Hydrogen (High)** (`gemini-4-hydrogen-high`) for architecture planning, TDD test authoring, backend/frontend implementation, auditing, and documentation.
- **Google Antigravity Browser Subagent** (`flash` model) for live multi-viewport rendering (`390×844`, `768×1024`, `1366×768`, `1440×900`), end-to-end UI workflows, and keyboard accessibility checks.

---

## 2. Stage-by-Stage Assistance & Developer Review

| Phase / Stage | What AI Assisted With | What the Developer Reviewed, Corrected, or Verified |
| :--- | :--- | :--- |
| **Phase 0 / 0.5 / 0.6 — Foundation & Persistence** | Initialized npm workspaces monorepo, `docker-compose.yml` MySQL 8.0 service, `schema.prisma` + SQL migration, Express middleware/error handling, React light-theme layout, and Jest/Vitest setups. | Required Stage 1 corrections: removed `/api/v1` prefix to match exact assessment paths, standardized on UUID primary keys, enforced `bcryptjs`, mandated Docker Compose MySQL + `dotenv -o` test DB isolation guard (`event_booking_test`), and ordered MySQL restart persistence verification. |
| **Phase 1 / 1.1 / 1.2 — Auth & Security** | Implemented `register`, `login`, `me`, `logout`, JWT utilities, `HttpOnly` + CSRF cookies, `authenticate`/`authorizeRoles` middleware, `seedAdmin.js`, and Login/Register UI. | Triggered read-only audit (Phase 1.1) and required hardening (Phase 1.2): enforcing JWT `issuer`/`audience`, dedicated auth `429` rate limiters, strict duration parsing, production seed flag (`ALLOW_ADMIN_SEED=true`), CSRF check on cookie logout, and JSON token omission for browser transport. |
| **Phase 2 / 2.1 / 2.2 — Event Management** | Implemented Event CRUD, search/filtering, pagination, `EventCard`, `EventFormModal`, `DeleteEventModal`, and `AdminDashboardPage`. | Triggered read-only audit (Phase 2.1) and hardening (Phase 2.2): added InnoDB `SELECT ... FOR UPDATE` row locking on capacity updates, restricted `includePast=true` to `ADMIN`, tightened MySQL check `chk_events_total_seats_positive`, blocked `availableSeats` overrides on `PUT`, validated `dateFrom <= dateTo`, and removed `createdById` from public DTOs. |
| **Phase 3A — Booking & Concurrency Backend** | Implemented transactional `bookTickets`, `addSeats`, `getMyBookings`, `cancelBooking`, and 5 parallel MySQL concurrency tests (`Promise.all`). | Reviewed consistent `Event → Booking` lock ordering, cent-based price snapshots, booking history retention, and real `event_booking_test` concurrency runs confirming zero overselling and single seat restoration. |
| **Phase 3B — Frontend Booking & Cancellation** | Built `BookingPanel`, `MyBookingsPage`, `CancelBookingModal`, `AddSeatsModal`, and 16 Vitest booking/cancellation tests. | Ordered responsive verification across viewports; identified and fixed tablet navbar/filter wrapping by adjusting filter grid (`EventsPage`) and navbar drawer breakpoint (`lg:`). |
| **Phase 4 Audit & Stages 2A–2D** | Conducted read-only system audit and implemented approved remediations via TDD (`AUD-M1` cross-user cache isolation, `AUD-M2` date/price range filter UI, `AUD-L1` integer & `DECIMAL(12,2)` bounds, `AUD-L2` ProtectedRoute assertion fix, `AUD-L3`/`AUD-L4` accessible `ModalDialog` & touch/table/heading polish). | Reviewed audit findings before approving isolated Stages `2A → 2B → 2C → 2D → 2E`, ensuring zero unapproved scope creep, post-edit regression execution (`95` backend tests, `53` frontend tests, production build), and clean synthetic QA record teardown. |
| **Stage 2E & Final Submission** | Updated `README.md` (with `## My AI Usage` & live screenshots), `docs/*`, complete redacted `prompts/` exports, live `01–12` screenshots, and structured Git commit/remote preparation. | Reviewed `Co-authored-by: Google Antigravity (Gemini 4 Hydrogen)` attribution without fabricated email, verified clean synthetic DB cleanup, and verified post-edit tests/build before GitHub push. |

---

## 3. TDD & Verification Workflow

- Backend features and security fixes were written using **RED → GREEN → REFACTOR** against the real MySQL test database (`event_booking_test`), capturing Prisma/Express failures before implementing fixes (`Out of range` 500s -> controlled 400s in `AUD-L1`; concurrent race checks in Phase 3A).
- Frontend remediations (`AUD-M1`, `AUD-M2`, `AUD-L3`, `AUD-L4`) followed **RED → GREEN → REFACTOR** in Vitest before full regression runs (`npm run test:backend`, `npm run test:frontend`, `npm run build:frontend`) and live Chromium checks.

---

## 4. Reflection & Limitations of AI Assistance

- **Where AI accelerated delivery:** Rapid boilerplate scaffolding, systematic Zod validation coverage, multi-case concurrency test authoring, and catching subtle issues like Tailwind `space-y-6` offsetting `fixed inset-0` modal backdrops (`!mt-0`).
- **Where strict auditing and developer gates were essential:** Left unreviewed, initial implementations contained subtle risks (such as `staleTime: 30s` cross-user React Query cache leakage in `AuthContext`, missing upper integer/decimal bounds in `AUD-L1`, weak header-link matching in `Bookings.test.jsx`, and `md:` navbar horizontal overflow on tablets). Multi-phase read-only audits (`1.1`, `2.1`, `4`) and staged approvals caught and verified every fix.
- **Session boundary note:** Complete redacted prompt/response history (`prompts/01..05*.md`) covers Phase 0 through Final Submission Preparation; no AI email identity was fabricated for Git co-author trailers (`Co-authored-by: Google Antigravity (Gemini 4 Hydrogen)`).
