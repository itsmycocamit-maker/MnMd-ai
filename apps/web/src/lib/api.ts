import {
  API_BASE_PATH,
  type AIConversationSummary,
  type AIMessageSummary,
  type AIRunSummary,
  type AIStrategySummary,
  type AgentDescriptor,
  type ApprovalRequest,
  type BrandMemberSummary,
  type BrandProfile,
  type CampaignStatus,
  type CampaignSummary,
  type ConsequentialActionType,
  type CreateBrandInput,
  type CreateCampaignInput,
  type CreateConversationInput,
  type CreatorPrivateProfile,
  type CreatorPublicProfile,
  type HealthResponse,
  type LoginInput,
  type PlatformMeta,
  type RegisterInput,
  type ReviewApprovalInput,
  type SendCopilotMessageInput,
  type SessionSummary,
  type SocialAccountSummary,
  type ToolRiskLevel,
  type UpdateBrandInput,
  type UpdateCampaignInput,
  type UpsertCreatorProfileInput,
  type UpsertSocialAccountInput,
  type UserSummary,
} from '@influence-ai/shared';
import {
  getApiRoot,
  getStoredSessionToken,
  isBackendConfigured,
  isNativeApp,
} from './runtime-config';

export { getApiRoot };

export interface ApiFetchResult<T> {
  readonly data: T;
  readonly requestId: string;
  readonly latencyMs: number;
  readonly httpStatus: number;
}

export interface ApiFieldError {
  readonly field?: string;
  readonly message: string;
}

export class ApiClientError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: readonly ApiFieldError[];

  constructor(
    code: string,
    message: string,
    status: number,
    details: readonly ApiFieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export interface AgentCatalogPayload {
  readonly gatewayMode: 'mock' | 'disabled' | 'live';
  readonly configuredMode: string;
  readonly providerId: string;
  readonly modelId: string | null;
  readonly externalCallsEnabled: boolean;
  readonly privacyApprovedForConfidential: boolean;
  readonly privacyApprovedForPersonalData: boolean;
  readonly missingCredentialReason: string | null;
  readonly provenance: 'demo' | 'live';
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

export interface CopilotTurnResponse {
  readonly userMessage: AIMessageSummary;
  readonly assistantMessage: AIMessageSummary;
  readonly strategy: AIStrategySummary | null;
  readonly runId: string;
  readonly approvalsCreated: readonly ApprovalRequest[];
}

export interface AuthPayload {
  readonly user: UserSummary;
  readonly csrfToken: string | null;
  readonly authTransport?: 'cookie' | 'bearer';
  readonly sessionToken?: string;
  readonly brandIds: readonly string[];
  readonly sessionExpiresAt?: string;
  readonly sessionId?: string;
}

interface Envelope<T> {
  readonly ok: boolean;
  readonly data?: T;
  readonly error?: {
    readonly code: string;
    readonly message: string;
    readonly details?: ApiFieldError[];
  };
  readonly meta?: {
    readonly requestId: string;
  };
}

let inMemoryCsrfToken: string | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token;
}

function readCsrfCookie(): string | null {
  const cookies = document.cookie.split(';');
  for (const part of cookies) {
    const trimmed = part.trim();
    if (trimmed.startsWith('influence_csrf=')) {
      return decodeURIComponent(trimmed.slice('influence_csrf='.length));
    }
  }
  return null;
}

export async function probeBackendHealth(baseUrl: string): Promise<{
  readonly ok: boolean;
  readonly status: number;
  readonly latencyMs: number;
  readonly healthStatus?: HealthResponse['status'];
  readonly message: string;
}> {
  const clean = baseUrl.trim().replace(/\/+$/, '');
  const root = clean.endsWith(API_BASE_PATH) ? clean : `${clean}${API_BASE_PATH}`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => {
    controller.abort();
  }, 15_000);
  const start = performance.now();
  try {
    const res = await fetch(`${root}/health`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    const latencyMs = Math.round(performance.now() - start);
    const body = (await res.json()) as Envelope<HealthResponse>;
    if (!body.data) {
      return {
        ok: false,
        status: res.status,
        latencyMs,
        message: `Unexpected response from ${root}/health (HTTP ${res.status}).`,
      };
    }
    return {
      ok: true,
      status: res.status,
      latencyMs,
      healthStatus: body.data.status,
      message: `Connected (HTTP ${res.status}, ${latencyMs} ms, status: ${body.data.status}).`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - start);
    return {
      ok: false,
      status: 0,
      latencyMs,
      message:
        err instanceof Error && err.name === 'AbortError'
          ? 'Connection timed out after 15 seconds (free-tier API may be waking up).'
          : `Could not reach ${root}/health. Check HTTPS URL, CORS, and network access.`,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

async function requestJson<T>(
  path: string,
  options?: {
    readonly method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    readonly body?: unknown;
    readonly signal?: AbortSignal;
    readonly allowNonOkEnvelope?: boolean;
  },
): Promise<ApiFetchResult<T>> {
  if (!isBackendConfigured()) {
    throw new ApiClientError(
      'BACKEND_NOT_CONFIGURED',
      'Backend API URL is not configured yet. Open System Health → Backend Server Connection to enter your HTTPS API endpoint.',
      0,
    );
  }

  const method = options?.method ?? 'GET';
  const start = performance.now();
  const controller = new AbortController();
  const timeout = window.setTimeout(() => {
    controller.abort();
  }, 15_000);

  const onParentAbort = (): void => {
    controller.abort();
  };
  options?.signal?.addEventListener('abort', onParentAbort);

  const native = isNativeApp();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (native) {
    const bearer = getStoredSessionToken();
    if (bearer) {
      headers.Authorization = `Bearer ${bearer}`;
    }
    if (path === '/auth/login' || path === '/auth/register') {
      headers['X-Auth-Transport'] = 'bearer';
    }
  } else if (method !== 'GET') {
    const csrf = inMemoryCsrfToken ?? readCsrfCookie();
    if (csrf) {
      headers['X-CSRF-Token'] = csrf;
    }
  }

  try {
    const init: RequestInit = {
      method,
      headers,
      credentials: native ? 'omit' : 'include',
      signal: controller.signal,
    };
    if (options?.body !== undefined) {
      init.body = JSON.stringify(options.body);
    }
    const response = await fetch(`${getApiRoot()}${path}`, init);
    const latencyMs = Math.round(performance.now() - start);
    const body = (await response.json()) as Envelope<T>;
    const requestId = response.headers.get('X-Request-ID') ?? body.meta?.requestId ?? 'unavailable';

    if (!response.ok && !(options?.allowNonOkEnvelope && body.data !== undefined)) {
      throw new ApiClientError(
        body.error?.code ?? 'INTERNAL_ERROR',
        body.error?.message ?? `Request failed (HTTP ${response.status}).`,
        response.status,
        body.error?.details ?? [],
      );
    }

    if (body.data === undefined) {
      throw new ApiClientError(
        body.error?.code ?? 'INTERNAL_ERROR',
        body.error?.message ?? `Unexpected empty response (HTTP ${response.status}).`,
        response.status,
      );
    }

    return { data: body.data, requestId, latencyMs, httpStatus: response.status };
  } catch (err) {
    if (err instanceof ApiClientError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new ApiClientError(
        'TIMEOUT',
        'Request timed out after 15 seconds. Please check your connection and try again.',
        0,
      );
    }
    throw new ApiClientError(
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Network error reaching backend API.',
      0,
    );
  } finally {
    window.clearTimeout(timeout);
    options?.signal?.removeEventListener('abort', onParentAbort);
  }
}

// Health & Metadata
export const fetchHealth = (signal?: AbortSignal) =>
  requestJson<HealthResponse>('/health', {
    ...(signal ? { signal } : {}),
    allowNonOkEnvelope: true,
  });

export const fetchMeta = (signal?: AbortSignal) =>
  requestJson<PlatformMeta>('/meta', signal ? { signal } : undefined);

export const fetchAgentCatalog = (signal?: AbortSignal) =>
  requestJson<AgentCatalogPayload>('/ai/agents', signal ? { signal } : undefined);

// Auth & Sessions
export const registerUser = (input: RegisterInput) =>
  requestJson<AuthPayload>('/auth/register', { method: 'POST', body: input });

export const loginUser = (input: LoginInput) =>
  requestJson<AuthPayload>('/auth/login', { method: 'POST', body: input });

export const logoutUser = () =>
  requestJson<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });

export const fetchMe = (signal?: AbortSignal) =>
  requestJson<AuthPayload>('/auth/me', signal ? { signal } : undefined);

export const fetchSessions = () =>
  requestJson<{ items: readonly SessionSummary[] }>('/auth/sessions');

export const revokeSessionById = (sessionId: string) =>
  requestJson<{ revoked: boolean; wasCurrent: boolean }>(`/auth/sessions/${sessionId}`, {
    method: 'DELETE',
  });

export const changePassword = (currentPassword: string, newPassword: string) =>
  requestJson<{ changed: boolean }>('/auth/change-password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  });

export const requestPasswordReset = (email: string) =>
  requestJson<{
    message: string;
    deliveryMode: 'email_configured' | 'dev_unconfigured';
    devResetToken?: string;
  }>('/auth/password-reset/request', { method: 'POST', body: { email } });

export const confirmPasswordReset = (token: string, newPassword: string) =>
  requestJson<{ reset: boolean; message: string }>('/auth/password-reset/confirm', {
    method: 'POST',
    body: { token, newPassword },
  });

// Brands & Team Members
export const fetchBrands = () => requestJson<{ items: readonly BrandProfile[] }>('/brands');

export const createBrand = (input: CreateBrandInput) =>
  requestJson<BrandProfile>('/brands', { method: 'POST', body: input });

export const updateBrand = (brandId: string, input: UpdateBrandInput) =>
  requestJson<BrandProfile>(`/brands/${brandId}`, { method: 'PATCH', body: input });

export const fetchBrandMembers = (brandId: string) =>
  requestJson<{ items: readonly BrandMemberSummary[] }>(`/brands/${brandId}/members`);

export const addBrandMember = (brandId: string, email: string) =>
  requestJson<BrandMemberSummary>(`/brands/${brandId}/members`, {
    method: 'POST',
    body: { email },
  });

export const removeBrandMember = (brandId: string, userId: string) =>
  requestJson<{ removed: boolean }>(`/brands/${brandId}/members/${userId}`, { method: 'DELETE' });

// Campaigns
export const fetchCampaigns = (
  brandId: string,
  options?: { readonly includeArchived?: boolean; readonly status?: CampaignStatus },
) => {
  const params = new URLSearchParams();
  if (options?.includeArchived) params.set('includeArchived', 'true');
  if (options?.status) params.set('status', options.status);
  const qs = params.toString();
  return requestJson<{ items: readonly CampaignSummary[] }>(
    `/brands/${brandId}/campaigns${qs ? `?${qs}` : ''}`,
  );
};

export const createCampaign = (brandId: string, input: CreateCampaignInput) =>
  requestJson<CampaignSummary>(`/brands/${brandId}/campaigns`, { method: 'POST', body: input });

export const updateCampaign = (brandId: string, campaignId: string, input: UpdateCampaignInput) =>
  requestJson<CampaignSummary>(`/brands/${brandId}/campaigns/${campaignId}`, {
    method: 'PATCH',
    body: input,
  });

export const archiveCampaign = (brandId: string, campaignId: string) =>
  requestJson<CampaignSummary>(`/brands/${brandId}/campaigns/${campaignId}/archive`, {
    method: 'POST',
  });

// Creators & Social Accounts
export const fetchMyCreatorProfile = () => requestJson<CreatorPrivateProfile>('/creators/me');

export const saveMyCreatorProfile = (input: UpsertCreatorProfileInput) =>
  requestJson<CreatorPrivateProfile>('/creators/me', { method: 'PUT', body: input });

export const saveMySocialAccount = (input: UpsertSocialAccountInput) =>
  requestJson<SocialAccountSummary>('/creators/me/social-accounts', { method: 'PUT', body: input });

export const deleteMySocialAccount = (accountId: string) =>
  requestJson<{ removed: boolean }>(`/creators/me/social-accounts/${accountId}`, {
    method: 'DELETE',
  });

export const fetchCreatorPublicPreview = (creatorId: string) =>
  requestJson<CreatorPublicProfile>(`/creators/${creatorId}?view=public`);

// Brand Marketing Copilot & Human Approvals
export const fetchAIConversations = (brandId: string) =>
  requestJson<{ items: readonly AIConversationSummary[] }>(
    `/ai/workspaces/${brandId}/conversations`,
  );

export const createAIConversation = (brandId: string, input: CreateConversationInput) =>
  requestJson<AIConversationSummary>(`/ai/workspaces/${brandId}/conversations`, {
    method: 'POST',
    body: input,
  });

export const fetchAIConversationDetail = (brandId: string, conversationId: string) =>
  requestJson<{ conversation: AIConversationSummary; messages: readonly AIMessageSummary[] }>(
    `/ai/workspaces/${brandId}/conversations/${conversationId}`,
  );

export const sendAICopilotMessage = (
  brandId: string,
  conversationId: string,
  input: SendCopilotMessageInput,
) =>
  requestJson<CopilotTurnResponse>(
    `/ai/workspaces/${brandId}/conversations/${conversationId}/messages`,
    { method: 'POST', body: input },
  );

export const fetchAIStrategies = (brandId: string) =>
  requestJson<{ items: readonly AIStrategySummary[] }>(`/ai/workspaces/${brandId}/strategies`);

export const deleteAIStrategy = (brandId: string, strategyId: string) =>
  requestJson<{ deleted: boolean }>(`/ai/workspaces/${brandId}/strategies/${strategyId}`, {
    method: 'DELETE',
  });

export const fetchAIRuns = (brandId: string) =>
  requestJson<{ items: readonly AIRunSummary[] }>(`/ai/workspaces/${brandId}/runs`);

export const fetchAIApprovals = (brandId: string) =>
  requestJson<{ items: readonly ApprovalRequest[] }>(`/ai/workspaces/${brandId}/approvals`);

export const reviewAIApproval = (brandId: string, approvalId: string, input: ReviewApprovalInput) =>
  requestJson<ApprovalRequest>(`/ai/workspaces/${brandId}/approvals/${approvalId}/review`, {
    method: 'POST',
    body: input,
  });
