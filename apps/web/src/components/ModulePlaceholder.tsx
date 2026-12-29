import { Lock, ShieldCheck } from 'lucide-react';
import type { DataProvenance } from '@influence-ai/shared';
import { ProvenanceBadge } from './ProvenanceBadge';

interface ModulePlaceholderProps {
  readonly moduleCode: string;
  readonly title: string;
  readonly phase: string;
  readonly description: string;
  readonly dataBoundary: string;
  readonly provenanceDefaults: readonly DataProvenance[];
  readonly capabilities: readonly {
    readonly title: string;
    readonly detail: string;
    readonly status: 'Schema Ready' | 'RBAC Guarded' | 'Planned';
  }[];
  readonly safetyNote?: string;
}

export function ModulePlaceholder({
  moduleCode,
  title,
  phase,
  description,
  dataBoundary,
  provenanceDefaults,
  capabilities,
  safetyNote,
}: ModulePlaceholderProps) {
  return (
    <div className="fade-enter space-y-6">
      <header className="space-y-2 border-b border-[var(--border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-tertiary)]">
          <span className="font-mono-tabular uppercase tracking-wider">{moduleCode}</span>
          <span>/</span>
          <span>{phase}</span>
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">{title}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          {description}
        </p>
      </header>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="surface-card rounded-2xl p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <Lock className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
            <span>Ownership & Access Boundary</span>
          </div>
          <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">{dataBoundary}</p>
        </div>

        <div className="surface-card rounded-2xl p-5">
          <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
            <ShieldCheck className="h-4 w-4 text-[var(--ok)]" aria-hidden="true" />
            <span>Expected Data Provenance</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {provenanceDefaults.map((level) => (
              <ProvenanceBadge key={level} level={level} />
            ))}
          </div>
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-tertiary)]">
            Simulated or unverified inputs will never be blended into verified analytics.
          </p>
        </div>
      </section>

      <section className="surface-card rounded-2xl p-5 sm:p-6">
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
          Module Capabilities Roadmap
        </h2>
        <div className="divide-y divide-[var(--border)]">
          {capabilities.map((cap) => (
            <div
              key={cap.title}
              className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <h3 className="text-sm font-semibold text-[var(--ink)]">{cap.title}</h3>
                <p className="text-sm text-[var(--ink-secondary)]">{cap.detail}</p>
              </div>
              <span className="inline-flex w-fit shrink-0 items-center rounded-md border border-[var(--border-strong)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                {cap.status}
              </span>
            </div>
          ))}
        </div>
      </section>

      {safetyNote ? (
        <aside className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-sm text-[#92400e]">
          {safetyNote}
        </aside>
      ) : null}
    </div>
  );
}
