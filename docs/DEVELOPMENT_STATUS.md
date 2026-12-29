# Development Status

Last updated: Phase 2 Complete (v0.3.0)

## Completed & Verified

- **Phase 0 Foundation (`v0.1.0`)**: `pnpm` monorepo, strict TypeScript/ESLint/Prettier, shared RBAC/provenance/INR/AI gateway, Hono `/api/v1`, Drizzle schema (`0000_windy_wither.sql`), PWA shell, CI. **Pushed to `origin/main` (`1c711d0`, `a0b0dc4`).**
- **Phase 1 Auth, Onboarding & Campaign CRUD (`v0.2.0`)**: Registration, login, logout, `HttpOnly` cookies, synchronizer-token CSRF, rate limiting, password reset (`dev_unconfigured` fallback), session management, Brand & team management, Creator onboarding & self-reported socials with sanitized public preview, INR Campaign CRUD/archive, migration `0001_melodic_calypso.sql`, audit logs. **Pushed to `origin/main` (`11ac09f`).**
- **Phase 2 Brand Marketing Copilot (`v0.3.0`)**:
  - Additive Drizzle migration `0002_curious_the_executioner.sql` adding `ai_conversations`, `ai_messages`, and `ai_strategies` (18 tables total).
  - Provider-independent AI REST adapters: `OpenAICompatibleAdapter` (GroqCloud default, OpenRouter, Cloudflare Workers AI, Ollama) and `GeminiRestAdapter` (`x-goog-api-key` header, `privacyApprovedForConfidential=false`). Honest fallback to `MockAIAdapter` (`DEMO / SIMULATED — Not live AI`) when `AI_API_KEY` is absent.
  - Brand Copilot orchestrator (`apps/api/src/ai/copilot.ts`) pulling sanitized brand/campaign/public-creator context from PostgreSQL via `ToolRegistry` (strips private contact emails/phones/rates/earnings), coordinating `orchestrator`, `brand_strategist`, `campaign_strategist`, and `influencer_researcher`, recording `ai_agent_runs` + `ai_tool_invocations`, persisting structured `MarketingStrategyPlan` drafts in INR paise, and queuing consequential actions into `approval_requests`.
  - Human Approval Review API (`POST .../approvals/:approvalId/review`) & UI (`Approve` / `Reject` buttons, reviewer notes, `brand_owner`/`admin` RBAC, audit logs, duplicate-review `409`).
  - Responsive 4-tab desktop & Android UI (`Copilot Chat`, `Strategies`, `Approvals`, `Agents & Runs`) with honest DEMO/LIVE banner.
  - Verified AI provider comparison documented in `docs/AI_PROVIDER_COMPARISON.md`.

## Remaining Blockers / External Authorisations Needed

- **Live AI API Key (Optional, free tier available)**: No live `AI_API_KEY` is configured in this environment, so runtime runs in honest `mock` mode (`₹0` cost). Recommended setup: create a free GroqCloud account (`https://console.groq.com`), enable **Zero Data Retention (ZDR)** in Data Controls, and configure `AI_PROVIDER_MODE=groq`, `AI_API_KEY`, `AI_MODEL=openai/gpt-oss-120b`, and `AI_PRIVACY_APPROVED=true` server-side.
- **Transactional Email Provider**: `PasswordResetDeliveryAdapter` stays in honest `dev_unconfigured` mode until an email provider is approved.
- **Scale items for future phases**: Redis/shared rate limiter, PostgreSQL RLS with transaction-per-request checkout.

## Planned (Phase 3+)

- Marketplace creator applications & brand shortlisting workflow.
- Authorised Instagram/YouTube OAuth verification adapters.
- AI Influencer Studio static concepts & disclosure workflows (paid video deferred).
- Admin moderation, user management, and subscription billing UI.
- Capacitor Android APK packaging.
