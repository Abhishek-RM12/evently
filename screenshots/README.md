# Screenshots & Visual Evidence (`screenshots/`)

All screenshots below were captured directly from the live running application (`npm run start:backend` + `npm run dev:frontend` backed by MySQL 8.0) using temporary synthetic demo data and clean viewports (`1440×900` desktop and `390×844` mobile). All synthetic demo records were cleaned up after capture.

## Captured Submission Screenshots

| # | Filename | Route / Page | Signed-in Role | Viewport | Verified Visual & UI Evidence |
| :-: | :--- | :--- | :--- | :--- | :--- |
| 1 | [`01-login.png`](./01-login.png) | `/login` | Guest | `1440×900` | Light-theme sign-in form with masked password input, accessible validation, and navigation chrome. |
| 2 | [`02-register.png`](./02-register.png) | `/register` | Guest | `1440×900` | Light-theme registration screen with email/password policy rules, visibility toggle, and Create Account CTA. |
| 3 | [`03-events-list.png`](./03-events-list.png) | `/events` | Public | `1440×900` | Upcoming events catalog showing real seat availability, sold-out indicator, category badges, and filter controls. |
| 4 | [`04-events-search-filter.png`](./04-events-search-filter.png) | `/events` | Public | `1440×900` | Active combined search & filtering (`dateFrom`, `dateTo`, `minPrice`, `maxPrice`, category, and `Clear filters`). |
| 5 | [`05-event-detail-booking.png`](./05-event-detail-booking.png) | `/events/:id` | `MEMBER` | `1440×900` | Event detail card + sticky booking panel with quantity stepper, unit price, and inline booking confirmation step. |
| 6 | [`06-booking-confirmation.png`](./06-booking-confirmation.png) | `/events/:id` | `MEMBER` | `1440×900` | `"Your tickets are reserved"` receipt showing booking Reference ID, unit price snapshot, total paid (`$158.00`), and `"View My Bookings"` action. |
| 7 | [`07-my-bookings.png`](./07-my-bookings.png) | `/bookings` | `MEMBER` | `1440×900` | Booking history listing both active `CONFIRMED` bookings (`Cancel booking`) and retained `CANCELLED` history rows. |
| 8 | [`08-booking-cancellation.png`](./08-booking-cancellation.png) | `/bookings` | `MEMBER` | `1440×900` | Dimmed accessible `CancelBookingModal` displaying policy notice, ticket summary, and confirmation action. |
| 9 | [`09-admin-dashboard.png`](./09-admin-dashboard.png) | `/admin` | `ADMIN` | `1440×900` | Admin Event Management dashboard with crisp tabular inventory (`142 / 200`, `0 / 150`) and `Add seats`, `Edit`, `Delete` actions. |
| 10 | [`10-admin-event-modal.png`](./10-admin-event-modal.png) | `/admin` | `ADMIN` | `1440×900` | Accessible `EventFormModal` (`Edit Event`) with validation-ready fields and close button. |
| 11 | [`11-admin-add-seats.png`](./11-admin-add-seats.png) | `/admin` | `ADMIN` | `1440×900` | `AddSeatsModal` showing current capacity (`12 available / 80 total`), numeric input (`25`), and projected total (`37 / 105`). |
| 12 | [`12-mobile-view.png`](./12-mobile-view.png) | `/events` | Public | `390×844` | Responsive mobile layout stacking all search, category, date-range, and price-range controls with `>= 44px` targets and zero horizontal overflow. |
