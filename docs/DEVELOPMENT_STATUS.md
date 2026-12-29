# Development Status

Last updated: Phase 1 Complete (v0.2.0)

## Completed & Verified

- **Phase 0 Foundation** (`pnpm` monorepo, strict TypeScript/ESLint/Prettier, shared RBAC/provenance/INR/AI gateway, Hono `/api/v1`, Drizzle schema + `0000_windy_wither.sql`, PWA shell, CI).
- **Phase 1 Auth & Session Security**: Registration (`brand_owner`/`creator` only), login (timing-safe dummy verify), logout, `HttpOnly` cookies, synchronizer-token CSRF, rate limiting (`429`), session expiration & revocation UI/API, password change, honest dev-only password reset workflow (no fake email, tokens never logged), audit logs, migration `0001_melodic_calypso.sql`.
- **Phase 1 Brand Onboarding & Team**: Create/edit brand profiles (location, private contact details, description, website), team member add/remove by email, transactional owner membership.
- **Phase 1 Creator Onboarding & Privacy**: Create/edit profiles (niches, categories, language, bio, self-reported audience), self-reported social accounts CRUD (never marked OAuth-verified), private contact/rate separation, live sanitized Public Profile Preview.
- **Phase 1 Campaign CRUD**: Create, view, edit, list (with archived filter), archive campaigns using INR integer paise and strict date/budget validation.
- **Web UI**: Functional desktop & Android mobile-first flows with EN/Hinglish switcher, zero decorative dead controls.
- **Documentation**: Updated `README.md`, added `docs/API.md`, updated security/RLS evaluation, roadmap, and status.

## Partially Completed / Blocked

- **Email delivery**: `PasswordResetDeliveryAdapter` interface exists; no transactional email provider configured yet (explicitly returns `deliveryMode: "dev_unconfigured"` outside production and never fakes delivery).
- **Rate limiter**: Single-instance in-memory bounded limiter (sufficient for Phase 1; swap to Redis/shared store before multi-replica scaling).
- **PostgreSQL RLS**: Evaluated and documented; deferred cleanly until transaction-per-request plumbing and non-superuser role setup in Phase 2+.
- **GitHub push**: Held locally because `itsmycocamit-maker/MnMd-ai` is still reported **PUBLIC** by GitHub.

## Planned (Phase 2+)

- Marketplace discovery & campaign applications flow.
- Authorised Instagram/YouTube OAuth verification adapters.
- Transactional email provider (Resend/SES/SMTP) after approval.
- AI Marketing Agent persistent run history, approval queue UI, and privacy-reviewed AI provider evaluation.
- AI Influencer Studio creative workflows (paid video deferred).
- Admin moderation, user management, and subscription billing UI.
- Capacitor Android APK packaging.
