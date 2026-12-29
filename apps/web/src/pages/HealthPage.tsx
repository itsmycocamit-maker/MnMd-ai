import type { HealthResponse, PlatformMeta, SupportedLocale } from '@influence-ai/shared';
import { RefreshCw } from 'lucide-react';
import { StatusIndicator, type HonestStatusKind } from '../components/StatusIndicator';
import { API_ROOT } from '../lib/api';
import { COPY } from '../lib/i18n';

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
}: HealthPageProps) {
  const t = COPY[locale];

  return (
    <div className="fade-enter space-y-6">
      <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1.5">
          <div className="font-mono-tabular text-xs uppercase tracking-wider text-[var(--ink-tertiary)]">
            {API_ROOT}/health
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
              Tip: Start the backend with <code className="font-mono-tabular">pnpm dev:api</code>{' '}
              and ensure Vite proxies <code className="font-mono-tabular">/api</code> to port 3001.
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
