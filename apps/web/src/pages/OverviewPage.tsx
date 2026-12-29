import {
  formatINRCompactFromPaise,
  MODULE_CATALOG,
  type HealthResponse,
  type PlatformMeta,
  type SupportedLocale,
} from '@influence-ai/shared';
import { ArrowRight, ShieldCheck } from 'lucide-react';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { StatusIndicator, type HonestStatusKind } from '../components/StatusIndicator';
import type { RouteKey } from '../lib/routes';
import { COPY } from '../lib/i18n';

interface OverviewPageProps {
  readonly locale: SupportedLocale;
  readonly health: HealthResponse | null;
  readonly healthError: string | null;
  readonly healthStatus: HonestStatusKind;
  readonly meta: PlatformMeta | null;
  readonly onNavigate: (route: RouteKey) => void;
}

export function OverviewPage({
  locale,
  health,
  healthError,
  healthStatus,
  meta,
  onNavigate,
}: OverviewPageProps) {
  const t = COPY[locale];

  return (
    <div className="fade-enter space-y-8">
      <section className="space-y-4">
        <div className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
          {t.foundationTag} · India-first · Android-ready PWA
        </div>
        <h1 className="max-w-3xl text-3xl font-bold tracking-tight text-[var(--ink)] sm:text-4xl lg:text-[2.6rem] lg:leading-[1.12]">
          {t.overviewTitle}
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          {t.overviewSubtitle}
        </p>
        <div className="flex flex-wrap gap-3 pt-1">
          <button
            type="button"
            onClick={() => {
              onNavigate('health');
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--ink)] px-4 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent)]"
          >
            <span>Inspect System Health</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => {
              onNavigate('agents');
            }}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 text-sm font-semibold text-[var(--ink)] transition-colors hover:border-[var(--ink)]"
          >
            <span>View 7 AI Agent Specs</span>
          </button>
        </div>
      </section>

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-[var(--ink)]">{t.liveSystemTitle}</h2>
          <StatusIndicator status={healthStatus} />
        </div>

        {healthError ? (
          <div className="rounded-xl border border-[#fca5a5] bg-[#fef2f2] p-4 text-sm text-[#991b1b]">
            Backend unreachable: {healthError}. Start the API server (`pnpm dev:api`) and check the
            System Health screen.
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SnapshotCell
              label="API Server"
              value={health ? `v${health.version}` : '—'}
              status={health ? health.checks.api.status : 'checking'}
            />
            <SnapshotCell
              label="PostgreSQL"
              value={
                health?.checks.database.latencyMs !== null &&
                health?.checks.database.latencyMs !== undefined
                  ? `${health.checks.database.latencyMs} ms`
                  : 'Unconfigured'
              }
              status={health ? health.checks.database.status : 'checking'}
            />
            <SnapshotCell
              label="AI Gateway"
              value={health ? health.checks.aiGateway.mode.toUpperCase() : '—'}
              status={health ? health.checks.aiGateway.status : 'checking'}
            />
            <SnapshotCell
              label="Auth Mode"
              value={meta ? (meta.authMode === 'session_db' ? 'DB Sessions' : 'Fail-closed') : '—'}
              status={meta?.authMode === 'session_db' ? 'up' : 'not_configured'}
            />
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--ink-secondary)] sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--ok)]" aria-hidden="true" />
            <span>{t.noFakeDataNote}</span>
          </div>
          <span className="font-mono-tabular shrink-0 text-[var(--ink-tertiary)]">
            INR format sample: {formatINRCompactFromPaise(25_000_000)}
          </span>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[var(--ink)]">
              Five Platform Modules
            </h2>
            <p className="text-sm text-[var(--ink-secondary)]">
              Clean modular boundaries established across shared types, PostgreSQL schema, API, and
              web shell.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <ProvenanceBadge level="demo" />
            <ProvenanceBadge level="self_reported" />
            <ProvenanceBadge level="verified" />
            <ProvenanceBadge level="live" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {MODULE_CATALOG.map((mod) => (
            <button
              key={mod.id}
              type="button"
              onClick={() => {
                onNavigate(mod.id);
              }}
              className="surface-card group flex flex-col justify-between rounded-2xl p-5 text-left transition-all hover:border-[var(--border-strong)] hover:-translate-y-0.5"
            >
              <div>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] font-medium uppercase tracking-wider text-[var(--ink-tertiary)]">
                    {mod.phase}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-[var(--ink-tertiary)] transition-transform group-hover:translate-x-0.5 group-hover:text-[var(--accent)]"
                    aria-hidden="true"
                  />
                </div>
                <h3 className="text-base font-bold text-[var(--ink)]">{mod.name}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
                  {mod.summary}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

function SnapshotCell({
  label,
  value,
  status,
}: {
  readonly label: string;
  readonly value: string;
  readonly status: HonestStatusKind;
}) {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-3.5">
      <div className="text-xs text-[var(--ink-tertiary)]">{label}</div>
      <div className="font-mono-tabular mt-1 text-base font-semibold text-[var(--ink)]">
        {value}
      </div>
      <div className="mt-2">
        <StatusIndicator status={status} />
      </div>
    </div>
  );
}
