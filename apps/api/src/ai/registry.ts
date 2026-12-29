import {
  AGENT_CATALOG,
  MockAIAdapter,
  ToolRegistry,
  createAIGateway,
  type AIGateway,
  type AgentDescriptor,
} from '@influence-ai/shared';
import { z } from 'zod';

export interface AIRuntime {
  readonly gateway: AIGateway;
  readonly toolRegistry: ToolRegistry;
  readonly agents: readonly AgentDescriptor[];
}

export function createAIRuntime(mode: 'mock' | 'disabled'): AIRuntime {
  const toolRegistry = new ToolRegistry();

  // Example read-only & consequential tool declarations proving guardrails.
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
    name: 'outreach.send_external_message',
    description: 'Sends an approved collaboration message to a creator via an authorised channel.',
    riskLevel: 'consequential',
    requiresHumanApproval: true,
    maxSensitivity: 'internal',
    inputSchema: z.object({ recipientId: z.string().uuid(), message: z.string().min(1) }).strict(),
    execute: () =>
      Promise.reject(
        new Error('External outreach requires Phase 2 integration and human approval.'),
      ),
  });

  const adapter =
    mode === 'mock'
      ? new MockAIAdapter()
      : {
          providerId: 'disabled',
          mode: 'disabled' as const,
          isExternal: false,
          privacyApprovedForConfidential: false,
          generate: () => Promise.reject(new Error('AI gateway is disabled by configuration.')),
        };

  return {
    gateway: createAIGateway(adapter),
    toolRegistry,
    agents: AGENT_CATALOG,
  };
}
