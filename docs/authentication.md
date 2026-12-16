# Authentication and first administrator

Public self-registration is intentionally disabled. The first owner is provisioned by an operator with access to the production database and deployment environment.

## Required environment variables
- `DATABASE_URL`: PostgreSQL connection string.
- `AUTH_SECRET`: random secret of at least 32 characters.
- `BOOTSTRAP_ORG_SLUG`: lowercase URL-safe organization slug.
- `BOOTSTRAP_ORG_NAME`: organization display name.
- `BOOTSTRAP_ADMIN_EMAIL`: owner email.
- `BOOTSTRAP_ADMIN_NAME`: owner display name.
- `BOOTSTRAP_ADMIN_PASSWORD`: unique password of at least 16 characters.
- Optional: `BOOTSTRAP_BRANCH_NAME`, `BOOTSTRAP_BRANCH_CODE`.

Set these values in a trusted environment, run migrations, then run the seed command once. Never put production values in GitHub or a public issue. The seed operation creates missing records and does not replace an existing user's password.

## Session behavior
Sessions are signed with HMAC-SHA256 and stored in an HttpOnly, SameSite=Lax cookie with an eight-hour expiry. Production cookies are Secure. Login requires organization slug, email, and password. Users with more than one active branch must provide an assigned branch ID.

## Login abuse protection
Login attempts are limited to 10 per client IP in a rolling 15-minute window. The counter is persisted in PostgreSQL and updated atomically, so limits are shared across serverless instances. The IP is HMAC-SHA256 hashed with `AUTH_SECRET` before storage; raw IP addresses are not written to the rate-limit table. The login endpoint fails closed with HTTP 503 if rate-limit storage is unavailable and returns HTTP 429 with `Retry-After` when the limit is exceeded.

## Remaining production controls
Session revocation, MFA for privileged roles, password reset with single-use tokens, security event logging, and end-to-end authentication tests remain outstanding. Expired rate-limit rows older than 24 hours are pruned during login attempts. Do not treat this authentication foundation as production-complete until these controls are implemented and verified.
