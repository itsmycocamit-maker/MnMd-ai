# INFLUENCE AI

India-first, globally scalable AI-powered influencer marketing platform — **Phase 2 Complete (v0.3.0)**.

Repository intentionally kept **PUBLIC** per founder instruction. All API keys, `.env` files, and private credentials stay strictly server-side and excluded via `.gitignore`.

## Implemented Through Phase 2

- **Phase 0 & 1**: Monorepo, strict TS/ESLint/Prettier, complete auth (HttpOnly cookies, CSRF, rate limiting, session revocation, honest dev password reset, `scrypt` `N=131072`), Brand onboarding & team members, Creator onboarding & self-reported socials with sanitized public preview, INR Campaign CRUD/archive.
- **Phase 2 — Brand Marketing Copilot**: Persistent brand-specific AI conversations & saved structured marketing strategies in PostgreSQL (`ai_conversations`, `ai_messages`, `ai_strategies`), sanitized context retrieval via `ToolRegistry`, specialist orchestration (`orchestrator`, `brand_strategist`, `campaign_strategist`, `influencer_researcher`), human approval queue with `Approve`/`Reject` review API & UI, and provider-independent REST adapters for **GroqCloud / OpenAI-compatible** & **Google Gemini** (honestly falling back to `MockAIAdapter` when `AI_API_KEY` is unset).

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

- [AI Provider Comparison & Free-Tier Setup](docs/AI_PROVIDER_COMPARISON.md)
- [API Reference](docs/API.md)
- [Architecture & Decisions](docs/ARCHITECTURE.md)
- [Database & Security Design](docs/DATABASE_AND_SECURITY.md)
- [AI Agent Architecture](docs/AI_AGENT_ARCHITECTURE.md)
- [Development Status](docs/DEVELOPMENT_STATUS.md)
- [Roadmap](docs/ROADMAP.md)
- [Manual Setup Guide](docs/MANUAL_SETUP.md)
