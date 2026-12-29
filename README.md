# INFLUENCE AI

India-first, globally scalable AI-powered influencer marketing platform — **Phase 1 Complete (v0.2.0)**.

> **Repository Privacy Notice**: This repository is intended to stay **private**. If GitHub shows it as Public, switch visibility to **Private** in GitHub Settings → Danger Zone → Change visibility.

## Implemented in Phase 1

- **Complete Authentication & Session Security**: Registration (`brand_owner` / `creator`), Login (dummy-hash timing guard), Logout, `HttpOnly` + `SameSite=Lax` cookies, synchronizer-token CSRF protection (`X-CSRF-Token`), auth rate limiting, session listing & revocation, password change, honest development-only password reset workflow (no fake email delivery, tokens never logged), and PostgreSQL `audit_logs`.
- **Brand Onboarding & Team Management**: Brand creation (with owner membership inside a transaction), profile editing (business name, industry, description, website, location, private contact email/phone), multi-brand switcher, team member management by email.
- **Creator Onboarding & Privacy Separation**: Profile creation/editing (handle, name, location, language, niches, content categories, bio, self-reported audience), self-reported social accounts CRUD (explicitly marked `Unverified / Not OAuth verified`), private contact/rate fields, and live sanitized **Public Profile Preview** (`?view=public`).
- **INR Campaign Management**: Create, view, edit, list (with archived filter), and archive campaigns stored in integer paise (`BIGINT`), with validated dates (`endDate >= startDate`), platforms, target audience, and creator niches.
- **Mobile-first Web Experience**: React 19 + Vite + Tailwind CSS v4 Android-ready PWA with English/Hinglish switcher, Sign In/Register/Reset flows, Brand & Creator dashboards, Account & Sessions page, AI Agent catalog (`MockAIAdapter`), and honest System Health screen.

## Quick Start (Free & Local)

```bash
cp .env.example .env
docker compose up -d
# Uncomment DATABASE_URL in .env
pnpm install
pnpm db:migrate
pnpm dev
```

- Web app: `http://127.0.0.1:5173`
- API server: `http://127.0.0.1:3001/api/v1/health`

## Quality Checks

```bash
pnpm check
TEST_DATABASE_URL=postgresql://influence:influence_local_dev@127.0.0.1:5432/influence_ai pnpm test:unit
DATABASE_URL=postgresql://influence:influence_local_dev@127.0.0.1:5432/influence_ai pnpm test:e2e
```

## Documentation

- [API Reference](docs/API.md)
- [Architecture & Decisions](docs/ARCHITECTURE.md)
- [Database & Security Design](docs/DATABASE_AND_SECURITY.md)
- [AI Agent Architecture](docs/AI_AGENT_ARCHITECTURE.md)
- [Development Status](docs/DEVELOPMENT_STATUS.md)
- [Roadmap](docs/ROADMAP.md)
- [Manual Setup Guide](docs/MANUAL_SETUP.md)
