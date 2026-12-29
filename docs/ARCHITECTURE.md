# Architecture & Technology Decisions

## Monorepo Layout

```text
packages/shared   -> Shared Zod schemas, TS types, RBAC, provenance, INR currency, AI contracts
apps/api          -> Hono + Node.js 22 REST API (/api/v1), Drizzle ORM + PostgreSQL
apps/web          -> React 19 + Vite + Tailwind CSS v4 + PWA shell (Capacitor-ready)
e2e               -> Playwright smoke tests (Desktop Chrome & Pixel 7 mobile)
docs              -> Architecture, security, AI governance, roadmap, founder setup guide
```

## Key Decisions & Trade-offs

| Area       | Choice                                         | Reason                                                                               | Trade-off                                                   |
| ---------- | ---------------------------------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------- |
| Workspace  | `pnpm` workspaces                              | Fast installs, strict dependency isolation, zero paid tooling                        | Slightly less common than npm for beginners                 |
| Frontend   | React 19 + Vite + Tailwind CSS v4              | Fast builds, mobile-first PWA foundation, easy future Capacitor Android APK wrap     | No SSR by default (not needed for authenticated SaaS shell) |
| Backend    | Hono (`@hono/node-server`)                     | Tiny footprint, Web Standards APIs, TS-native, portable to Node/Docker/edge runtimes | Smaller plugin ecosystem than Express/NestJS                |
| Database   | PostgreSQL 16 + Drizzle ORM                    | Free, relational ownership boundaries, type-safe SQL, zero runtime magic             | Requires running Postgres for persistence                   |
| Validation | Zod (`.strict()` on mutations)                 | Single schema shared by frontend and backend; blocks mass-assignment spoofing        | Minor bundle inclusion in shared package                    |
| Currency   | Integer paise (`BIGINT`)                       | Avoids floating-point rounding bugs; `en-IN` lakh/crore helpers                      | UI converts rupees ↔ paise at edges                         |
| AI Gateway | Provider-independent adapter + `MockAIAdapter` | Zero cost, zero external data leak during foundation phase                           | Live AI analysis deferred until privacy review              |
| Testing    | Vitest + Playwright                            | Fast TS unit/integration tests + real mobile/desktop browser smoke test              | Playwright browser binary needed in CI                      |

## Data Provenance Contract

Every metric or profile field uses an explicit provenance level:

- `demo` — synthetic placeholder data (never used for real campaign decisions)
- `self_reported` — entered by a user, not yet verified
- `verified` — reviewed or snapshotted via an authorised OAuth/API check
- `live` — fetched directly from an authorised external integration

## Modular Boundaries

- `apps/web` never imports `apps/api` or database code; it communicates only over `/api/v1` using types exported by `@influence-ai/shared`.
- `apps/api` enforces Zod validation, session resolution, CSRF verification on cookie mutations, auth rate limiting, RBAC permissions, and tenant ownership inside backend route handlers — never relying on frontend hiding.
- Transactional email delivery is abstracted behind `PasswordResetDeliveryAdapter` (`unconfiguredEmailDeliveryAdapter` currently active; never claims emails were sent).
- Future Android APK packaging can wrap `apps/web/dist` with Capacitor while pointing `VITE_API_BASE_URL` at the deployed HTTPS API origin.

See [docs/API.md](API.md) for the complete `/api/v1` endpoint list.
