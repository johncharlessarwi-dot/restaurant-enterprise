# Restaurant Enterprise RMS

A production-minded, multi-branch Restaurant Management System built from the supplied RMS requirements and expanded for enterprise operations.

## Core requirements from the source documentation
- Secure login and role-based access for **Admin**, **Waiter**, and **Cashier**.
- Admin manages users, menu items, inventory, and reports.
- Waiters create/update orders and view order status.
- Cashiers process and verify payments and generate receipts.
- Automatic order totals, inventory updates, and daily/monthly sales reports.
- Client-server architecture with presentation, application/business-logic, and data layers.

## Enterprise expansion
The implementation is planned to support multiple organizations and branches, branch-scoped staff permissions, kitchen workflow, stock movements, suppliers, audit trails, and consolidated reporting. These are product expansions beyond the minimum requirements in the source document.

## Technology
- Next.js + TypeScript
- PostgreSQL + Prisma
- Tailwind CSS
- Zod validation
- Vitest and Playwright
- GitHub Actions
- Vercel hosting

## Local development
1. Install Node.js (LTS) and PostgreSQL.
2. Copy `.env.example` to `.env` and set a strong `DATABASE_URL`.
3. Install dependencies: `npm install`
4. Generate Prisma Client: `npm run db:generate`
5. Apply migrations: `npm run db:migrate`
6. Start: `npm run dev`

Never commit real credentials, database URLs, API keys, or production data.

## Project status
Initial public foundation. Authentication, database-backed workflows, payments, inventory transactions, and deployment configuration are being implemented in staged, testable increments. Do not use this foundation for live financial operations until those controls are complete.

## License
MIT
