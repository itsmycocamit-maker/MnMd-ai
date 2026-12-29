# AI Provider Comparison & Integration Guide (Verified Dec 2026)

INFLUENCE AI uses a **provider-independent gateway** (`packages/shared/src/ai/gateway.ts`). Zero paid billing is activated, and the default remains `AI_PROVIDER_MODE=mock` until a founder-supplied API key is added server-side.

## Free-Tier Comparison

| Provider                                                                        | Adapter Mode                                        | Verified Free-Tier Limits (Dec 2026 — check live console)                                                                                                                                       | Paid Fallback Pricing                                                                      | Data Privacy & Training Terms                                                                                                                                                                                                                                                                                                             | Verdict                                   |
| ------------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| **GroqCloud** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`) | `AI_PROVIDER_MODE=groq` (`OpenAICompatibleAdapter`) | No card required. **10 RPM · 100 RPD · 8,000 TPM · 200,000 TPD** per chat model org-wide (updated Dec 15, 2026 on `console.groq.com/docs/rate-limits`). 131K context, 32K max output, ~500 TPS. | `$0.33 / 1M` input, `$0.71 / 1M` output (`openai/gpt-oss-120b`). Prompt caching supported. | Services Agreement prohibits training on customer inputs/outputs. Inference payloads not retained by default; **Zero Data Retention (ZDR)** toggle available in Data Controls. Data in US GCP buckets (SCCs available).                                                                                                                   | **Recommended #1**                        |
| **Google Gemini API** (`gemini-2.5-flash`)                                      | `AI_PROVIDER_MODE=gemini` (`GeminiRestAdapter`)     | Standing free tier on select models (~5–15 RPM, ~250 RPD in AI Studio).                                                                                                                         | Pay-as-you-go Tier 1 unlocks higher limits and non-training terms.                         | **CAUTION on Unpaid Tier**: Google's Gemini API Additional Terms (effective March 23, 2026) state unpaid prompts/responses may be used to improve products and read by human reviewers. Do **not** send confidential/personal data. Adapter hard-locks `privacyApprovedForConfidential=false` and `privacyApprovedForPersonalData=false`. | Secondary (non-confidential prompts only) |
| **OpenRouter** (`:free` models)                                                 | `AI_PROVIDER_MODE=openai_compatible`                | 20 RPM / 50 RPD free (`1,000 RPD` after `$10` credit purchase).                                                                                                                                 | Pay-per-token (risk of accidental spend if non-`:free` fallback added).                    | **CAUTION**: Forwards requests to third-party LLM providers with varying training/retention policies; OpenRouter disclaims control over upstream handling.                                                                                                                                                                                | Optional backup                           |
| **Cloudflare Workers AI**                                                       | `AI_PROVIDER_MODE=openai_compatible`                | `10,000 Neurons/day` free.                                                                                                                                                                      | `$0.011 / 1,000 Neurons` overage.                                                          | Requires Cloudflare account ID + API token; verify per-model terms before confidential data.                                                                                                                                                                                                                                              | Viable edge alternative                   |

## Groq `openai/gpt-oss-120b` Adapter Details

- Endpoint: `POST https://api.groq.com/openai/v1/chat/completions` (`Authorization: Bearer <server-side AI_API_KEY>`)
- Uses **`max_completion_tokens: 4096`** (prevents reasoning tokens from truncating JSON strategies).
- Sets **`reasoning_effort: "low"`** and **`include_reasoning: false`** for Groq GPT-OSS models (valid values are `low` | `medium` | `high`; `"none"` is rejected with HTTP `400`).
- Uses `response_format: { type: "json_object" }` paired with strict Zod `marketingStrategyPlanSchema` validation.
- Maps HTTP `429` cleanly to `AI_PROVIDER_RATE_LIMITED` (`Retry-After` surfaced), timeouts to `504`, and truncated/malformed responses fail closed without leaking credentials.

## Exact Meaning of `AI_PRIVACY_APPROVED`

- `AI_PRIVACY_APPROVED=false` (default): blocks both `confidential_business` **and** `personal_data` from leaving to external AI providers.
- `AI_PRIVACY_APPROVED=true` (for `groq` / `openai_compatible` ONLY after enabling Zero Data Retention): permits **`confidential_business`** strategy context ONLY.
- **`personal_data` (emails, phones, IDs) is ALWAYS blocked** from leaving to external providers regardless of `AI_PRIVACY_APPROVED`. Additionally, `buildSafeBrandContext()` strips private brand/creator contact fields and `scrubPIIFromText()` masks accidental raw emails/phones in prompts and descriptions.

## Enabling Live AI Safely (Single External Authorisation Required)

1. Create a free account at `https://console.groq.com` (no credit card needed).
2. In **Data Controls**, enable **Zero Data Retention (ZDR)**.
3. Generate an API key and set it **ONLY server-side** (never commit to Git, never prefix with `VITE_`, never paste into chat):
   ```bash
   AI_PROVIDER_MODE=groq
   AI_API_KEY=<your-groq-api-key>
   AI_MODEL=openai/gpt-oss-120b
   AI_PRIVACY_APPROVED=true   # permits confidential_business only; personal_data stays blocked
   ```
4. Restart the API server. Both `/api/v1/health` and **AI Marketing Copilot** switch honestly from **`Demo / Mock adapter`** to **`Live: groq:openai/gpt-oss-120b`**.
