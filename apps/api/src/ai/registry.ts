import {
  AGENT_CATALOG,
  MockAIAdapter,
  ToolRegistry,
  createAIGateway,
  type AIGateway,
  type AIProviderAdapter,
  type AgentDescriptor,
} from '@influence-ai/shared';
import { z } from 'zod';
import type { AIProviderModeEnv } from '../config/env.js';
import { GeminiRestAdapter } from './adapters/gemini.js';
import { OpenAICompatibleAdapter } from './adapters/openai-compatible.js';

export interface AIRuntimeConfig {
  readonly mode: AIProviderModeEnv;
  readonly apiKey?: string | undefined;
  readonly baseUrl?: string | undefined;
  readonly model?: string | undefined;
  readonly privacyApproved?: boolean | undefined;
}

export interface AIRuntimeStatus {
  readonly configuredMode: AIProviderModeEnv;
  readonly activeMode: 'mock' | 'disabled' | 'live';
  readonly providerId: string;
  readonly modelId: string | null;
  readonly externalCallsEnabled: boolean;
  readonly privacyApprovedForConfidential: boolean;
  readonly missingCredentialReason: string | null;
}

export interface AIRuntime {
  readonly gateway: AIGateway;
  readonly toolRegistry: ToolRegistry;
  readonly agents: readonly AgentDescriptor[];
  readonly status: AIRuntimeStatus;
}

export const DEFAULT_GROQ_BASE_URL = 'https://api.groq.com/openai/v1';
export const DEFAULT_GROQ_MODEL = 'openai/gpt-oss-120b';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

export function createAIRuntime(input: AIRuntimeConfig | 'mock' | 'disabled'): AIRuntime {
  const config: AIRuntimeConfig = typeof input === 'string' ? { mode: input } : input;
  const toolRegistry = new ToolRegistry();

  // Read-only context & catalog tools
  toolRegistry.register({
    name: 'catalog.list_agents',
    description: 'Lists configured specialist agents and their data sensitivity ceilings.',
    riskLevel: 'read_only',
    requiresHumanApproval: false,
    maxSensitivity: 'public',
    inputSchema: z.object({}).strict(),
    execute: () => Promise.resolve(AGENT_CATALOG),
  });

  toolRegistry.register({
    name: 'brand.get_context',
    description:
      'Retrieves non-PII brand workspace context (strips private contact email and phone) for planning.',
    riskLevel: 'read_only',
    requiresHumanApproval: false,
    maxSensitivity: 'internal',
    inputSchema: z.object({ brandId: z.string().uuid() }).strict(),
    execute: () => Promise.resolve({ note: 'Executed by scoped Copilot orchestrator.' }),
  });

  toolRegistry.register({
    name: 'campaign.list_summary',
    description: 'Summarises active and draft campaigns for the owning brand workspace.',
    riskLevel: 'read_only',
    requiresHumanApproval: false,
    maxSensitivity: 'internal',
    inputSchema: z.object({ brandId: z.string().uuid() }).strict(),
    execute: () => Promise.resolve({ note: 'Executed by scoped Copilot orchestrator.' }),
  });

  toolRegistry.register({
    name: 'creator.search_public',
    description:
      'Reads sanitized public creator profiles (no contact details, base rates, or earnings) for shortlisting criteria.',
    riskLevel: 'read_only',
    requiresHumanApproval: false,
    maxSensitivity: 'public',
    inputSchema: z.object({ niche: z.string().optional() }).strict(),
    execute: () => Promise.resolve({ note: 'Executed by scoped Copilot orchestrator.' }),
  });

  // Draft tool — saves structured plan inside workspace without external side effects
  toolRegistry.register({
    name: 'strategy.save_draft',
    description:
      'Persists a structured marketing strategy draft inside the owning brand workspace.',
    riskLevel: 'draft_write',
    requiresHumanApproval: false,
    maxSensitivity: 'internal',
    inputSchema: z.object({ title: z.string().min(2) }).strict(),
    execute: () => Promise.resolve({ note: 'Persisted by Copilot orchestrator.' }),
  });

  // Consequential tools — MUST require human approval
  toolRegistry.register({
    name: 'outreach.send_external_message',
    description: 'Sends an approved collaboration message to a creator via an authorised channel.',
    riskLevel: 'consequential',
    requiresHumanApproval: true,
    maxSensitivity: 'internal',
    inputSchema: z.object({ recipientId: z.string().uuid(), message: z.string().min(1) }).strict(),
    execute: () =>
      Promise.reject(
        new Error(
          'External outreach requires explicit human approval and Phase 3 channel integration.',
        ),
      ),
  });

  toolRegistry.register({
    name: 'campaign.commit_budget_spend',
    description: 'Commits real INR campaign budget spend or payment transfer.',
    riskLevel: 'consequential',
    requiresHumanApproval: true,
    maxSensitivity: 'internal',
    inputSchema: z
      .object({ campaignId: z.string().uuid(), amountPaise: z.number().int().positive() })
      .strict(),
    execute: () =>
      Promise.reject(
        new Error(
          'Real budget commitments require explicit human approval and payment integration.',
        ),
      ),
  });

  let adapter: AIProviderAdapter;
  let modelId: string | null = null;
  let missingCredentialReason: string | null = null;
  const privacyApproved = config.privacyApproved ?? false;

  if (config.mode === 'disabled') {
    adapter = {
      providerId: 'disabled',
      mode: 'disabled',
      isExternal: false,
      privacyApprovedForConfidential: false,
      generate: () => Promise.reject(new Error('AI gateway is disabled by configuration.')),
    };
  } else if (config.mode === 'groq') {
    if (!config.apiKey) {
      adapter = new MockAIAdapter();
      missingCredentialReason =
        'AI_PROVIDER_MODE=groq is selected, but server-side AI_API_KEY is not set. Running deterministic local mock adapter instead.';
    } else {
      modelId = config.model ?? DEFAULT_GROQ_MODEL;
      adapter = new OpenAICompatibleAdapter({
        providerId: 'groq',
        baseUrl: config.baseUrl ?? DEFAULT_GROQ_BASE_URL,
        apiKey: config.apiKey,
        model: modelId,
        privacyApprovedForConfidential: privacyApproved,
      });
    }
  } else if (config.mode === 'openai_compatible') {
    if (!config.apiKey || !config.baseUrl || !config.model) {
      adapter = new MockAIAdapter();
      missingCredentialReason =
        'AI_PROVIDER_MODE=openai_compatible requires server-side AI_API_KEY, AI_BASE_URL, and AI_MODEL. Running deterministic local mock adapter instead.';
    } else {
      modelId = config.model;
      adapter = new OpenAICompatibleAdapter({
        providerId: 'openai_compatible',
        baseUrl: config.baseUrl,
        apiKey: config.apiKey,
        model: modelId,
        privacyApprovedForConfidential: privacyApproved,
      });
    }
  } else if (config.mode === 'gemini') {
    if (!config.apiKey) {
      adapter = new MockAIAdapter();
      missingCredentialReason =
        'AI_PROVIDER_MODE=gemini is selected, but server-side AI_API_KEY is not set. Running deterministic local mock adapter instead.';
    } else {
      modelId = config.model ?? DEFAULT_GEMINI_MODEL;
      // Unpaid Gemini API allows training/review; never silently mark confidential-safe.
      adapter = new GeminiRestAdapter({
        apiKey: config.apiKey,
        model: modelId,
        privacyApprovedForConfidential: false,
      });
    }
  } else {
    adapter = new MockAIAdapter();
    missingCredentialReason =
      'No external AI provider key configured (AI_PROVIDER_MODE=mock). Using free local deterministic adapter — zero external calls or charges.';
  }

  return {
    gateway: createAIGateway(adapter),
    toolRegistry,
    agents: AGENT_CATALOG,
    status: {
      configuredMode: config.mode,
      activeMode: adapter.mode,
      providerId: adapter.providerId,
      modelId,
      externalCallsEnabled: adapter.isExternal,
      privacyApprovedForConfidential: adapter.privacyApprovedForConfidential,
      missingCredentialReason,
    },
  };
}
