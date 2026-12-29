import { type AgentRole, type DataSensitivity } from './agents.js';
import { type DataProvenance } from '../provenance.js';

export interface AIGatewayRequest {
  readonly agentRole: AgentRole;
  readonly prompt: string;
  readonly sensitivity: DataSensitivity;
  readonly correlationId: string;
  readonly allowExternalProvider?: boolean;
}

export interface AIGatewayResponse {
  readonly providerId: string;
  readonly mode: 'mock' | 'disabled' | 'live';
  readonly provenance: DataProvenance;
  readonly content: string;
  readonly externalCallPerformed: boolean;
  readonly disclaimer: string;
}

export interface AIProviderAdapter {
  readonly providerId: string;
  readonly mode: 'mock' | 'disabled' | 'live';
  readonly isExternal: boolean;
  readonly privacyApprovedForConfidential: boolean;
  generate(request: AIGatewayRequest): Promise<AIGatewayResponse>;
}

/**
 * Blocks confidential business data and personal data from leaving the platform
 * to any external AI provider unless explicitly approved after privacy review.
 */
export function isSensitivityAllowedForAdapter(
  sensitivity: DataSensitivity,
  adapter: AIProviderAdapter,
): boolean {
  if (!adapter.isExternal) {
    return true;
  }
  if (sensitivity === 'confidential_business' || sensitivity === 'personal_data') {
    return adapter.privacyApprovedForConfidential;
  }
  return true;
}

/**
 * Deterministic, offline mock adapter used during the foundation phase.
 * Makes zero external network calls, incurs zero cost, and clearly labels
 * every response as simulated demo output.
 */
export class MockAIAdapter implements AIProviderAdapter {
  readonly providerId = 'mock-deterministic-local';
  readonly mode = 'mock' as const;
  readonly isExternal = false;
  readonly privacyApprovedForConfidential = false;

  generate(request: AIGatewayRequest): Promise<AIGatewayResponse> {
    const truncated = request.prompt.trim().slice(0, 140);
    return Promise.resolve({
      providerId: this.providerId,
      mode: this.mode,
      provenance: 'demo',
      content: `[SIMULATED:${request.agentRole}] Foundation mock adapter received prompt (${truncated.length} chars). No external AI provider was called.`,
      externalCallPerformed: false,
      disclaimer:
        'Mock output for architecture testing only. Not live AI analysis and not verified marketing advice.',
    });
  }
}

export interface AIGateway {
  readonly mode: 'mock' | 'disabled' | 'live';
  readonly providerId: string;
  readonly externalCallsEnabled: boolean;
  run(request: AIGatewayRequest): Promise<AIGatewayResponse>;
}

export function createAIGateway(adapter: AIProviderAdapter): AIGateway {
  return {
    mode: adapter.mode,
    providerId: adapter.providerId,
    externalCallsEnabled: adapter.isExternal,
    async run(request: AIGatewayRequest): Promise<AIGatewayResponse> {
      if (adapter.isExternal && request.allowExternalProvider === false) {
        throw new Error(
          'PRIVACY_BLOCKED: External AI provider calls are disabled for this request.',
        );
      }
      if (!isSensitivityAllowedForAdapter(request.sensitivity, adapter)) {
        throw new Error(
          `PRIVACY_BLOCKED: Data classified as "${request.sensitivity}" cannot be sent to external provider "${adapter.providerId}" without privacy approval.`,
        );
      }
      return adapter.generate(request);
    },
  };
}
