# API Reference (`/api/v1`)

All endpoints return a standardized JSON envelope:

- Success: `{ ok: true, data: ..., meta: { requestId, timestamp, version: "v1" } }`
- Error: `{ ok: false, error: { code, message, details? }, meta: { requestId, timestamp, version: "v1" } }`

Cookie-authenticated unsafe requests (`POST`, `PUT`, `PATCH`, `DELETE`) require header `X-CSRF-Token` matching the session's `csrfTokenHash` (exempt: `/auth/register`, `/auth/login`, `/auth/password-reset/request`, `/auth/password-reset/confirm`).

## System

- `GET /api/v1/health` — Honest API, PostgreSQL (`up` / `down` / `not_configured`), and AI gateway (`mock`) status.
- `GET /api/v1/health/ready` — Returns `200` only when PostgreSQL responds; `503` otherwise.
- `GET /api/v1/meta` — Product version, currency (`INR`), locales (`en-IN`, `hi-Latn-IN`), auth/AI modes, modules.
- `GET /api/v1/ai/agents` — 7-agent catalog, active mock adapter disclosure, registered tools.

## Auth & Sessions

- `POST /api/v1/auth/register` — Rate limited; creates `brand_owner` or `creator` account + session + `HttpOnly` cookie + CSRF cookie + audit log. (`admin`/`moderator` self-signup blocked.)
- `POST /api/v1/auth/login` — Rate limited; verifies `scrypt` password hash (with dummy-hash timing mitigation); issues cookies + audit log.
- `POST /api/v1/auth/logout` — Revokes current session, clears cookies, writes audit log.
- `GET /api/v1/auth/me` — Returns current user, brand IDs, CSRF token hint, session ID.
- `GET /api/v1/auth/sessions` — Lists active non-expired sessions for the current user (no token hashes exposed).
- `DELETE /api/v1/auth/sessions/:sessionId` — Revokes one owned session.
- `POST /api/v1/auth/change-password` — Verifies current password, updates hash, revokes other sessions.
- `POST /api/v1/auth/password-reset/request` — Rate limited; generic non-enumerating response. Returns `deliveryMode: "dev_unconfigured"` and `devResetToken` **only when `NODE_ENV !== "production"`**. Never logs reset tokens.
- `POST /api/v1/auth/password-reset/confirm` — Single-use reset token; updates password and revokes **all** sessions.

## Brands, Team & Campaigns (Private, Ownership Checked)

- `GET /api/v1/brands` — List owned & member brands.
- `POST /api/v1/brands` — Create brand + owner `brand_members` row + audit log (transactional).
- `GET /api/v1/brands/:brandId` — Get brand profile (owner/member/admin only).
- `PATCH /api/v1/brands/:brandId` — Update brand profile (owner/admin only).
- `GET /api/v1/brands/:brandId/members` — List brand team members.
- `POST /api/v1/brands/:brandId/members` — Add existing registered user by email as `member` (owner/admin only).
- `DELETE /api/v1/brands/:brandId/members/:userId` — Remove member (cannot remove owner).
- `GET /api/v1/brands/:brandId/campaigns?includeArchived=false&status=...` — List campaigns.
- `POST /api/v1/brands/:brandId/campaigns` — Create campaign (INR integer paise, `endDate >= startDate`).
- `GET /api/v1/brands/:brandId/campaigns/:campaignId` — Get campaign details (checks brand ownership + match).
- `PATCH /api/v1/brands/:brandId/campaigns/:campaignId` — Edit campaign (validates merged date range).
- `POST /api/v1/brands/:brandId/campaigns/:campaignId/archive` — Archive campaign (`status: "archived"`).

## Creators & Self-Reported Social Accounts

- `GET /api/v1/creators` — Public-only discovery list (private fields stripped).
- `GET /api/v1/creators/me` — Own private profile + social accounts.
- `PUT /api/v1/creators/me` — Create/update own profile (strictly `self_reported` provenance).
- `PUT /api/v1/creators/me/social-accounts` — Upsert social handle & self-reported follower count (`isAuthorizedOAuth: false`).
- `DELETE /api/v1/creators/me/social-accounts/:accountId` — Remove own social account.
- `GET /api/v1/creators/:creatorId` — Owner/admin sees private fields; others (or `?view=public`) receive sanitized public profile only.

## Brand Marketing Copilot, Strategies & Approvals (Phase 2)

- `GET /api/v1/ai/workspaces/:brandId/conversations` — List brand AI conversations.
- `POST /api/v1/ai/workspaces/:brandId/conversations` — Create persistent Copilot thread.
- `GET /api/v1/ai/workspaces/:brandId/conversations/:conversationId` — Get conversation & messages.
- `POST /api/v1/ai/workspaces/:brandId/conversations/:conversationId/messages` — Send prompt to `orchestrator`, `brand_strategist`, `campaign_strategist`, or `influencer_researcher`. Reads sanitized Postgres context via `ToolRegistry`, records `ai_agent_runs` + `ai_tool_invocations`, saves structured strategy (`ai_strategies`), and queues consequential actions as `pending` `approval_requests`. Returns `403 PRIVACY_BLOCKED` if confidential data targets an unapproved external provider.
- `GET /api/v1/ai/workspaces/:brandId/strategies` — List saved structured marketing strategies.
- `DELETE /api/v1/ai/workspaces/:brandId/strategies/:strategyId` — Delete a saved strategy.
- `GET /api/v1/ai/workspaces/:brandId/runs` — List orchestration run & tool invocation history.
- `GET / POST /api/v1/ai/workspaces/:brandId/approvals` — Workspace-scoped approval queue.
- `POST /api/v1/ai/workspaces/:brandId/approvals/:approvalId/review` — Approve or reject a pending action (`ai:approve_action` — `brand_owner`/`admin` only; `409` if already reviewed). Records audit log; never auto-executes spend or external sends.

## Admin

- `GET /api/v1/admin/overview` — Guarded by `admin:read_overview` (`403` for brands/creators).
