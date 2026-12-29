import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { GeminiRestAdapter } from '../src/ai/adapters/gemini.js';
import { OpenAICompatibleAdapter } from '../src/ai/adapters/openai-compatible.js';
import {
  buildDeterministicMockPlan,
  buildSafeBrandContext,
  runBrandCopilot,
  scrubPIIFromText,
} from '../src/ai/copilot.js';
import { createAIRuntime } from '../src/ai/registry.js';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createDatabaseHandle, type DatabaseHandle } from '../src/db/client.js';
import { aiAgentRuns, approvalRequests, auditLogs, brands, users } from '../src/db/schema.js';
import { createLogger } from '../src/lib/logger.js';

const testDbUrl = process.env.TEST_DATABASE_URL;
const runIntegration = Boolean(testDbUrl);

function extractCookies(res: Response): { cookieHeader: string; csrfCookie: string } {
  const rawSetCookie = res.headers.getSetCookie();
  const pairs: string[] = [];
  let csrfCookie = '';
  for (const line of rawSetCookie) {
    const [pair] = line.split(';');
    if (!pair) continue;
    pairs.push(pair.trim());
    if (pair.startsWith('influence_csrf=')) {
      csrfCookie = pair.slice('influence_csrf='.length);
    }
  }
  return { cookieHeader: pairs.join('; '), csrfCookie };
}

describe('AI provider adapters & privacy guardrails (unit)', () => {
  it('falls back honestly to mock when groq or gemini lacks AI_API_KEY', () => {
    const groqRuntime = createAIRuntime({ mode: 'groq', apiKey: undefined });
    expect(groqRuntime.status.activeMode).toBe('mock');
    expect(groqRuntime.status.externalCallsEnabled).toBe(false);
    expect(groqRuntime.status.missingCredentialReason).toContain('AI_API_KEY');

    const geminiRuntime = createAIRuntime({ mode: 'gemini', apiKey: undefined });
    expect(geminiRuntime.status.activeMode).toBe('mock');
    expect(geminiRuntime.status.externalCallsEnabled).toBe(false);
  });

  it('calls Groq openai/gpt-oss-120b with max_completion_tokens, low reasoning effort, and handles 429/errors/timeouts cleanly', async () => {
    const syntheticCred = 'TEST_SYNTHETIC_COMPAT_CRED_001';
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          model: 'openai/gpt-oss-120b',
          choices: [{ finish_reason: 'stop', message: { content: '{"hello":"world"}' } }],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    const adapter = new OpenAICompatibleAdapter({
      providerId: 'groq',
      baseUrl: 'https://api.groq.com/openai/v1',
      apiKey: syntheticCred,
      model: 'openai/gpt-oss-120b',
      privacyApprovedForConfidential: false,
      fetchFn: mockFetch,
    });

    const res = await adapter.generate({
      agentRole: 'brand_strategist',
      prompt: 'Test prompt',
      sensitivity: 'internal',
      correlationId: 'corr-1',
    });
    expect(res.mode).toBe('live');
    expect(res.provenance).toBe('live');
    expect(res.externalCallPerformed).toBe(true);
    const [url, init] = mockFetch.mock.calls[0] ?? [];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${syntheticCred}`);
    const sentBody = JSON.parse(init?.body as string) as Record<string, unknown>;
    expect(sentBody.max_completion_tokens).toBe(4096);
    expect(sentBody.reasoning_effort).toBe('low');
    expect(sentBody.include_reasoning).toBe(false);
    expect(sentBody.response_format).toEqual({ type: 'json_object' });

    // HTTP 401 error must never echo credential
    mockFetch.mockResolvedValueOnce(new Response(`rejected ${syntheticCred}`, { status: 401 }));
    await expect(
      adapter.generate({
        agentRole: 'brand_strategist',
        prompt: 'Auth fail',
        sensitivity: 'internal',
        correlationId: 'corr-2',
      }),
    ).rejects.toThrow('HTTP 401');

    // HTTP 429 rate limit reports Retry-After clearly
    mockFetch.mockResolvedValueOnce(
      new Response('rate limit', { status: 429, headers: { 'Retry-After': '12' } }),
    );
    await expect(
      adapter.generate({
        agentRole: 'brand_strategist',
        prompt: 'Rate limit check',
        sensitivity: 'internal',
        correlationId: 'corr-3',
      }),
    ).rejects.toThrow('AI_PROVIDER_RATE_LIMITED');

    // Truncated output fails closed
    mockFetch.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ finish_reason: 'length', message: { content: '{"partial' } }],
        }),
        { status: 200 },
      ),
    );
    await expect(
      adapter.generate({
        agentRole: 'brand_strategist',
        prompt: 'Truncate check',
        sensitivity: 'internal',
        correlationId: 'corr-4',
      }),
    ).rejects.toThrow('AI_PROVIDER_TRUNCATED');

    // Non-JSON HTTP body fails closed
    mockFetch.mockResolvedValueOnce(new Response('<html>502 bad gateway</html>', { status: 200 }));
    await expect(
      adapter.generate({
        agentRole: 'brand_strategist',
        prompt: 'Malformed check',
        sensitivity: 'internal',
        correlationId: 'corr-5',
      }),
    ).rejects.toThrow('AI_PROVIDER_MALFORMED');

    // AbortError timeout fails closed
    const abortErr = new Error('aborted');
    abortErr.name = 'AbortError';
    mockFetch.mockRejectedValueOnce(abortErr);
    await expect(
      adapter.generate({
        agentRole: 'brand_strategist',
        prompt: 'Timeout check',
        sensitivity: 'internal',
        correlationId: 'corr-6',
      }),
    ).rejects.toThrow('AI_PROVIDER_TIMEOUT');
  });

  it('calls Gemini REST endpoint with x-goog-api-key header (never URL query param) and keeps confidential blocked', async () => {
    const syntheticGeminiCred = 'TEST_SYNTHETIC_GEMINI_CRED_002';
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }],
        }),
        { status: 200 },
      ),
    );

    const adapter = new GeminiRestAdapter({
      apiKey: syntheticGeminiCred,
      model: 'gemini-2.5-flash',
      privacyApprovedForConfidential: false,
      fetchFn: mockFetch,
    });

    const res = await adapter.generate({
      agentRole: 'campaign_strategist',
      prompt: 'Plan test',
      sensitivity: 'internal',
      correlationId: 'corr-g1',
    });
    expect(res.mode).toBe('live');
    const [url, init] = mockFetch.mock.calls[0] ?? [];
    expect(typeof url).toBe('string');
    expect(url).not.toContain(syntheticGeminiCred);
    expect((init?.headers as Record<string, string>)['x-goog-api-key']).toBe(syntheticGeminiCred);
    expect(adapter.privacyApprovedForConfidential).toBe(false);
    expect(adapter.privacyApprovedForPersonalData).toBe(false);
  });

  it('scrubs PII, blocks personal_data even when AI_PRIVACY_APPROVED=true, and guards confidential_business', async () => {
    expect(scrubPIIFromText('Contact founder@example.in or +91 98765 43210 for details.')).toBe(
      'Contact [EMAIL_REDACTED] or [PHONE_REDACTED] for details.',
    );

    const context = buildSafeBrandContext(
      {
        id: '00000000-0000-4000-8000-000000000001',
        ownerUserId: '00000000-0000-4000-8000-000000000002',
        name: 'Chai Roots',
        category: 'Beverages',
        websiteUrl: 'https://chairoots.in',
        description: 'Call +91 98765 88888 or email sales@chairoots.in',
        location: 'Guwahati',
        contactEmail: 'founder-private@chairoots.in',
        contactPhone: '+91 98765 99999',
        countryCode: 'IN',
        defaultCurrency: 'INR',
        provenance: 'self_reported',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
      [],
      [],
    );
    const ctxStr = JSON.stringify(context);
    expect(ctxStr).not.toContain('founder-private@chairoots.in');
    expect(ctxStr).not.toContain('sales@chairoots.in');
    expect(ctxStr).not.toContain('98765 99999');
    expect(ctxStr).not.toContain('98765 88888');

    const unapprovedLive = createAIRuntime({
      mode: 'groq',
      apiKey: 'TEST_SYNTHETIC_GROQ_CRED_003',
      privacyApproved: false,
    });
    await expect(
      runBrandCopilot({
        runtime: unapprovedLive,
        context,
        prompt: 'Analyze internal margin spreadsheet',
        agentRole: 'orchestrator',
        generateStrategy: true,
        containsConfidentialData: true,
        correlationId: 'priv-check',
      }),
    ).rejects.toThrow('PRIVACY_BLOCKED');

    // personal_data remains BLOCKED even when AI_PRIVACY_APPROVED=true!
    const approvedConfidentialOnly = createAIRuntime({
      mode: 'groq',
      apiKey: 'TEST_SYNTHETIC_GROQ_CRED_003',
      privacyApproved: true,
    });
    await expect(
      approvedConfidentialOnly.gateway.run({
        agentRole: 'outreach_assistant',
        prompt: 'Customer list',
        sensitivity: 'personal_data',
        correlationId: 'pii-lock-check',
      }),
    ).rejects.toThrow('PRIVACY_BLOCKED');

    const mockPlan = buildDeterministicMockPlan(
      context,
      'Launch chai campaign',
      'orchestrator',
      20_000_000,
    );
    expect(mockPlan.campaignPlan.totalBudgetPaise).toBe(20_000_000);
    expect(mockPlan.influencerCriteria.matchedPlatformCreators).toHaveLength(0);
    expect(mockPlan.proposedConsequentialActions.length).toBeGreaterThan(0);
  });
});

describe.skipIf(!runIntegration)('Phase 2 Brand Copilot live PostgreSQL integration tests', () => {
  let dbHandle: DatabaseHandle;
  const silentLogger = createLogger('error', () => {
    // Suppress logs
  });

  beforeAll(async () => {
    dbHandle = createDatabaseHandle(testDbUrl);
    expect((await dbHandle.ping()).status).toBe('up');
  });

  afterAll(async () => {
    await dbHandle.close();
  });

  it('persists conversations, strategies, runs, tool invocations, creator matches, approvals, and enforces cross-brand isolation', async () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      AI_PROVIDER_MODE: 'mock',
      RATE_LIMIT_AUTH_MAX: '50',
    });
    const app = createApp({ config, logger: silentLogger, database: dbHandle }).app;
    const ts = Date.now();

    const register = async (prefix: string, role: 'brand_owner' | 'creator') => {
      const res = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `${prefix}-${ts}@example.in`,
          password: 'StrongPassword123',
          displayName: `${prefix} User`,
          role,
        }),
      });
      expect(res.status).toBe(201);
      const { cookieHeader, csrfCookie } = extractCookies(res);
      const body = (await res.json()) as { data: { user: { id: string } } };
      return { userId: body.data.user.id, cookie: cookieHeader, csrf: csrfCookie };
    };

    const brandA = await register('copilot-a', 'brand_owner');
    const brandB = await register('copilot-b', 'brand_owner');
    const creator = await register('copilot-cr', 'creator');

    const creatorRes = await app.request('/api/v1/creators/me', {
      method: 'PUT',
      headers: {
        Cookie: creator.cookie,
        'X-CSRF-Token': creator.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        handle: `skincare_${ts}`,
        displayName: 'Meera Skin',
        niches: ['skincare'],
        primaryLanguage: 'Hinglish',
        contactEmail: 'meera-secret@example.in',
        contactPhone: '+91 90000 55555',
      }),
    });
    expect(creatorRes.status).toBe(200);

    const bARes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: {
        Cookie: brandA.cookie,
        'X-CSRF-Token': brandA.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Lotus Rituals',
        category: 'Skincare',
        location: 'Jaipur',
        contactEmail: 'private@lotus.in',
      }),
    });
    expect(bARes.status).toBe(201);
    const brandAId = ((await bARes.json()) as { data: { id: string } }).data.id;

    await app.request(`/api/v1/brands/${brandAId}/campaigns`, {
      method: 'POST',
      headers: {
        Cookie: brandA.cookie,
        'X-CSRF-Token': brandA.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Winter Glow Push',
        objective: 'Increase D2C sunscreen trials',
        budgetPaise: 12_000_000,
        targetPlatforms: ['instagram'],
        creatorNiches: ['skincare'],
        requiresHumanApproval: false,
      }),
    });

    const convRes = await app.request(`/api/v1/ai/workspaces/${brandAId}/conversations`, {
      method: 'POST',
      headers: {
        Cookie: brandA.cookie,
        'X-CSRF-Token': brandA.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Q1 Launch Strategy', primaryAgentRole: 'orchestrator' }),
    });
    expect(convRes.status).toBe(201);
    const convId = ((await convRes.json()) as { data: { id: string } }).data.id;

    const msgRes = await app.request(
      `/api/v1/ai/workspaces/${brandAId}/conversations/${convId}/messages`,
      {
        method: 'POST',
        headers: {
          Cookie: brandA.cookie,
          'X-CSRF-Token': brandA.csrf,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: 'Plan a 30-day skincare creator campaign in INR with Hinglish hooks.',
          agentRole: 'orchestrator',
          generateStrategy: true,
        }),
      },
    );
    expect(msgRes.status).toBe(201);
    const turn = (
      (await msgRes.json()) as {
        data: {
          assistantMessage: { provenance: string; providerMode: string; content: string };
          strategy: {
            id: string;
            structuredPlan: {
              campaignPlan: { totalBudgetPaise: number };
              influencerCriteria: { matchedPlatformCreators: { handle: string }[] };
            };
          };
          approvalsCreated: { id: string; status: string }[];
        };
      }
    ).data;

    expect(turn.assistantMessage.providerMode).toBe('mock');
    expect(turn.assistantMessage.provenance).toBe('demo');
    expect(turn.assistantMessage.content).toContain('DEMO / SIMULATED');
    expect(turn.strategy.structuredPlan.campaignPlan.totalBudgetPaise).toBe(12_000_000);
    expect(
      turn.strategy.structuredPlan.influencerCriteria.matchedPlatformCreators.some(
        (c) => c.handle === `skincare_${ts}`,
      ),
    ).toBe(true);
    expect(JSON.stringify(turn)).not.toContain('meera-secret@example.in');
    expect(JSON.stringify(turn)).not.toContain('private@lotus.in');
    expect(turn.approvalsCreated.length).toBeGreaterThanOrEqual(2);

    // Cross-brand isolation checks
    expect(
      (
        await app.request(`/api/v1/ai/workspaces/${brandAId}/conversations`, {
          headers: { Cookie: brandB.cookie },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/v1/ai/workspaces/${brandAId}/strategies`, {
          headers: { Cookie: brandB.cookie },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await app.request(`/api/v1/ai/workspaces/${brandAId}/runs`, {
          headers: { Cookie: brandB.cookie },
        })
      ).status,
    ).toBe(403);
    const firstApprovalId = turn.approvalsCreated[0]?.id ?? '';
    expect(
      (
        await app.request(`/api/v1/ai/workspaces/${brandAId}/approvals/${firstApprovalId}/review`, {
          method: 'POST',
          headers: {
            Cookie: brandB.cookie,
            'X-CSRF-Token': brandB.csrf,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ decision: 'approved' }),
        })
      ).status,
    ).toBe(403);

    const approveRes = await app.request(
      `/api/v1/ai/workspaces/${brandAId}/approvals/${firstApprovalId}/review`,
      {
        method: 'POST',
        headers: {
          Cookie: brandA.cookie,
          'X-CSRF-Token': brandA.csrf,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ decision: 'approved', reviewNote: 'Looks good for drafting.' }),
      },
    );
    expect(approveRes.status).toBe(200);
    expect(((await approveRes.json()) as { data: { status: string } }).data.status).toBe(
      'approved',
    );

    expect(
      (
        await app.request(`/api/v1/ai/workspaces/${brandAId}/approvals/${firstApprovalId}/review`, {
          method: 'POST',
          headers: {
            Cookie: brandA.cookie,
            'X-CSRF-Token': brandA.csrf,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ decision: 'rejected' }),
        })
      ).status,
    ).toBe(409);

    const runsRes = await app.request(`/api/v1/ai/workspaces/${brandAId}/runs`, {
      headers: { Cookie: brandA.cookie },
    });
    expect(runsRes.status).toBe(200);
    const runs = ((await runsRes.json()) as { data: { items: { tools: unknown[] }[] } }).data.items;
    expect(runs).toHaveLength(1);
    expect(runs[0]?.tools.length).toBeGreaterThanOrEqual(4);

    const delStrat = await app.request(
      `/api/v1/ai/workspaces/${brandAId}/strategies/${turn.strategy.id}`,
      {
        method: 'DELETE',
        headers: { Cookie: brandA.cookie, 'X-CSRF-Token': brandA.csrf },
      },
    );
    expect(delStrat.status).toBe(200);

    const db = dbHandle.db;
    if (db) {
      const logs = await db
        .select({ action: auditLogs.action })
        .from(auditLogs)
        .where(eq(auditLogs.actorUserId, brandA.userId));
      const actions = logs.map((l) => l.action);
      expect(actions).toContain('ai.conversation_created');
      expect(actions).toContain('ai.copilot_run_completed');
      expect(actions).toContain('ai.approval_approved');
      expect(actions).toContain('ai.strategy_deleted');

      await db.delete(approvalRequests).where(eq(approvalRequests.workspaceId, brandAId));
      await db.delete(aiAgentRuns).where(eq(aiAgentRuns.workspaceId, brandAId));
      await db.delete(users).where(eq(users.id, creator.userId));
      await db.delete(brands).where(eq(brands.ownerUserId, brandA.userId));
      await db.delete(users).where(eq(users.id, brandA.userId));
      await db.delete(users).where(eq(users.id, brandB.userId));
    }
  }, 30_000);
});
