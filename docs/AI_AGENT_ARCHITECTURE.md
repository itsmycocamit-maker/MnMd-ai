# AI Agent Architecture

## 7-Agent Design

1. **Central AI Orchestrator (`orchestrator`)** — Coordinates tasks, maintains scoped `AgentContext`, tracks run history (`ai_agent_runs`), enforces privacy ceilings, and routes consequential actions to `approval_requests`.
2. **Brand Strategist (`brand_strategist`)** — Brand positioning, product USPs, ICP, and INR objectives.
3. **Influencer Researcher & Evaluator (`influencer_researcher`)** — Evaluates creators strictly from authorised sources while preserving `demo` / `self_reported` / `verified` / `live` labels.
4. **Campaign Strategist (`campaign_strategist`)** — Deliverables, milestones, and INR budget plans (cannot commit spend).
5. **Content Strategist (`content_strategist`)** — Briefs, scripts, EN/Hinglish angles, and sponsorship/AI disclosures.
6. **Outreach & Workflow Assistant (`outreach_assistant`)** — Drafts outreach messages and follow-up reminders (cannot send externally without human approval).
7. **Performance Analyst (`performance_analyst`)** — Summarises verified vs demo KPIs without inventing stats.

## Safety Guardrails Enforced in Code

- **Provider-independent gateway** (`packages/shared/src/ai/gateway.ts`): All agent calls go through `createAIGateway(adapter)`. Currently wired to `MockAIAdapter` (local, deterministic, zero cost, `provenance: 'demo'`).
- **Privacy classification gate**: Data tagged `confidential_business` or `personal_data` is **blocked (`PRIVACY_BLOCKED`)** from leaving to any external AI provider unless `privacyApprovedForConfidential === true` after formal privacy review.
- **Tool registry approval check** (`packages/shared/src/ai/tools.ts`): Attempting to register a `consequential` tool with `requiresHumanApproval: false` throws immediately.
- **Human-in-the-loop consequential actions**: `send_external_message`, `spend_budget`, `publish_content`, `modify_contract`, `delete_data`, and `change_user_role` require an explicit `approval_requests` record reviewed by an authorised human.

## Free AI Provider Warning

Free-tier AI APIs often have different data retention or training policies. Do **not** configure a free or paid external AI API key until Project Lead approves the provider's privacy terms and data handling policy.
