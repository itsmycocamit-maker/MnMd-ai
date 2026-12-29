import { Capacitor } from '@capacitor/core';
import { Preferences } from '@capacitor/preferences';
import { API_BASE_PATH } from '@influence-ai/shared';

const STORAGE_API_BASE_URL_KEY = 'influence_ai_api_base_url';
const STORAGE_SESSION_TOKEN_KEY = 'influence_ai_session_token';

const buildTimeApiBaseUrl = normalizeBaseUrl(
  (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '',
);

let runtimeApiBaseUrl: string | null = null;
let cachedSessionToken: string | null = null;

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  // Strip accidental trailing /api/v1 if user pasted the full API root.
  if (trimmed.endsWith(API_BASE_PATH)) {
    return trimmed.slice(0, -API_BASE_PATH.length).replace(/\/+$/, '');
  }
  return trimmed;
}

export function isLoopbackOrPrivateHttpHost(hostname: string): boolean {
  if (hostname === '10.0.2.2' || hostname === '127.0.0.1' || hostname === 'localhost') {
    return true;
  }
  return (
    /^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)
  );
}

export interface ApiUrlValidationResult {
  readonly ok: boolean;
  readonly normalized: string;
  readonly isLocalHttp: boolean;
  readonly error?: string;
}

export function validateApiBaseUrl(raw: string): ApiUrlValidationResult {
  const normalized = normalizeBaseUrl(raw);
  if (!normalized) {
    return {
      ok: false,
      normalized: '',
      isLocalHttp: false,
      error: 'Enter an HTTPS backend URL (for example https://api.example.com).',
    };
  }
  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return {
      ok: false,
      normalized: '',
      isLocalHttp: false,
      error: 'That does not look like a valid URL.',
    };
  }
  if (parsed.protocol === 'https:') {
    return {
      ok: true,
      normalized: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
      isLocalHttp: false,
    };
  }
  if (parsed.protocol === 'http:') {
    if (isLoopbackOrPrivateHttpHost(parsed.hostname)) {
      return {
        ok: true,
        normalized: parsed.origin + parsed.pathname.replace(/\/+$/, ''),
        isLocalHttp: true,
      };
    }
    return {
      ok: false,
      normalized: '',
      isLocalHttp: false,
      error:
        'Insecure HTTP is blocked for public hosts. Use HTTPS (only local emulator/dev addresses like http://10.0.2.2:3001 are allowed in debug testing).',
    };
  }
  return {
    ok: false,
    normalized: '',
    isLocalHttp: false,
    error: 'Only https:// URLs (or local debug http://10.0.2.2) are supported.',
  };
}

export async function hydrateRuntimeConfig(): Promise<void> {
  if (!isNativeApp()) {
    runtimeApiBaseUrl = buildTimeApiBaseUrl;
    return;
  }
  try {
    const [storedUrl, storedToken] = await Promise.all([
      Preferences.get({ key: STORAGE_API_BASE_URL_KEY }),
      Preferences.get({ key: STORAGE_SESSION_TOKEN_KEY }),
    ]);
    const candidate = storedUrl.value ? validateApiBaseUrl(storedUrl.value) : null;
    if (candidate?.ok) {
      runtimeApiBaseUrl = candidate.normalized;
    } else {
      runtimeApiBaseUrl = buildTimeApiBaseUrl || '';
    }
    cachedSessionToken = storedToken.value ?? null;
  } catch {
    runtimeApiBaseUrl = buildTimeApiBaseUrl || '';
    cachedSessionToken = null;
  }
}

export function getApiBaseUrl(): string {
  if (runtimeApiBaseUrl !== null) {
    return runtimeApiBaseUrl;
  }
  return buildTimeApiBaseUrl;
}

export function isBackendConfigured(): boolean {
  if (!isNativeApp()) {
    // Web uses same-origin Vite/reverse proxy when VITE_API_BASE_URL is empty.
    return true;
  }
  return getApiBaseUrl().length > 0;
}

export function getApiRoot(): string {
  const base = getApiBaseUrl();
  return `${base}${API_BASE_PATH}`;
}

export async function saveRuntimeApiBaseUrl(rawUrl: string): Promise<ApiUrlValidationResult> {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    runtimeApiBaseUrl = buildTimeApiBaseUrl || '';
    if (isNativeApp()) {
      await Preferences.remove({ key: STORAGE_API_BASE_URL_KEY });
    }
    return {
      ok: true,
      normalized: runtimeApiBaseUrl,
      isLocalHttp: false,
    };
  }
  const validated = validateApiBaseUrl(trimmed);
  if (!validated.ok) {
    return validated;
  }
  runtimeApiBaseUrl = validated.normalized;
  if (isNativeApp()) {
    await Preferences.set({ key: STORAGE_API_BASE_URL_KEY, value: validated.normalized });
  }
  return validated;
}

export function getStoredSessionToken(): string | null {
  return cachedSessionToken;
}

export async function setStoredSessionToken(token: string | null): Promise<void> {
  cachedSessionToken = token;
  if (!isNativeApp()) {
    return;
  }
  if (token) {
    await Preferences.set({ key: STORAGE_SESSION_TOKEN_KEY, value: token });
  } else {
    await Preferences.remove({ key: STORAGE_SESSION_TOKEN_KEY });
  }
}
