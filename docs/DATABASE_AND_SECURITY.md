# Database & Security Design

## PostgreSQL Schema & Migrations

Migrations live under `apps/api/drizzle/` (history preserved):

- `0000_windy_wither.sql` — Initial 14 tables (`users`, `sessions`, `audit_logs`, `brands`, `brand_members`, `campaigns`, `creator_profiles`, `social_accounts`, `campaign_applications`, `ai_agent_runs`, `ai_tool_invocations`, `approval_requests`, `virtual_personas`, `subscriptions`).
- `0001_melodic_calypso.sql` — Phase 1 additive migration:
  - Added `password_reset_tokens` table (SHA-256 `token_hash`, expiry, single-use `used_at`).
  - Extended `sessions` with `csrf_token_hash`, `user_agent`, `last_seen_at`.
  - Extended `brands` with `location`, `contact_email`, `contact_phone`.
  - Extended `campaigns` with `description`, `target_audience`, `creator_niches`, `start_date`, `end_date`.
  - Extended `creator_profiles` with `content_categories`, `audience_size_self_reported`, `audience_region_self_reported`, `audience_provenance`, `contact_phone`.

## Password Hashing Review (`apps/api/src/lib/password.ts`)

- Uses Node 22 built-in `crypto.scrypt` (`N=131072, r=8, p=1`, ~128 MiB RAM per concurrent hash, 16-byte CSPRNG salt, 64-byte key, NFKC normalization, `timingSafeEqual`).
- **Verdict**: Strong OWASP-aligned memory-hard KDF with zero native compilation risk. Never weakened for free-tier compute limits.
- **Resource requirement**: Production hosts should provide **≥ 512 MB RAM** so concurrent signups/logins do not OOM. On login for unknown emails, a dummy `scrypt` verification runs to normalize response timing.

## Session, CSRF, Reset & Rate Limit Security

- **Sessions**: 256-bit CSPRNG opaque token in `HttpOnly`, `SameSite=Lax` cookie (`Secure` automatically enabled in `production`). Only SHA-256 `token_hash` is persisted in PostgreSQL.
- **CSRF**: Synchronizer-token pattern (`X-CSRF-Token` SHA-256 checked against `sessions.csrf_token_hash` with `timingSafeEqual`) plus `Origin` allowlist check on cookie-authenticated mutations. Bearer clients are exempt.
- **Password Reset**: Single-use 256-bit opaque tokens stored as SHA-256 hashes (30 min TTL). Reset confirms inside a transaction, updating password hash and **revoking all active sessions**. No email provider is configured yet, so non-production environments explicitly return `deliveryMode: "dev_unconfigured"` and a preview token; **production never returns the token**, and tokens are **never logged** (also masked by logger `REDACTED_KEYS`).
- **Rate Limiting**: Bounded in-memory fixed-window limiter returning `429 RATE_LIMITED` + `Retry-After` on auth & reset routes. Swap to Redis or a shared DB table before scaling to multiple API replicas.
- **Audit Logging**: Records `auth.register`, `auth.login_succeeded`, `auth.login_failed`, `auth.logout`, `auth.session_revoked`, `auth.password_changed`, `auth.password_reset_requested`, `auth.password_reset_confirmed`, `brand.created`, `brand.updated`, `brand.member_added`, `brand.member_removed`, `campaign.created`, `campaign.updated`, `campaign.archived`, `creator.created`, `creator.updated`, `creator.social_account_saved`, `creator.social_account_removed`.

## Ownership Boundaries & Creator Privacy

- Every brand/campaign/member route verifies session auth + `assertBrandAccess` or `assertBrandOwner` + campaign `brandId` match.
- `toPublicCreatorProfile()` strips `contactEmail`, `contactPhone`, `baseRatePaise`, `totalVerifiedEarningsPaise`, and `ownerUserId` on all discovery list and cross-user reads (and `?view=public` owner previews).
- Social accounts added by creators are forced server-side to `followerProvenance: 'self_reported'` and `isAuthorizedOAuth: false`.

## PostgreSQL Row-Level Security (RLS) Evaluation

Evaluated as defense-in-depth for Phase 1. **Decision: deferred cleanly** until Phase 2+ because safe RLS requires transaction-per-request connection checkout, `SET LOCAL app.user_id` plumbing, a dedicated non-superuser DB role, and bypass paths for unauthenticated login/signup/reset and admin oversight. Shipping partial RLS risks false confidence; instead, strict backend ownership guards plus live PostgreSQL cross-tenant tests enforce isolation today.
