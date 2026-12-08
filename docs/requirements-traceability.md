# RMS Requirements Traceability

This document maps the supplied **Restaurant Management System** practical assignment (CSC 212: Software Development I) to the current enterprise implementation. The assignment remains the functional baseline; organization and branch isolation are enterprise extensions.

## Actors and access model

| Source actor | Required responsibility | Current implementation mapping | Remaining work |
|---|---|---|---|
| Customer | View menu, reserve a table, pay a bill | Public customer workflow is not implemented | Public menu, reservation flow, customer checkout/payment experience |
| Waiter | Place orders and mark them served | Authenticated branch-scoped order creation and order status workflow | Dedicated waiter/POS interface and served-order UX |
| Chef | View kitchen orders and update status | Kitchen display and protected kitchen order/status endpoints | Live refresh/push updates and kitchen usability tests |
| Cashier | Generate bills, apply discounts, record payments | Order totals and Payment data model exist | Billing/receipt workflow, discount policy and verified payment processing |
| Manager | Manage menu, stock and staff; view sales reports | Menu, inventory, purchasing and team foundations exist | Sales reporting and complete manager workflows |

The repository additionally defines OWNER, ADMIN, MANAGER, WAITER, CASHIER, KITCHEN and INVENTORY roles, plus organization/branch membership. These are enterprise extensions, not replacements for the five actors in the assignment.

## Functional requirements

| Requirement from assignment | Repository evidence | Status |
|---|---|---|
| Staff login and role-based access | Login/logout/session endpoints, membership checks and permission map | Foundation implemented; hardening/tests remain |
| Table reservations and availability | DiningTable model exists; no Reservation model or reservation API/page | Not implemented |
| Menu management | MenuItem model and menu endpoints | Foundation implemented |
| Order placement | Transactional, branch-scoped order endpoint with price snapshots | Implemented foundation |
| Kitchen order visibility and status updates | Kitchen board and constrained order transitions | Implemented foundation |
| Automatic billing and discounts | Order subtotal/tax/total; no complete cashier billing/discount workflow | Partial |
| Cash, card and mobile-money payment recording | Payment model with status and idempotency key; no verified provider settlement flow | Partial; not production-ready |
| Ingredient stock and low-stock warnings | Ingredient, Recipe, StockMovement models and inventory APIs | Partial; low-stock alert experience remains |
| Staff management | Team API and role membership model | Partial |
| Sales reports and popular dishes | No reporting implementation found in current source tree | Not implemented |
| Daily backups | Operational release guidance exists; actual backup/restore automation not verified | Not verified |

## Non-functional requirements

- **Usability:** role-specific, responsive workflows and staff acceptance testing remain necessary.
- **Performance:** API and database performance/load tests remain necessary.
- **Security:** server-side sessions, HttpOnly cookies, role permissions and branch scoping exist; rate limiting, MFA, audit events and broader integration tests remain.
- **Backup:** document a daily backup schedule and prove restore procedures before production use.

## Incremental delivery plan

### Increment 1 — Login, menu and order placement
- Complete authentication and branch-scoped staff access.
- Complete menu management and waiter order-entry interface.
- Validate order totals, item availability, table association and order persistence.
- Add integration tests for role and tenant isolation.

### Increment 2 — Kitchen, billing and payments
- Complete kitchen queue and staff status updates.
- Build cashier bill generation, discounts, receipts and payment recording.
- Add provider-side payment verification before treating electronic payments as settled.
- Test idempotency, duplicate callbacks and payment/order consistency.

### Increment 3 — Reservations and stock
- Add reservation persistence, availability checks, booking/cancellation and table conflict protection.
- Complete ingredient/recipe management, stock warnings and inventory movement history.
- Test concurrent reservations, stock adjustments and recipe deduction.

### Increment 4 — Reporting and feedback
- Add date-filtered sales reports, popular dishes and staff activity summaries.
- Add operational dashboards and improve flows from restaurant staff feedback.
- Complete end-to-end acceptance testing and release hardening.

## Architecture and OOSD alignment

The application follows the assignment's client-server and layered design direction:
- Presentation: Next.js App Router pages and components.
- Application/business logic: server-side route handlers, validation, access control and transactional workflows.
- Data: PostgreSQL through Prisma.

Object-oriented principles are reflected in modular domain boundaries, encapsulated data access, role abstractions and explicit workflow transitions. The current implementation uses TypeScript and Prisma models rather than reproducing the assignment's Java class examples literally.

## Release gates

Do not treat a successful Vercel build as proof of production readiness. Before a live restaurant rollout:
1. Resolve all CI lint, typecheck, test and build failures.
2. Provision and verify staging and production PostgreSQL independently.
3. Apply reviewed Prisma migrations and test backup restoration.
4. Pass cross-organization and cross-branch authorization tests.
5. Verify payment settlement server-to-server with the selected provider.
6. Complete waiter, chef, cashier and manager end-to-end acceptance tests.
7. Confirm monitoring, operational ownership and staff training.
