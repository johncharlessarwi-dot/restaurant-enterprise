# Security Policy

## Supported versions
Only the latest version on the default branch is currently supported during active development.

## Reporting a vulnerability
Do not publish exploit details, credentials, personal data, or production database records in public issues. Contact the repository maintainer privately through GitHub's private vulnerability reporting feature when available.

## Security baseline
- Secrets must be stored in Vercel environment variables or another secret manager, never in Git. Full-history secret scanning and dependency auditing run in CI.
- Authorization must be enforced server-side and scoped to organization and branch. Unknown roles fail closed; only the organization owner may grant administrator membership.
- Cookie-authenticated mutations must pass same-origin validation. API responses are private and non-cacheable.
- Session JWTs contain only user, organization, and branch identifiers; persisted token digests support server-side revocation and logout must report revocation-store failures.
- Login attempts are throttled using HMAC-derived account identifiers; throttle failures fail closed.
- Staff, menu, inventory, purchasing, payment, and order changes must create audit records in the same database transaction as the protected mutation.
- Payment status must only be set after trusted provider verification or an authorized, audited cash-payment workflow.
- Financial writes must use database transactions and idempotency keys.
- Production data must not be copied into demo environments.
