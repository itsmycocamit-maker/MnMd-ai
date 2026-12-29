import {
  API_BASE_PATH,
  type AgentDescriptor,
  type ConsequentialActionType,
  type HealthResponse,
  type PlatformMeta,
  type ToolRiskLevel,
} from '@influence-ai/shared';

const configuredBase = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? '';
const normalizedBase = configuredBase.replace(/\/+$/, '');
export const API_ROOT = `${normalizedBase}${API_BASE_PATH}`;

export interface ApiFetchResult<T> {
  readonly data: T;
  readonly requestId: string;
  readonly latencyMs: number;
  readonly httpStatus: number;
}

export interface AgentCatalogPayload {
  readonly gatewayMode: 'mock' | 'disabled' | 'live';
  readonly providerId: string;
  readonly externalCallsEnabled: boolean;
  readonly provenance: 'demo';
  readonly humanApprovalRequiredActions: readonly ConsequentialActionType[];
  readonly agents: readonly AgentDescriptor[];
  readonly registeredTools: readonly {
    readonly name: string;
    readonly description: string;
    readonly riskLevel: ToolRiskLevel;
    readonly requiresHumanApproval: boolean;
    readonly maxSensitivity: string;
  }[];
}

interface Envelope<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly error?: {
    readonly code: string;
    readonly message: string;
  };
  readonly meta?: {
    readonly requestId: string;
  };
}

async function requestJson<T>(path: string, signal?: AbortSignal): Promise<ApiFetchResult<T>> {
  const start = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => {
    controller.abort();
  }, 6000);

  const onParentAbort = (): void => {
    controller.abort();
  };
  signal?.addEventListener('abort', onParentAbort);

  try {
    const response = await fetch(`${API_ROOT}${path}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - start);
    const body = (await response.json()) as Envelope<T>;
    const requestId = response.headers.get('X-Request-ID') ?? body.meta?.requestId ?? 'unavailable';

    if (!body.data) {
      throw new Error(
        body.error?.message ?? `Unexpected empty response (HTTP ${response.status}).`,
      );
    }

    return {
      data: body.data,
      requestId,
      latencyMs,
      httpStatus: response.status,
    };
  } finally {
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onParentAbort);
  }
}

export function fetchHealth(signal?: AbortSignal): Promise<ApiFetchResult<HealthResponse>> {
  return requestJson<HealthResponse>('/health', signal);
}

export function fetchMeta(signal?: AbortSignal): Promise<ApiFetchResult<PlatformMeta>> {
  return requestJson<PlatformMeta>('/meta', signal);
}

export function fetchAgentCatalog(
  signal?: AbortSignal,
): Promise<ApiFetchResult<AgentCatalogPayload>> {
  return requestJson<AgentCatalogPayload>('/ai/agents', signal);
}
