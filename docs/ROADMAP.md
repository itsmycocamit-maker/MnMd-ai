# Product & Engineering Roadmap

## Phase 0 — Foundation (Completed — v0.1.0)

- Clean monorepo, shared contracts, strict TS/lint/format, Hono API, PostgreSQL Drizzle schema & migrations, React/Vite/Tailwind mobile-first PWA shell, honest health view, ownership isolation tests, Playwright smoke test, GitHub Actions CI, and documentation.

## Phase 1 — Authentication, Onboarding & Core CRUD (Completed — v0.2.0)

- Real registration, login, logout, HttpOnly cookies, synchronizer-token CSRF, rate limiting, password reset (honest dev-only fallback), session revocation UI/API, and auth/domain audit logs.
- Brand onboarding, profile editing, and team member management backed by PostgreSQL.
- Creator onboarding, self-reported social accounts, private field separation, and sanitized public preview.
- Campaign CRUD (create, view, edit, list, archive) in INR integer paise with date/budget validation.
- Live PostgreSQL 16 integration suite + desktop/Android Playwright E2E flows.

## Phase 2 — Brand Marketing Copilot & Provider Adapters (Completed — v0.3.0)

- Persistent brand AI conversations, saved structured strategies (INR paise), sanitized Postgres context via `ToolRegistry`.
- Specialist orchestration (`orchestrator`, `brand_strategist`, `campaign_strategist`, `influencer_researcher`) + run/tool history.
- Human approval queue review API & UI (`Approve`/`Reject`, RBAC, audit logs).
- Real Groq/OpenAI-compatible & Gemini REST adapters + honest mock fallback + verified provider privacy comparison (`docs/AI_PROVIDER_COMPARISON.md`).

## Phase 3 — Marketplace Workflow & Authorised Data Integrations (Recommended Next)

- Campaign listing, creator applications, shortlisting, status workflow (`draft` → `pending_approval` → `active` → `completed`).
- Authorised Instagram/YouTube OAuth verification adapters — strictly no scraping or bypassing platform rules.
- Live GroqCloud ZDR key activation (once founder authorises free key) + transactional email provider.

## Phase 4 — AI Influencer Studio (Static Concepts & Disclosures)

- Virtual persona workspace, licensing checklist, scripts/storyboards, disclosure generator.
- Paid video generation remains deferred until revenue/budget justifies it.

## Phase 5 — Admin Operations, Android APK & Global Scale

- Moderation queues, user/role controls, subscription management (INR + USD).
- Capacitor packaging for Android APK.
- Multi-region readiness and formal security audit before public launch.
