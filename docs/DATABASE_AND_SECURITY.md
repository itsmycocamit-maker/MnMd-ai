# Database & Security Design

## PostgreSQL Schema & Ownership Boundaries

All tables live in `apps/api/src/db/schema.ts` with generated Drizzle SQL migrations under `apps/api/drizzle/`.

| Domain              | Tables                                                         | Ownership / Access Boundary                                                                                                                             |
| ------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity & Audit    | `users`, `sessions`, `audit_logs`                              | Only SHA-256 session token hashes are stored. Passwords use OWASP-strength `scrypt`.                                                                    |
| Module A (Brands)   | `brands`, `brand_members`, `campaigns`                         | Scoped strictly by `owner_user_id` or membership in `brand_members`. Admin allowed via RBAC.                                                            |
| Module B (Creators) | `creator_profiles`, `social_accounts`, `campaign_applications` | Private fields (`contact_email`, `base_rate_paise`, `total_verified_earnings_paise`) are stripped from cross-user reads via `toPublicCreatorProfile()`. |
| Module C (AI Agent) | `ai_agent_runs`, `ai_tool_invocations`, `approval_requests`    | Scoped to `workspace_id`. Consequential actions stay `pending` until human review.                                                                      |
| Module D (Studio)   | `virtual_personas`                                             | Scoped to owning `brand_id`; stores mandatory `licensing_terms` and `ai_disclosure_text`.                                                               |
| Module E (Admin)    | `subscriptions`, `audit_logs`                                  | Admin routes guarded by `requirePermission('admin:read_overview')`.                                                                                     |

## Authentication & Password Security Review

- **Compatibility choice**: Node.js 22 built-in `crypto.scrypt` (`N=131072, r=8, p=1`, ~128 MiB RAM, 16-byte CSPRNG salt, 64-byte derived key, `timingSafeEqual`).
- **Why this approach**: Zero native C++ build issues across Linux/Windows/Docker, aligned with OWASP Password Storage Cheat Sheet, and **never weakened** for free-tier compute limits. Note: deployment hosts must provide enough memory headroom (~256 MB+ RAM per container) for `N=131072` hashing.
- **Session model**: Opaque 256-bit CSPRNG tokens passed via `HttpOnly` cookie or `Bearer` header; database stores **only SHA-256 hash** (`sessions.token_hash`). Default resolver is **fail-closed** (`session_unconfigured`) until login/registration endpoints are built in Phase 1.
- **Future option**: Evaluate Argon2id or managed OAuth / Better Auth in Phase 1 once hosting runtime RAM/CPU limits are finalized.

## Backend Security Controls Implemented

1. **Strict Zod validation (`.strict()`)**: Rejects unknown fields such as spoofed `ownerUserId`.
2. **Request ID propagation**: Validates safe characters on `X-Request-ID` or generates a UUID.
3. **Structured logging with redaction**: Masks `password`, `token`, `authorization`, `cookie`, `apiKey`, `databaseUrl`, and `email` before emitting JSON logs.
4. **Security headers**: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Strict-Transport-Security`, `Permissions-Policy`, `Cache-Control: no-store`.
5. **CORS allowlist**: Explicit origin matching; wildcard `*` rejected at startup in `production`.
6. **Safe errors**: Global `onError` returns standardized JSON without stack traces or raw SQL errors.
7. **Automated isolation tests**: `apps/api/test/security-ownership.test.ts` proves unauthenticated rejection, Brand A/B cross-tenant denial, Creator private field redaction, and non-admin denial.

## Important Gaps Remaining (Phase 1)

- Password registration, login, logout, email verification, password reset, and CSRF token checks for cookie-mutating endpoints.
- Rate limiting (per IP/user) on auth and API endpoints.
- PostgreSQL Row-Level Security (RLS) defense-in-depth policies as a second layer beneath backend checks.
