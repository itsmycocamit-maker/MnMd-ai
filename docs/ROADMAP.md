# Product & Engineering Roadmap

## Phase 0 — Foundation (Completed in This Session)

- Clean monorepo, shared contracts, strict TS/lint/format, Hono API, PostgreSQL Drizzle schema & migrations, React/Vite/Tailwind mobile-first PWA shell, honest health view, ownership isolation tests, Playwright smoke test, GitHub Actions CI, and documentation.

## Phase 1 — Authentication, Onboarding & Core CRUD (Recommended Next)

- Real registration, login, logout, CSRF protection for cookie sessions, rate limiting, audit logs for auth events.
- Brand onboarding & profile editing UI backed by PostgreSQL.
- Creator onboarding & private/public profile UI backed by PostgreSQL.
- Campaign draft creation & editing in INR (integer paise).
- PostgreSQL integration test suite running against live Postgres (plus RLS evaluation).

## Phase 2 — Marketplace Workflow & Authorised Data Foundations

- Campaign listing, creator applications, shortlisting, status workflow (`draft` → `pending_approval` → `active` → `completed`).
- Authorised social account OAuth adapter interfaces (Instagram/YouTube) — strictly no scraping or bypassing platform rules.
- Clearly labelled `demo` seed fixtures for local UI QA.

## Phase 3 — AI Marketing Agent (Human-Approved Workflows)

- Persistent agent run history and tool invocation logs.
- Interactive approval queue UI for Brands/Creators/Admins.
- Privacy-reviewed AI provider adapter evaluation (only after Project Lead approval).
- First specialist drafts: Brand Strategist & Content Strategist (EN/Hinglish briefs).

## Phase 4 — AI Influencer Studio (Static Concepts & Disclosures)

- Virtual persona workspace, licensing checklist, scripts/storyboards, disclosure generator.
- Paid video generation remains deferred until revenue/budget justifies it.

## Phase 5 — Admin Operations, Android APK & Global Scale

- Moderation queues, user/role controls, subscription management (INR + USD).
- Capacitor packaging for Android APK.
- Multi-region readiness and formal security audit before public launch.
