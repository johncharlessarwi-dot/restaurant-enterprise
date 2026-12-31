<img align="right" width="120" height="120" alt="John Charles Sarwi" style="border-radius: 50%; object-fit: cover;" src="https://avatars.githubusercontent.com/u/263143496?v=4" />

# Restaurant Enterprise RMS

[![Proprietary License](https://img.shields.io/badge/license-Proprietary-red.svg)](LICENSE)

A Tanzania-focused Restaurant Management System aligned to the John Charles Sarwi COSTECH MAKISATU 2026 Prototype Development proposal.

## Proposal-aligned scope
- Roles: customer, waiter, chef/kitchen, cashier and manager; the current access model additionally supports owner, admin and inventory staff.
- Authentication: hashed passwords, server-enforced role permissions and organization/branch isolation.
- Menu and POS: manage categories and prices, create table/takeaway orders, persist itemised lines and calculate totals from trusted server-side prices.
- Kitchen: branch-scoped order queue and guarded transitions: accepted, preparing, ready, served and completed.
- Billing and payments: itemised totals, partial payments and idempotent payment records. Cash may be recorded as settled by an authorised cashier; card and mobile-money records remain pending until a trusted provider confirms settlement. Live provider integration is not yet implemented.
- Reservations: customer contact, guest count, date/time window, optional table assignment and overlap checks.
- Stock: ingredient ledger, recipes, low-stock thresholds, purchase orders and stock deduction when preparation begins.
- Reports: paid revenue, payment-method summaries, best-selling dishes and sales by staff.
- Audit: important reservation and payment actions are recorded with actor, branch and metadata.

## Local design requirements
The proposal requires Kiswahili and English screens, affordable computer/tablet/kitchen-screen use, resilience through short power/network interruptions, local data availability and daily backups. These are acceptance criteria. The current application is a web-based prototype; complete offline write synchronisation, local on-premises database/edge mode, automated daily off-site backup verification and full Kiswahili translations still require implementation and pilot validation.

## Architecture
The proposal originally proposes Java/JavaFX/MySQL/JUnit and a presentation, business-logic and data layer. This implementation retains those separations using the existing Next.js + TypeScript presentation/API, PostgreSQL + Prisma data layer, Zod validation and Vitest tests. This is an implementation choice, not a change to the functional outcomes.

## 12-week development increments
1. Increment 1: authentication, menu and order placement.
2. Increment 2: kitchen queue, billing, payment records and receipts.
3. Increment 3: table reservations and stock management.
4. Increment 4: daily/monthly reports, feedback fixes, acceptance tests, deployment and staff training.

Pilot acceptance should involve a waiter, chef, cashier and manager and record a baseline for order-to-kitchen time, billing corrections, reservation conflicts, stock-outs and staff satisfaction. Proposal targets include order-to-kitchen under one minute, no double-booked tables and close-to-zero billing errors.

## Local development
1. Install Node.js 22 and PostgreSQL.
2. Copy .env.example to .env and configure DATABASE_URL and a strong AUTH_SECRET.
3. Run npm install and npm run db:generate.
4. Apply migrations with npx prisma migrate deploy (for local schema iteration use npm run db:migrate).
5. Configure the secure bootstrap variables described in prisma/seed.ts, then run npm run db:seed.
6. Run npm run lint, npm run typecheck, npm test and npm run build.

Never commit credentials, payment secrets, production database URLs or customer records. Do not use live electronic payments until provider verification/webhooks, reconciliation and refund controls are implemented. Do not deploy to a pilot restaurant until migration, backup restore, hardware and user-acceptance tests pass.

## Current status
Active prototype development. Core login, menu, order, kitchen, inventory and purchasing foundations exist. Reservation, payment recording, reporting and audit foundations have been added; all modules still require end-to-end verification against a real PostgreSQL database and pilot hardware.

---

## 🎉 Welcome 2027

<p align="center">
  <img src="https://cdn.pixabay.com/animation/2026/12/04/01/50/01-50-50-768_512.gif" alt="Animated Happy New Year 2027 celebration" width="280" />
</p>

<p align="center"><sub>2027 New Year animation by <a href="https://pixabay.com/gifs/new-year-happy-new-year-festivity-29499/">MissKaLem on Pixabay</a> · Pixabay Content License</sub></p>
