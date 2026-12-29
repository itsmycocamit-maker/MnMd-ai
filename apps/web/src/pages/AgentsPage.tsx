import { Bot, ShieldAlert, Wrench } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { StatusIndicator } from '../components/StatusIndicator';
import { fetchAgentCatalog, type AgentCatalogPayload } from '../lib/api';

export function AgentsPage() {
  const [payload, setPayload] = useState<AgentCatalogPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    fetchAgentCatalog(controller.signal)
      .then((res) => {
        setPayload(res.data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(err instanceof Error ? err.message : 'Unable to reach AI catalog endpoint.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <div className="fade-enter space-y-6">
      <header className="space-y-2 border-b border-[var(--border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-tertiary)]">
          <span className="font-mono-tabular uppercase tracking-wider">Module C</span>
          <span>/</span>
          <span>Architecture Ready</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
            AI Marketing Agent
          </h1>
          <StatusIndicator status={error ? 'offline' : loading ? 'checking' : 'mock'} />
        </div>
        <p className="max-w-2xl text-sm leading-relaxed text-[var(--ink-secondary)] sm:text-base">
          Structured multi-agent orchestration backed by a provider-independent gateway, tool
          registry, run history schema, and mandatory human approvals. No live external AI provider
          is enabled in this foundation phase.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-[#fca5a5] bg-[#fef2f2] p-4 text-sm text-[#991b1b]">
          Could not load live agent catalog from{' '}
          <span className="font-mono-tabular">/api/v1/ai/agents</span>: {error}
        </div>
      ) : null}

      {payload ? (
        <>
          <section className="grid gap-4 md:grid-cols-2">
            <div className="surface-card rounded-2xl p-5">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--ink)]">
                  Active Gateway Adapter
                </span>
                <ProvenanceBadge level={payload.provenance} />
              </div>
              <div className="font-mono-tabular text-sm font-medium text-[var(--ink)]">
                {payload.providerId}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                External API calls enabled:{' '}
                <strong>{payload.externalCallsEnabled ? 'Yes' : 'No (₹0 cost)'}</strong>.
                Confidential business data and personal data are blocked from leaving the platform
                until privacy review approval.
              </p>
            </div>

            <div className="surface-card rounded-2xl p-5">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
                <ShieldAlert className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Human Approval Required Actions</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {payload.humanApprovalRequiredActions.map((action) => (
                  <span
                    key={action}
                    className="font-mono-tabular rounded-md border border-[var(--border-strong)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                  >
                    {action}
                  </span>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
              Orchestrator & Specialist Agents ({payload.agents.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {payload.agents.map((agent) => (
                <article key={agent.role} className="surface-card rounded-2xl p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Bot className="h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
                      <h3 className="text-sm font-bold text-[var(--ink)]">{agent.name}</h3>
                    </div>
                    <span className="rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                      {agent.defaultApprovalRequired ? 'Approval gated' : 'Read/Draft'}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {agent.purpose}
                  </p>
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-[var(--ink-tertiary)]">
                    <span>Max sensitivity:</span>
                    <span className="font-mono-tabular">
                      {agent.allowedDataSensitivity.join(', ')}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <Wrench className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Registered Tool Registry ({payload.registeredTools.length})</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {payload.registeredTools.map((tool) => (
                <div
                  key={tool.name}
                  className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold text-[var(--ink)]">
                      {tool.name}
                    </div>
                    <p className="text-xs text-[var(--ink-secondary)]">{tool.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-md border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-medium text-[var(--ink-secondary)]">
                      {tool.riskLevel}
                    </span>
                    {tool.requiresHumanApproval ? (
                      <span className="rounded-md border border-[#fcd34d] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium text-[#92400e]">
                        Human gate
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </>
      ) : null}
    </div>
  );
}
