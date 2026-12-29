import type { AIGatewayRequest, AIGatewayResponse, AIProviderAdapter } from '@influence-ai/shared';

export interface OpenAICompatibleOptions {
  readonly providerId: string;
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly privacyApprovedForConfidential: boolean;
  readonly privacyApprovedForPersonalData?: boolean;
  readonly maxCompletionTokens?: number;
  readonly timeoutMs?: number;
  readonly fetchFn?: typeof fetch;
}

interface ChatCompletionsBody {
  readonly choices?: {
    readonly message?: {
      readonly content?: string;
    };
    readonly finish_reason?: string;
  }[];
  readonly model?: string;
}

/**
 * Provider-independent REST adapter supporting GroqCloud (`openai/gpt-oss-120b`),
 * OpenRouter, Cloudflare Workers AI, Ollama, or any OpenAI-compatible /chat/completions API.
 *
 * Groq GPT-OSS compatibility (verified Dec 2026):
 * - Uses `max_completion_tokens` (4096 default) so reasoning + JSON never truncate mid-object.
 * - Sets `reasoning_effort: "low"` and `include_reasoning: false` for Groq GPT-OSS models
 *   (valid values: low | medium | high; "none" returns HTTP 400).
 * - Uses `response_format: { type: "json_object" }` paired with strict Zod validation.
 * - API key stays strictly server-side in Authorization header and is never logged or echoed.
 */
export class OpenAICompatibleAdapter implements AIProviderAdapter {
  readonly providerId: string;
  readonly modelId: string;
  readonly mode = 'live' as const;
  readonly isExternal = true;
  readonly privacyApprovedForConfidential: boolean;
  readonly privacyApprovedForPersonalData: boolean;

  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly maxCompletionTokens: number;
  private readonly timeoutMs: number;
  private readonly fetchFn: typeof fetch;

  constructor(options: OpenAICompatibleOptions) {
    this.providerId = options.providerId;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.apiKey = options.apiKey;
    this.modelId = options.model;
    this.privacyApprovedForConfidential = options.privacyApprovedForConfidential;
    this.privacyApprovedForPersonalData = options.privacyApprovedForPersonalData ?? false;
    this.maxCompletionTokens = options.maxCompletionTokens ?? 4096;
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.fetchFn = options.fetchFn ?? fetch;
  }

  async generate(request: AIGatewayRequest): Promise<AIGatewayResponse> {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort();
    }, this.timeoutMs);

    const isGroqGptOss =
      this.providerId === 'groq' && this.modelId.toLowerCase().startsWith('openai/gpt-oss-');

    const payload: Record<string, unknown> = {
      model: this.modelId,
      temperature: 0.35,
      max_completion_tokens: this.maxCompletionTokens,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'You are INFLUENCE AI, an India-first influencer marketing strategist. Always respond with valid JSON matching the requested schema. Never fabricate creator follower counts, engagement rates, or guaranteed ROI. Use INR integer paise for all monetary values.',
        },
        {
          role: 'user',
          content: request.prompt,
        },
      ],
    };

    if (isGroqGptOss) {
      payload.reasoning_effort = 'low';
      payload.include_reasoning = false;
    }

    try {
      const response = await this.fetchFn(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (response.status === 429) {
        const retryAfter = response.headers.get('retry-after');
        const waitHint =
          retryAfter && /^\d+$/.test(retryAfter) ? ` Retry after ${retryAfter}s.` : '';
        throw new Error(
          `AI_PROVIDER_RATE_LIMITED: Provider "${this.providerId}" rate limit reached (HTTP 429).${waitHint}`,
        );
      }

      if (!response.ok) {
        throw new Error(
          `AI_PROVIDER_ERROR: Provider "${this.providerId}" returned HTTP ${response.status}.`,
        );
      }

      let data: ChatCompletionsBody;
      try {
        data = (await response.json()) as ChatCompletionsBody;
      } catch {
        throw new Error(
          `AI_PROVIDER_MALFORMED: Provider "${this.providerId}" returned non-JSON HTTP body.`,
        );
      }

      const choice = data.choices?.[0];
      if (choice?.finish_reason === 'length') {
        throw new Error(
          `AI_PROVIDER_TRUNCATED: Provider "${this.providerId}" truncated completion at token limit.`,
        );
      }

      const content = choice?.message?.content?.trim();
      if (!content) {
        throw new Error(
          `AI_PROVIDER_ERROR: Provider "${this.providerId}" returned an empty completion.`,
        );
      }

      return {
        providerId: `${this.providerId}:${data.model ?? this.modelId}`,
        mode: 'live',
        provenance: 'live',
        content,
        externalCallPerformed: true,
        disclaimer:
          'Generated by live external AI provider. Verify all INR estimates, creator details, and ASCI/AI disclosure compliance before taking action.',
      };
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw new Error(
          `AI_PROVIDER_TIMEOUT: Provider "${this.providerId}" did not respond within ${this.timeoutMs}ms.`,
        );
      }
      if (err instanceof Error && err.message.startsWith('AI_PROVIDER_')) {
        throw err;
      }
      throw new Error(`AI_PROVIDER_ERROR: Request to "${this.providerId}" failed.`);
    } finally {
      clearTimeout(timer);
    }
  }
}
