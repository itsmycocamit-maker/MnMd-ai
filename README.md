# INFLUENCE AI

India-first, globally scalable AI-powered influencer marketing platform — **Foundation Build (v0.1.0)**.

> **Repository Privacy Notice**: This repository is intended to stay **private**. If GitHub shows it as Public, switch visibility to **Private** in GitHub Settings → Danger Zone → Change visibility.

## What Is Included in This Foundation

- **Monorepo** (`pnpm` workspaces) with strict TypeScript (`strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`).
- **`packages/shared`**: Roles & RBAC permissions, data provenance levels (`demo`, `self_reported`, `verified`, `live`), API envelopes, INR integer-paise currency utilities (lakh/crore formatting), Zod domain schemas, and AI gateway/agent/tool/approval interfaces.
- **`apps/api`**: Lightweight Hono + Node.js 22 backend with `/api/v1` versioning, request IDs, structured JSON logging with secret redaction, strict Zod env validation, security headers, CORS allowlist, honest `/health` & `/health/ready` checks, OWASP-strength `scrypt` password hashing, opaque SHA-256 session tokens, RBAC/ownership middleware, and full Drizzle PostgreSQL schema.
- **`apps/web`**: Mobile-first, Android-ready React 19 + Vite + Tailwind CSS v4 PWA shell with English/Hinglish switcher, module placeholders for all 5 platform areas, live AI agent catalog view, and honest System Health view connected directly to the backend.
- **Tests & CI**: Vitest unit & security ownership isolation tests, Playwright desktop + Android smoke tests, and GitHub Actions CI (including PostgreSQL 16 migration verification).

## Five Platform Modules

1. **Brand Platform** (`/brands`) — Brand profiles, INR budgets, campaigns, discovery & ROI.
2. **Creator Platform** (`/creators`) — Creator profiles, authorised social accounts, applications & INR earnings.
3. **AI Marketing Agent** (`/agents`) — Central Orchestrator + 6 specialist agents, tool registry, and mandatory human approvals.
4. **AI Influencer Studio** (`/studio`) — Virtual personas, licensing, scripts, storyboards & disclosures (paid video deferred).
5. **Admin Platform** (`/admin`) — RBAC-guarded governance, moderation, audit logs & subscriptions.

## Quick Start (Free & Local)

Requires **Node.js 22+** and **pnpm 12+** (Docker optional for local PostgreSQL).

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Web app: `http://127.0.0.1:5173`
- API server: `http://127.0.0.1:3001/api/v1/health`

Without `DATABASE_URL`, the API runs honestly in **degraded (`not_configured`)** mode — zero fake data or fake green indicators.

To start local PostgreSQL 16 and apply migrations:

```bash
docker compose up -d
# Uncomment DATABASE_URL in .env
pnpm db:migrate
```

## Quality Checks

```bash
pnpm check      # format:check, lint, typecheck, unit/security tests, build
pnpm test:e2e   # Playwright desktop + Android smoke test (after pnpm build)
```

## Documentation

- [Architecture & Tech Decisions](docs/ARCHITECTURE.md)
- [Database & Security Design](docs/DATABASE_AND_SECURITY.md)
- [AI Agent Architecture](docs/AI_AGENT_ARCHITECTURE.md)
- [Development Status](docs/DEVELOPMENT_STATUS.md)
- [Roadmap](docs/ROADMAP.md)
- [Manual Setup Guide (Founder-Friendly)](docs/MANUAL_SETUP.md)
