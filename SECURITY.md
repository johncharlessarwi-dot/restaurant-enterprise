# Security Policy

## Supported versions
Only the latest version on the default branch is currently supported during active development.

## Reporting a vulnerability
Do not publish exploit details, credentials, personal data, or production database records in public issues. Contact the repository maintainer privately through GitHub's private vulnerability reporting feature when available.

## Security baseline
- Secrets must be stored in Vercel environment variables or another secret manager, never in Git.
- Authorization must be enforced server-side and scoped to organization and branch.
- Payment status must only be set after trusted provider verification or an authorized, audited cash-payment workflow.
- Financial writes must use database transactions and idempotency keys.
- Production data must not be copied into demo environments.
