# Production deployment and database operations

## Current deployment model

- Application: Next.js on Vercel, connected to the public GitHub repository.
- Database: PostgreSQL, accessed only by the server through Prisma.
- Runtime: Node.js for authenticated API routes and Prisma operations.
- CI: install dependencies, generate Prisma Client, typecheck, run Vitest, and build Next.js.

A successful Vercel build does **not** mean the production database is provisioned or migrated. The application must not be treated as ready for live restaurant transactions until the database and bootstrap process below have been completed and verified.

## Required environment variables

Configure these in Vercel Project Settings for the appropriate environments:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string for the application runtime |
| `DIRECT_URL` | Direct PostgreSQL connection for Prisma migrations, if the database provider uses pooled runtime connections |
| `AUTH_SECRET` | High-entropy secret used to sign session tokens |
| `BOOTSTRAP_ORG_SLUG` | Initial organization slug, only for controlled first-time bootstrap |
| `BOOTSTRAP_ORG_NAME` | Initial organization display name |
| `BOOTSTRAP_ADMIN_EMAIL` | Initial owner/admin email |
| `BOOTSTRAP_ADMIN_NAME` | Initial owner/admin display name |
| `BOOTSTRAP_ADMIN_PASSWORD` | Initial password; minimum 16 characters |

Never commit these values to Git. Do not expose database or authentication secrets through client-side variables prefixed with `NEXT_PUBLIC_`. Remove bootstrap variables after the first successful owner creation.

## Database migration procedure

1. Provision a dedicated PostgreSQL database for staging first.
2. Configure the database connection locally or in a protected CI environment.
3. Create and review a migration from the Prisma schema using `npx prisma migrate dev --name <change>`.
4. Commit both the migration SQL and the updated Prisma schema.
5. Apply committed migrations to staging with `npx prisma migrate deploy`.
6. Verify sign-in, branch isolation, orders, stock ledger, purchase receipts, and audit-relevant records in staging.
7. Back up production before applying the same committed migrations with `npx prisma migrate deploy`.
8. Run the bootstrap seed once, then remove bootstrap credentials from the deployment environment.

Do not use `prisma db push` as the production migration process. It does not provide the reviewed, versioned migration history required for controlled releases. Do not run `prisma migrate dev` against production.

## Initial owner bootstrap

The seed command is `npm run db:seed`. It requires the bootstrap variables listed above and rejects weak passwords. Run it only against a new, intended organization database. The seed is designed not to overwrite an existing administrator password. Confirm the resulting organization and branch membership before removing bootstrap variables.

## Purchasing and inventory controls

- Suppliers and purchase orders are scoped to the active branch.
- Purchase order creation validates supplier and ingredient ownership on the server.
- Goods receiving is transactional: received quantities update ingredient stock and create stock movement ledger rows together.
- Receiving more than the outstanding ordered quantity is rejected.
- Stock adjustments and recipe-based order consumption are also recorded in the stock movement ledger.
- Recipe-based stock deduction requires either recipes for every item in an order or no recipes for that order. Partial recipe coverage is rejected to prevent silently incomplete stock accounting.

## Release checklist

- [ ] PostgreSQL staging and production databases are provisioned.
- [ ] Database backups and restore procedure are tested.
- [ ] Environment variables are configured in Vercel without exposing secrets.
- [ ] Prisma migration history is committed and deployed to staging.
- [ ] Bootstrap owner can sign in and has the correct branch role.
- [ ] Cross-organization and cross-branch access tests pass.
- [ ] Order, payment, inventory, and goods-receipt flows are tested end-to-end.
- [ ] Payment provider integration is configured and verified before accepting live electronic payments.
- [ ] Monitoring, alerting, and operational support contacts are configured.

## Known release limitations

A green CI build validates code generation, static types, automated tests, and framework compilation. It does not verify a live PostgreSQL connection, real payment settlement, printer hardware, tax compliance, or production backups. Payment records must not be marked paid based only on a browser response; settlement must be confirmed by a trusted provider callback or server-to-server verification.
