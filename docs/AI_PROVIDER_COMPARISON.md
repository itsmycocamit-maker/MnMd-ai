# AI Provider Comparison & Integration Guide (Verified Dec 2026)

INFLUENCE AI uses a **provider-independent gateway** (`packages/shared/src/ai/gateway.ts`). Zero paid billing is activated, and the default remains `AI_PROVIDER_MODE=mock` until a founder-supplied API key is added server-side.

## Free-Tier Comparison

| Provider                                                                        | Adapter Mode                                        | Key Free-Tier Limits (check live console)                                                              | Paid Fallback Pricing                                                   | Data Privacy & Training Terms                                                                                                                                                                                                                                                                  | Verdict                                            |
| ------------------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| **GroqCloud** (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`, `qwen/qwen3.8-27b`) | `AI_PROVIDER_MODE=groq` (`OpenAICompatibleAdapter`) | No card required. Per-model org caps (~10–30 RPM, 100–1,000 RPD, 8K TPM, 200K TPD depending on model). | Low per-token pay-as-you-go if upgraded later.                          | **Strongest free-tier privacy**: Services Agreement bars training on customer inputs/outputs. Inference payloads not retained by default; **Zero Data Retention (ZDR)** toggle available in Data Controls. Data in US GCP buckets (SCCs available).                                            | **Recommended #1**                                 |
| **Google Gemini API** (`gemini-2.5-flash`)                                      | `AI_PROVIDER_MODE=gemini` (`GeminiRestAdapter`)     | Standing free tier on select models (~5–15 RPM, ~250 RPD in AI Studio).                                | Pay-as-you-go Tier 1 unlocks higher limits and non-training terms.      | **CAUTION on Unpaid Tier**: Google's Gemini API Additional Terms (effective March 23, 2026) state unpaid prompts/responses may be used to improve products and read by human reviewers. Do **not** send confidential/personal data. Adapter hard-locks `privacyApprovedForConfidential=false`. | Secondary (public/demo prompts only unless billed) |
| **OpenRouter** (`:free` models)                                                 | `AI_PROVIDER_MODE=openai_compatible`                | 20 RPM / 50 RPD free (`1,000 RPD` after buying `$10` credits).                                         | Pay-per-token (risk of accidental spend if non-`:free` fallback added). | **CAUTION**: Forwards requests to third-party LLM providers whose training/retention policies vary; OpenRouter disclaims control over upstream handling.                                                                                                                                       | Optional backup                                    |
| **Cloudflare Workers AI**                                                       | `AI_PROVIDER_MODE=openai_compatible`                | `10,000 Neurons/day` free.                                                                             | `$0.011 / 1,000 Neurons` overage.                                       | Requires Cloudflare account ID + API token; verify per-model terms before confidential data.                                                                                                                                                                                                   | Viable edge alternative                            |

Sources consulted:

- [Groq Data Retention & ZDR](https://console.groq.com/docs/your-data) · [Groq Rate Limits](https://console.groq.com/docs/rate-limits)
- [Gemini API Terms](https://aistudio.google.com/docs/terms) · [Gemini Pricing](https://aistudio.google.com/docs/pricing)
- [OpenRouter FAQ](https://openrouter.ai/docs/faq) · [OpenRouter Privacy Policy](https://openrouter.ai/privacy)
- [Cloudflare Workers AI Pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)

## Enabling Live AI Safely (Single External Authorisation Required)

To switch from `mock` mode to **live free-tier AI** using the recommended provider (GroqCloud):

1. Create a free account at `https://console.groq.com` (no credit card needed).
2. In **Data Controls**, enable **Zero Data Retention (ZDR)** so inference inputs/outputs are not logged.
3. Generate an API key (`gsk_...`) and set it **ONLY server-side** (never commit to Git, never prefix with `VITE_`, never paste into chat):
   ```bash
   AI_PROVIDER_MODE=groq
   AI_API_KEY=<your-groq-key>
   AI_MODEL=openai/gpt-oss-120b
   AI_PRIVACY_APPROVED=true   # set true only after confirming ZDR is enabled
   ```
4. Restart the API server. Both `/api/v1/health` and the **AI Marketing Copilot** UI will switch honestly from **`Demo / Mock adapter`** to **`Live: groq:openai/gpt-oss-120b`**.
