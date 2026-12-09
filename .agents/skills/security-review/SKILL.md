---
name: security-review
description: Reviews authentication, authorization, secrets, tenant isolation, RLS, API boundaries, input validation, cryptography, dependencies and data exposure. Use for security-sensitive changes and before exposing a service externally.
---
# Security Review

Work read-only and assume untrusted inputs.

## Review boundaries

- Identity: authentication state, token lifecycle, session invalidation, MFA assumptions.
- Authorization: server-side checks, object ownership, least privilege, role transitions.
- Multi-tenancy: tenant context source, query scoping, cross-tenant access, background jobs.
- Database: RLS enabled and forced where appropriate, policies tested as real roles, migration safety, transaction boundaries.
- API: schema validation, mass assignment, injection, rate limits, replay/idempotency.
- Secrets: hard-coded credentials, logs, traces, artifacts, error messages, CI variables.
- Data: minimization, retention, deletion, backups, audit trails, privacy exposure.
- Supply chain: new packages, lockfile changes, install scripts, provenance.
- Operations: deployment permissions, rollback path, monitoring, incident response.

## Severity

- CRITICAL: exploitable compromise, cross-tenant exposure, secret leakage, destructive data-loss path.
- HIGH: significant authorization bypass, sensitive data exposure, systemic integrity risk.
- MEDIUM: meaningful weakness with prerequisites or limited impact.
- LOW: defense-in-depth or hardening improvement.

Never recommend disabling security controls to make tests pass. State what could not be verified and which evidence is required.
