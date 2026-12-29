import type { HealthResponse, PlatformMeta, SupportedLocale } from '@influence-ai/shared';
import { RefreshCw, Server } from 'lucide-react';
import { useState, type SubmitEvent } from 'react';
import { FormAlert } from '../components/FormAlert';
import { StatusIndicator, type HonestStatusKind } from '../components/StatusIndicator';
import { getApiRoot, probeBackendHealth } from '../lib/api';
import { COPY } from '../lib/i18n';
import {
  getApiBaseUrl,
  isBackendConfigured,
  isNativeApp,
  saveRuntimeApiBaseUrl,
  validateApiBaseUrl,
} from '../lib/runtime-config';

interface HealthPageProps {
  readonly locale: SupportedLocale;
  readonly health: HealthResponse | null;
  readonly meta: PlatformMeta | null;
  readonly requestId: string | null;
  readonly latencyMs: number | null;
  readonly httpStatus: number | null;
  readonly error: string | null;
  readonly loading: boolean;
  readonly healthStatus: HonestStatusKind;
  readonly onRefresh: () => void;
  readonly onBackendUrlChanged: () => void;
}

export function HealthPage({
  locale,
  health,
  meta,
  requestId,
  latencyMs,
  httpStatus,
  error,
  loading,
  healthStatus,
  onRefresh,
  onBackendUrlChanged,
}: HealthPageProps) {
  const t = COPY[locale];
  const native = isNativeApp();
  const configured = isBackendConfigured();
  const apiRoot = getApiRoot();

  const [serverInput, setServerInput] = useState(getApiBaseUrl());
  const [testing, setTesting] = useState(false);
  const [probeMsg, setProbeMsg] = useState<{ kind: 'success' | 'error'; text: string } | null>(
    null,
  );

  const handleSaveServerUrl = async (e: SubmitEvent) => {
    e.preventDefault();
    setProbeMsg(null);
    const trimmed = serverInput.trim();
    if (!trimmed) {
      await saveRuntimeApiBaseUrl('');
      setProbeMsg({ kind: 'success', text: 'Cleared custom server URL.' });
      onBackendUrlChanged();
      return;
    }
    const validation = validateApiBaseUrl(trimmed);
    if (!validation.ok) {
      setProbeMsg({ kind: 'error', text: validation.error ?? 'Invalid backend URL.' });
      return;
    }
    setTesting(true);
    try {
      const probe = await probeBackendHealth(validation.normalized);
      await saveRuntimeApiBaseUrl(validation.normalized);
      setServerInput(validation.normalized);
      setProbeMsg({
        kind: probe.ok ? 'success' : 'error',
        text: validation.isLocalHttp
          ? `${probe.message} (Debug local HTTP mode — do not use HTTP for public hosts.)`
          : probe.message,
      });
      onBackendUrlChanged();
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="fade-enter space-y-6">
      <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--ink-tertiary)]">
            {configured ? `${apiRoot}/health` : 'No API endpoint configured'}
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
            {t.healthTitle}
          </h1>
          <p className="max-w-2xl text-sm text-[var(--ink-secondary)]">{t.healthSubtitle}</p>
        </div>

        <button
          id="btn-refresh-health"
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex h-10 w-fit shrink-0 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)] disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>{t.refresh}</span>
        </button>
      </header>

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-[var(--ink-tertiary)]">
              Overall System State
            </div>
            <div className="mt-1 text-lg font-bold text-[var(--ink)]">
              {health
                ? health.status === 'ok'
                  ? 'All configured services operational'
                  : health.status === 'degraded'
                    ? 'Running in degraded mode (database not configured)'
                    : 'One or more critical services are down'
                : !configured
                  ? 'Backend server URL not configured yet'
                  : error
                    ? 'Backend API is unreachable'
                    : 'Checking backend connectivity…'}
            </div>
          </div>
          <StatusIndicator status={healthStatus} />
        </div>

        {error ? (
          <div className="mt-4 rounded-xl border border-[#fca5a5] bg-[#fef2f2] p-4 text-sm text-[#991b1b]">
            <p className="font-semibold">Live check failed</p>
            <p className="mt-1">{error}</p>
            <p className="mt-2 text-xs">
              {native ? (
                <>
                  Enter your deployed HTTPS API URL below (or{' '}
                  <code className="font-mono-tabular">http://10.0.2.2:3001</code> during local
                  Android emulator development).
                </>
              ) : (
                <>
                  Tip: Start the backend with{' '}
                  <code className="font-mono-tabular">pnpm dev:api</code> and ensure Vite proxies{' '}
                  <code className="font-mono-tabular">/api</code> to port 3001.
                </>
              )}
            </p>
          </div>
        ) : null}

        {health ? (
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            <CheckCard
              name="API Server"
              status={health.checks.api.status}
              message={health.checks.api.message}
              detail={`HTTP ${httpStatus ?? '—'} · ${latencyMs ?? '—'} ms`}
            />
            <CheckCard
              name="PostgreSQL Database"
              status={health.checks.database.status}
              message={health.checks.database.message}
              detail={
                health.checks.database.configured
                  ? `Ping: ${health.checks.database.latencyMs ?? '—'} ms`
                  : 'DATABASE_URL unset'
              }
            />
            <CheckCard
              name="AI Gateway"
              status={health.checks.aiGateway.status}
              message={health.checks.aiGateway.message}
              detail={`External calls: ${health.checks.aiGateway.externalCallsEnabled ? 'enabled' : 'disabled'}`}
            />
          </div>
        ) : null}
      </section>

      {native || !configured ? (
        <section className="surface-card space-y-3 rounded-2xl p-5 sm:p-6">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="text-base font-bold text-[var(--ink)]">Backend Server Connection</h2>
          </div>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            This Android build never hardcodes <code className="font-mono-tabular">localhost</code>{' '}
            or bundles database/AI secrets. Enter the HTTPS origin of your deployed INFLUENCE AI
            backend (e.g. <code className="font-mono-tabular">https://your-api.onrender.com</code>
            ), or <code className="font-mono-tabular">http://10.0.2.2:3001</code> when running on an
            Android emulator on your own computer.
          </p>
          {probeMsg ? <FormAlert kind={probeMsg.kind} message={probeMsg.text} /> : null}
          <form
            onSubmit={(e) => void handleSaveServerUrl(e)}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <input
              id="backend-url-input"
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              value={serverInput}
              onChange={(e) => {
                setServerInput(e.target.value);
              }}
              placeholder="https://your-influence-api.onrender.com"
              className="input-base font-mono-tabular flex-1"
            />
            <button
              id="btn-save-backend-url"
              type="submit"
              disabled={testing}
              className="btn-primary shrink-0"
            >
              {testing ? 'Testing…' : 'Save & Test'}
            </button>
          </form>
        </section>
      ) : null}

      {health ? (
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
            Runtime Telemetry
          </h2>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            <TelemetryItem label="Service" value={health.service} mono />
            <TelemetryItem label="Environment" value={health.environment} mono />
            <TelemetryItem label="API Version" value={meta?.apiVersion ?? 'v1'} mono />
            <TelemetryItem label="Default Currency" value={meta?.defaultCurrency ?? 'INR'} mono />
            <TelemetryItem label="Uptime" value={`${health.uptimeSeconds}s`} mono />
            <TelemetryItem label="X-Request-ID" value={requestId ?? '—'} mono />
            <TelemetryItem label="Checked At" value={health.checkedAt} mono />
            <TelemetryItem
              label="Locales"
              value={meta ? meta.supportedLocales.join(', ') : 'en-IN, hi-Latn-IN'}
              mono
            />
            <TelemetryItem
              label="Auth Mode"
              value={meta?.authMode ?? 'session_unconfigured'}
              mono
            />
          </dl>
        </section>
      ) : null}
    </div>
  );
}

function CheckCard({
  name,
  status,
  message,
  detail,
}: {
  readonly name: string;
  readonly status: HonestStatusKind;
  readonly message: string;
  readonly detail: string;
}) {
  return (
    <div className="flex flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-4">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-[var(--ink)]">{name}</h3>
          <StatusIndicator status={status} />
        </div>
        <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">{message}</p>
      </div>
      <div className="font-mono-tabular mt-3 border-t border-[var(--border)] pt-2 text-[11px] text-[var(--ink-tertiary)]">
        {detail}
      </div>
    </div>
  );
}

function TelemetryItem({
  label,
  value,
  mono,
}: {
  readonly label: string;
  readonly value: string;
  readonly mono?: boolean;
}) {
  return (
    <div>
      <dt className="text-xs text-[var(--ink-tertiary)]">{label}</dt>
      <dd
        className={`mt-0.5 break-all text-sm font-medium text-[var(--ink)] ${mono ? 'font-mono-tabular' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
