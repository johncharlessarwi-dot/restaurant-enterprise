# Architecture

## Source requirements
The RMS source document specifies a client-server system with a presentation layer, an application/business-logic layer, and a relational database layer. It identifies Admin, Waiter, and Cashier as the primary roles. Core workflows include secure login, user/menu management, order creation and updates, automatic totals, payment processing, receipts, sales reports, and inventory.

## Implementation structure
- **Presentation:** Next.js App Router interface.
- **Application:** server-side use cases, validation, authorization, and transactional workflows.
- **Data:** PostgreSQL accessed through Prisma.
- **Delivery:** GitHub Actions quality checks and Vercel deployments.

## Enterprise extensions
Organization and branch entities provide tenant boundaries. Membership records associate users with branch-specific roles. Orders retain line-item snapshots so historical prices remain auditable. Payment idempotency keys prevent duplicate processing attempts.

## Critical controls before production
1. Add a complete authentication/session lifecycle and secure password hashing.
2. Enforce membership and permission checks in every server action and route handler.
3. Implement order creation and payment processing in database transactions.
4. Add inventory movements and recipe-based stock deduction with concurrency protection.
5. Add audit events, backups, restore testing, and payment-provider verification.
6. Complete automated integration and end-to-end tests.
