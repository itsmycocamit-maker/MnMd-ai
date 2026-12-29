# Development Status

Last updated: First Functional Android APK (v0.4.0)

## Completed & Verified

- **Phase 0 Foundation (`v0.1.0`)**: `pnpm` monorepo, strict TypeScript/ESLint/Prettier, shared RBAC/provenance/INR/AI gateway, Hono `/api/v1`, Drizzle schema (`0000_windy_wither.sql`), PWA shell, CI. **Pushed to `origin/main` (`1c711d0`, `a0b0dc4`).**
- **Phase 1 Auth, Onboarding & Campaign CRUD (`v0.2.0`)**: Registration, login, logout, `HttpOnly` cookies, synchronizer-token CSRF, rate limiting, password reset (`dev_unconfigured` fallback), session management, Brand & team management, Creator onboarding & self-reported socials with sanitized public preview, INR Campaign CRUD/archive, migration `0001_melodic_calypso.sql`, audit logs. **Pushed to `origin/main` (`11ac09f`).**
- **Phase 2 Brand Marketing Copilot (`v0.3.0`)**:
  - Additive Drizzle migration `0002_curious_the_executioner.sql` adding `ai_conversations`, `ai_messages`, and `ai_strategies` (18 tables total).
  - Provider-independent AI REST adapters: `OpenAICompatibleAdapter` (GroqCloud default, OpenRouter, Cloudflare Workers AI, Ollama) and `GeminiRestAdapter` (`x-goog-api-key` header, `privacyApprovedForConfidential=false`). Honest fallback to `MockAIAdapter` (`DEMO / SIMULATED — Not live AI`) when `AI_API_KEY` is absent.
  - Brand Copilot orchestrator (`apps/api/src/ai/copilot.ts`) pulling sanitized brand/campaign/public-creator context from PostgreSQL via `ToolRegistry` (strips private contact emails/phones/rates/earnings), coordinating `orchestrator`, `brand_strategist`, `campaign_strategist`, and `influencer_researcher`, recording `ai_agent_runs` + `ai_tool_invocations`, persisting structured `MarketingStrategyPlan` drafts in INR paise, and queuing consequential actions into `approval_requests`.
  - Human Approval Review API (`POST .../approvals/:approvalId/review`) & UI (`Approve` / `Reject` buttons, reviewer notes, `brand_owner`/`admin` RBAC, audit logs, duplicate-review `409`).
  - Responsive 4-tab desktop & Android UI (`Copilot Chat`, `Strategies`, `Approvals`, `Agents & Runs`) with honest DEMO/LIVE banner.
  - Verified AI provider comparison documented in `docs/AI_PROVIDER_COMPARISON.md`. **Pushed to `origin/main` (`2e52e18`).**
- **Post-Phase 2 Security Audit, Groq Hardening & Copilot Eval Suite (`v0.3.1`)**:
  - Full Git history secret scan (`git log --all -p`): zero real credentials found. Replaced 3 synthetic dummy test strings in `apps/api/test/ai-copilot.test.ts` with unmistakable `TEST_SYNTHETIC_*` placeholders (history intentionally preserved without force-push).
  - Groq `openai/gpt-oss-120b` official API verification & adapter hardening (`max_completion_tokens: 4096`, `reasoning_effort: 'low'`, `include_reasoning: false`, `30s` timeout, explicit `AI_PROVIDER_RATE_LIMITED`, `AI_PROVIDER_MALFORMED`, and `AI_PROVIDER_TRUNCATED` errors, HTTP `429`/`504` route mapping, updated Dec 15, 2026 free-tier limits `10 RPM / 100 RPD / 8K TPM / 200K TPD`).
  - Privacy gate split: `AI_PRIVACY_APPROVED` governs `confidential_business` **only**; `personal_data` always fails closed unless `privacyApprovedForPersonalData === true` (false on all external adapters). Added `scrubPIIFromText()` redacting raw emails and phone numbers before external prompts.
  - 5-business synthetic Indian Copilot evaluation suite (`apps/api/src/ai/eval-suite.ts`, `apps/api/test/copilot-eval.test.ts`, CLI runner `pnpm --filter @influence-ai/api eval:copilot`) covering skincare, clothing, restaurant, electronics retail, and D2C food with 9 strict anti-fabrication and INR-math checks.
  - Copilot UI polish (`apps/web/src/pages/AgentsPage.tsx`): live model display, explicit `personal_data` protection notice, expanded strategy rendering (milestones, content formats, screening checks, KPIs), and `Execution disabled · Review record only` badge on approvals. **Pushed to `origin/main` (`09da450`).**
- **First Functional Android APK (`v0.4.0`)**:
  - Capacitor 7 Android wrapper (`apps/mobile`, app ID `com.influenceai.app`, app name `INFLUENCE AI`, `minSdkVersion 23`, `targetSdkVersion 35`) reusing `@influence-ai/web` directly with branded launcher icons, adaptive icon layers, splash screens, safe-top/bottom insets, `adjustResize` keyboard scrolling, hardware back-button route history, `@capacitor/network` offline banner, and `@capacitor/browser` external link handling.
  - Opt-in native cross-origin Bearer session transport (`X-Auth-Transport: bearer` -> opaque 256-bit token stored in `@capacitor/preferences`, SHA-256 hash in PostgreSQL, instant revocation on logout; web `HttpOnly` cookie auth untouched). Verified by live PG16 test `apps/api/test/mobile-bearer-auth.test.ts`.
  - Release network security strictly enforces HTTPS (`allowBackup="false"`, `usesCleartextTraffic="false"`); debug builds permit cleartext HTTP **only** for `10.0.2.2` / `127.0.0.1` / `localhost`. Environment-aware runtime backend setup screen in `HealthPage.tsx` (never hardcodes `localhost` or embeds secrets).
  - Signed debug APK built and verified (`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`, `4,887,506 bytes`, v1+v2 signatures valid, zero secrets packaged). Note: No Android emulator/KVM exists in this headless Linux VM, so on-device emulator smoke testing remains pending.
  - GitHub APK distribution workflow added (`.github/workflows/android-apk.yml`) uploading `app-debug.apk` as a downloadable artifact (`*.apk` binaries gitignored).
  - Free-tier hosting blueprint added (`Dockerfile`, `.dockerignore`, `render.yaml`, `docs/FREE_HOSTING_SETUP.md`) targeting Render Free Web Service (512 MB RAM, $0, no card) + Neon Free PostgreSQL (1 GB, no expiry, no card).

## Remaining Blockers / External Authorisations Needed

- **Backend Cloud Deployment (Human-only OAuth signup required)**: No production HTTPS backend is deployed yet. Follow `docs/FREE_HOSTING_SETUP.md` (Neon Free DB + Render Free Blueprint — zero credit card required) and enter the resulting HTTPS URL in the app's **System Health → Backend Server Connection** screen.
- **Physical Device / Emulator Verification**: This build container lacks `/dev/kvm` and an Android emulator image; install the downloaded APK on an Android phone or local emulator to complete live on-device smoke testing.
- **Production Release Signing & Secure Keystore Storage**: Future Play Store release should use a dedicated upload key (never committed) and Android Keystore-backed encrypted token storage instead of plain `SharedPreferences`.
- **Live AI API Key (Optional, free tier available)**: No live `AI_API_KEY` / `GROQ_API_KEY` / `GEMINI_API_KEY` is configured in this environment, so runtime and evaluation run in honest `mock` mode (`₹0` cost). Live Groq `openai/gpt-oss-120b` verification requires one founder authorisation: create a free GroqCloud account (`https://console.groq.com`), enable **Zero Data Retention (ZDR)** in Data Controls, and configure `AI_PROVIDER_MODE=groq`, `AI_API_KEY`, `AI_MODEL=openai/gpt-oss-120b`, and `AI_PRIVACY_APPROVED=true` (for `confidential_business` only — `personal_data` stays blocked) server-side.
- **Transactional Email Provider**: `PasswordResetDeliveryAdapter` stays in honest `dev_unconfigured` mode until an email provider is approved.

## Planned (Phase 4+)

- Marketplace creator applications & brand shortlisting workflow.
- Authorised Instagram/YouTube OAuth verification adapters.
- AI Influencer Studio static concepts & disclosure workflows (paid video deferred).
- Admin moderation, user management, and subscription billing UI.
- Signed production Android release (AAB) with EncryptedSharedPreferences / Keystore storage.
