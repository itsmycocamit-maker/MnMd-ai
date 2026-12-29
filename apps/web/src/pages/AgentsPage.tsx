import {
  formatINRFromPaise,
  type AIConversationSummary,
  type AIMessageSummary,
  type AIRunSummary,
  type AIStrategySummary,
  type ApprovalRequest,
  type BrandProfile,
  type CopilotSpecialistRole,
} from '@influence-ai/shared';
import {
  Bot,
  CheckCircle2,
  FileText,
  History,
  MessageSquarePlus,
  Send,
  ShieldAlert,
  Trash2,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useCallback, useEffect, useState, type SubmitEvent } from 'react';
import { FormAlert, errorMessageFromUnknown } from '../components/FormAlert';
import { ProvenanceBadge } from '../components/ProvenanceBadge';
import { StatusIndicator } from '../components/StatusIndicator';
import {
  createAIConversation,
  deleteAIStrategy,
  fetchAIApprovals,
  fetchAIConversationDetail,
  fetchAIConversations,
  fetchAIRuns,
  fetchAIStrategies,
  fetchAgentCatalog,
  fetchBrands,
  reviewAIApproval,
  sendAICopilotMessage,
  type AgentCatalogPayload,
} from '../lib/api';
import { useAuth } from '../lib/auth';
import type { RouteKey } from '../lib/routes';

type CopilotTab = 'chat' | 'strategies' | 'approvals' | 'agents';

const SPECIALIST_OPTIONS: readonly {
  readonly role: CopilotSpecialistRole;
  readonly label: string;
  readonly hint: string;
}[] = [
  {
    role: 'orchestrator',
    label: 'Orchestrator (All 3)',
    hint: 'Brand + Campaign + Creator Research',
  },
  { role: 'brand_strategist', label: 'Brand Strategist', hint: 'Positioning & messaging' },
  {
    role: 'campaign_strategist',
    label: 'Campaign Strategist',
    hint: 'INR budget split & milestones',
  },
  {
    role: 'influencer_researcher',
    label: 'Influencer Researcher',
    hint: 'Criteria & public creator match',
  },
];

export function AgentsPage({ onNavigate }: { readonly onNavigate?: (route: RouteKey) => void }) {
  const { user } = useAuth();
  const [tab, setTab] = useState<CopilotTab>('chat');
  const [catalog, setCatalog] = useState<AgentCatalogPayload | null>(null);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);

  // Brand Copilot workspace state
  const [brands, setBrands] = useState<readonly BrandProfile[]>([]);
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<readonly AIConversationSummary[]>([]);
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<readonly AIMessageSummary[]>([]);
  const [strategies, setStrategies] = useState<readonly AIStrategySummary[]>([]);
  const [approvals, setApprovals] = useState<readonly ApprovalRequest[]>([]);
  const [runs, setRuns] = useState<readonly AIRunSummary[]>([]);

  const [prompt, setPrompt] = useState('');
  const [agentRole, setAgentRole] = useState<CopilotSpecialistRole>('orchestrator');
  const [generateStrategy, setGenerateStrategy] = useState(true);
  const [containsConfidential, setContainsConfidential] = useState(false);
  const [budgetRupees, setBudgetRupees] = useState('');
  const [sending, setSending] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [expandedStrategyId, setExpandedStrategyId] = useState<string | null>(null);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspaceSuccess, setWorkspaceSuccess] = useState<string | null>(null);

  const canUseBrandCopilot =
    user?.role === 'brand_owner' || user?.role === 'brand_member' || user?.role === 'admin';
  const canApprove = user?.role === 'brand_owner' || user?.role === 'admin';

  useEffect(() => {
    const controller = new AbortController();
    fetchAgentCatalog(controller.signal)
      .then((res) => {
        setCatalog(res.data);
        setCatalogError(null);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setCatalogError(
          err instanceof Error ? err.message : 'Unable to reach AI catalog endpoint.',
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setCatalogLoading(false);
      });
    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    if (!user || !canUseBrandCopilot) {
      setBrands([]);
      setSelectedBrandId(null);
      return;
    }
    fetchBrands()
      .then((res) => {
        setBrands(res.data.items);
        if (res.data.items.length > 0) {
          setSelectedBrandId((prev) => prev ?? res.data.items[0]?.id ?? null);
        }
      })
      .catch((err: unknown) => {
        setWorkspaceError(errorMessageFromUnknown(err));
      });
  }, [user, canUseBrandCopilot]);

  const loadWorkspaceData = useCallback(async (brandId: string) => {
    try {
      const [convRes, stratRes, appRes, runRes] = await Promise.all([
        fetchAIConversations(brandId),
        fetchAIStrategies(brandId),
        fetchAIApprovals(brandId),
        fetchAIRuns(brandId),
      ]);
      setConversations(convRes.data.items);
      setStrategies(stratRes.data.items);
      setApprovals(appRes.data.items);
      setRuns(runRes.data.items);
      if (convRes.data.items.length > 0) {
        setActiveConvId((prev) =>
          prev && convRes.data.items.some((c) => c.id === prev)
            ? prev
            : (convRes.data.items[0]?.id ?? null),
        );
      } else {
        setActiveConvId(null);
        setMessages([]);
      }
      setWorkspaceError(null);
    } catch (err) {
      setWorkspaceError(errorMessageFromUnknown(err));
    }
  }, []);

  useEffect(() => {
    if (selectedBrandId) {
      void loadWorkspaceData(selectedBrandId);
    }
  }, [selectedBrandId, loadWorkspaceData]);

  useEffect(() => {
    if (!selectedBrandId || !activeConvId) {
      setMessages([]);
      return;
    }
    fetchAIConversationDetail(selectedBrandId, activeConvId)
      .then((res) => {
        setMessages(res.data.messages);
      })
      .catch((err: unknown) => {
        setWorkspaceError(errorMessageFromUnknown(err));
      });
  }, [selectedBrandId, activeConvId]);

  const handleNewConversation = async () => {
    if (!selectedBrandId) return;
    setWorkspaceError(null);
    setWorkspaceSuccess(null);
    try {
      const brand = brands.find((b) => b.id === selectedBrandId);
      const res = await createAIConversation(selectedBrandId, {
        title: `${brand?.name ?? 'Brand'} Strategy — ${new Date().toLocaleDateString('en-IN')}`,
        primaryAgentRole: agentRole,
      });
      setConversations((prev) => [res.data, ...prev]);
      setActiveConvId(res.data.id);
      setMessages([]);
      setTab('chat');
    } catch (err) {
      setWorkspaceError(errorMessageFromUnknown(err));
    }
  };

  const handleSendPrompt = async (e: SubmitEvent) => {
    e.preventDefault();
    if (!selectedBrandId || prompt.trim().length < 5) return;
    setWorkspaceError(null);
    setWorkspaceSuccess(null);
    setSending(true);
    try {
      let targetConvId = activeConvId;
      if (!targetConvId) {
        const created = await createAIConversation(selectedBrandId, {
          title: prompt.trim().slice(0, 60),
          primaryAgentRole: agentRole,
        });
        targetConvId = created.data.id;
        setConversations((prev) => [created.data, ...prev]);
        setActiveConvId(targetConvId);
      }

      const preferredBudgetPaise = budgetRupees.trim()
        ? Math.round(Number(budgetRupees) * 100)
        : undefined;

      const res = await sendAICopilotMessage(selectedBrandId, targetConvId, {
        prompt: prompt.trim(),
        agentRole,
        generateStrategy,
        containsConfidentialData: containsConfidential,
        ...(preferredBudgetPaise !== undefined &&
        Number.isSafeInteger(preferredBudgetPaise) &&
        preferredBudgetPaise >= 0
          ? { preferredBudgetPaise }
          : {}),
      });

      setMessages((prev) => [...prev, res.data.userMessage, res.data.assistantMessage]);
      setPrompt('');
      await loadWorkspaceData(selectedBrandId);
      if (res.data.strategy) {
        setExpandedStrategyId(res.data.strategy.id);
        setWorkspaceSuccess(
          `Saved structured strategy draft and queued ${res.data.approvalsCreated.length} action(s) for human approval.`,
        );
      } else {
        setWorkspaceSuccess('Copilot reply saved.');
      }
    } catch (err) {
      setWorkspaceError(errorMessageFromUnknown(err));
    } finally {
      setSending(false);
    }
  };

  const handleDeleteStrategy = async (strategyId: string) => {
    if (!selectedBrandId) return;
    setWorkspaceError(null);
    try {
      await deleteAIStrategy(selectedBrandId, strategyId);
      await loadWorkspaceData(selectedBrandId);
      setWorkspaceSuccess('Saved strategy deleted.');
    } catch (err) {
      setWorkspaceError(errorMessageFromUnknown(err));
    }
  };

  const handleReviewApproval = async (approvalId: string, decision: 'approved' | 'rejected') => {
    if (!selectedBrandId) return;
    setWorkspaceError(null);
    setWorkspaceSuccess(null);
    try {
      const note = reviewNotes[approvalId]?.trim();
      await reviewAIApproval(selectedBrandId, approvalId, {
        decision,
        ...(note ? { reviewNote: note } : {}),
      });
      await loadWorkspaceData(selectedBrandId);
      setWorkspaceSuccess(
        decision === 'approved'
          ? 'Action marked Approved (no external message or payment executed automatically).'
          : 'Action rejected.',
      );
    } catch (err) {
      setWorkspaceError(errorMessageFromUnknown(err));
    }
  };

  const pendingApprovalsCount = approvals.filter((a) => a.status === 'pending').length;

  return (
    <div className="fade-enter space-y-6">
      <header className="space-y-3 border-b border-[var(--border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ink-tertiary)]">
          <span className="font-mono-tabular uppercase tracking-wider">Module C · Phase 2</span>
          <span>/</span>
          <span>Brand Marketing Copilot</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl">
            AI Marketing Copilot
          </h1>
          <StatusIndicator
            status={
              catalogError
                ? 'offline'
                : catalogLoading
                  ? 'checking'
                  : catalog?.gatewayMode === 'live'
                    ? 'up'
                    : 'mock'
            }
            labelOverride={
              catalog?.gatewayMode === 'live'
                ? `Live: ${catalog.providerId}${catalog.modelId ? ` (${catalog.modelId})` : ''}`
                : catalog
                  ? 'Demo / Mock adapter'
                  : undefined
            }
          />
        </div>

        {catalog?.gatewayMode === 'live' ? (
          <div className="rounded-xl border border-[#5eead4] bg-[#f0fdfa] px-3.5 py-2.5 text-xs leading-relaxed text-[#115e59]">
            <strong>Live External AI Active:</strong> Using {catalog.providerId}
            {catalog.modelId ? ` (${catalog.modelId})` : ''}. Personal data (emails, phone numbers)
            is always stripped and blocked from external calls regardless of{' '}
            <code>AI_PRIVACY_APPROVED</code>.
          </div>
        ) : catalog ? (
          <div className="rounded-xl border border-[#fcd34d] bg-[#fffbeb] px-3.5 py-2.5 text-xs leading-relaxed text-[#92400e]">
            <strong>Simulated Demo Mode (₹0 cost):</strong>{' '}
            {catalog.missingCredentialReason ?? 'No live external AI key configured.'} Drafts
            generated below are structured deterministic plans using your real PostgreSQL brand &
            campaign data — <strong>never presented as live AI</strong>.
          </div>
        ) : null}

        {catalogError ? (
          <FormAlert kind="error" message={`Could not load /api/v1/ai/agents: ${catalogError}`} />
        ) : null}

        {brands.length > 1 ? (
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ink-secondary)]">
              Brand workspace:
            </span>
            <select
              value={selectedBrandId ?? ''}
              onChange={(e) => {
                setSelectedBrandId(e.target.value);
              }}
              className="input-base w-auto py-1"
            >
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </header>

      <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)] p-1 sm:grid-cols-4">
        {(
          [
            ['chat', 'Copilot Chat'],
            ['strategies', `Strategies (${strategies.length})`],
            ['approvals', `Approvals (${pendingApprovalsCount})`],
            ['agents', 'Agents & Runs'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            id={`tab-copilot-${key}`}
            type="button"
            onClick={() => {
              setTab(key);
            }}
            className={`h-9 rounded-lg px-2 text-xs font-semibold transition-colors ${
              tab === key
                ? 'bg-[var(--surface)] text-[var(--ink)] shadow-sm'
                : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {workspaceError ? <FormAlert kind="error" message={workspaceError} /> : null}
      {workspaceSuccess ? <FormAlert kind="success" message={workspaceSuccess} /> : null}

      {!user || !canUseBrandCopilot || brands.length === 0 ? (
        tab !== 'agents' ? (
          <div className="surface-card rounded-2xl p-6 text-center">
            <Bot className="mx-auto h-8 w-8 text-[var(--accent)]" aria-hidden="true" />
            <h2 className="mt-2 text-lg font-bold">Brand workspace required</h2>
            <p className="mx-auto mt-1 max-w-md text-sm text-[var(--ink-secondary)]">
              {!user
                ? 'Sign in as a Brand Owner to start persistent AI strategy conversations backed by your real brand and campaign data.'
                : !canUseBrandCopilot
                  ? 'The Brand Marketing Copilot is scoped to brand workspaces. Switch to a brand account to use it.'
                  : 'Create your brand workspace first so the Copilot can pull your business context from PostgreSQL.'}
            </p>
            <button
              type="button"
              onClick={() => {
                onNavigate?.(!user ? 'auth' : !canUseBrandCopilot ? 'creators' : 'brands');
              }}
              className="btn-primary mt-4"
            >
              {!user
                ? 'Sign in / Register'
                : !canUseBrandCopilot
                  ? 'Open Creator Dashboard'
                  : 'Create Brand Workspace'}
            </button>
          </div>
        ) : null
      ) : null}

      {user && canUseBrandCopilot && selectedBrandId && tab === 'chat' ? (
        <section className="grid gap-4 lg:grid-cols-[240px_1fr]">
          <aside className="surface-card space-y-2 rounded-2xl p-4">
            <button
              id="btn-new-conversation"
              type="button"
              onClick={() => {
                void handleNewConversation();
              }}
              className="btn-secondary w-full text-xs"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
              <span>New thread</span>
            </button>
            <div className="space-y-1 pt-1">
              {conversations.length === 0 ? (
                <p className="px-1 py-3 text-xs text-[var(--ink-tertiary)]">
                  No threads yet. Ask your first marketing question.
                </p>
              ) : (
                conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => {
                      setActiveConvId(conv.id);
                    }}
                    className={`block w-full truncate rounded-lg px-2.5 py-2 text-left text-xs font-medium ${
                      activeConvId === conv.id
                        ? 'bg-[var(--ink)] text-white'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--surface-muted)]'
                    }`}
                  >
                    {conv.title}
                  </button>
                ))
              )}
            </div>
          </aside>

          <div className="surface-card flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
            <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
              {messages.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-sm text-[var(--ink-secondary)]">
                  Ask the Copilot to plan your next Indian influencer launch, split an INR budget,
                  or prepare creator evaluation criteria using your real workspace context.
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl border p-3.5 text-sm leading-relaxed ${
                      msg.senderRole === 'user'
                        ? 'ml-auto max-w-[90%] border-[var(--border-strong)] bg-[var(--canvas)]'
                        : 'border-[var(--border)] bg-[var(--surface)]'
                    }`}
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[11px] text-[var(--ink-tertiary)]">
                      <span className="font-semibold uppercase text-[var(--ink-secondary)]">
                        {msg.senderRole === 'user'
                          ? 'You'
                          : (msg.agentRole ?? 'orchestrator').replace('_', ' ')}
                      </span>
                      <ProvenanceBadge level={msg.provenance} />
                      <span className="font-mono-tabular">{msg.providerMode}</span>
                    </div>
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                    {msg.strategyId ? (
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedStrategyId(msg.strategyId);
                          setTab('strategies');
                        }}
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--accent)] hover:underline"
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>View saved structured strategy</span>
                      </button>
                    ) : null}
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={(e) => void handleSendPrompt(e)}
              className="space-y-3 border-t border-[var(--border)] pt-4"
            >
              <div className="grid gap-2 sm:grid-cols-2">
                <select
                  id="copilot-role-select"
                  value={agentRole}
                  onChange={(e) => {
                    setAgentRole(e.target.value as CopilotSpecialistRole);
                  }}
                  className="input-base text-xs"
                  aria-label="Specialist agent role"
                >
                  {SPECIALIST_OPTIONS.map((opt) => (
                    <option key={opt.role} value={opt.role}>
                      {opt.label} — {opt.hint}
                    </option>
                  ))}
                </select>
                <input
                  id="copilot-budget"
                  type="number"
                  min={0}
                  value={budgetRupees}
                  onChange={(e) => {
                    setBudgetRupees(e.target.value);
                  }}
                  className="input-base font-mono-tabular text-xs"
                  placeholder="Optional INR budget override (₹)"
                />
              </div>

              <div className="flex flex-wrap gap-4 text-xs text-[var(--ink-secondary)]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={generateStrategy}
                    onChange={(e) => {
                      setGenerateStrategy(e.target.checked);
                    }}
                  />
                  Save structured strategy plan
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={containsConfidential}
                    onChange={(e) => {
                      setContainsConfidential(e.target.checked);
                    }}
                  />
                  Contains confidential business data
                </label>
              </div>
              <p className="text-[11px] text-[var(--ink-tertiary)]">
                Personal data (emails, phone numbers) is always stripped and blocked from external
                AI providers regardless of <code>AI_PRIVACY_APPROVED</code>.
              </p>

              <div className="flex flex-col gap-2 sm:flex-row">
                <textarea
                  id="copilot-prompt"
                  rows={2}
                  required
                  minLength={5}
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                  }}
                  className="input-base flex-1"
                  placeholder="e.g. Plan a 30-day festive Instagram & YouTube campaign targeting Tier-1 skincare buyers with Hinglish hooks..."
                />
                <button
                  id="btn-send-copilot"
                  type="submit"
                  disabled={sending}
                  className="btn-primary shrink-0 self-end sm:self-stretch"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {sending
                      ? catalog?.gatewayMode === 'live'
                        ? 'Calling AI…'
                        : 'Generating…'
                      : 'Send'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </section>
      ) : null}

      {user && canUseBrandCopilot && selectedBrandId && tab === 'strategies' ? (
        <section className="space-y-3">
          {strategies.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-center text-sm text-[var(--ink-secondary)]">
              No saved strategies yet. Send a prompt in <strong>Copilot Chat</strong> with "Save
              structured strategy plan" enabled.
            </div>
          ) : (
            strategies.map((strat) => {
              const expanded = expandedStrategyId === strat.id || strategies.length === 1;
              const plan = strat.structuredPlan;
              return (
                <article key={strat.id} className="surface-card space-y-3 rounded-2xl p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold">{strat.title}</h3>
                        <ProvenanceBadge level={strat.provenance} />
                      </div>
                      <p className="mt-1 text-xs text-[var(--ink-secondary)]">{strat.summary}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setExpandedStrategyId(expanded ? null : strat.id);
                        }}
                        className="btn-secondary h-8 min-h-8 px-3 text-xs"
                      >
                        {expanded ? 'Collapse' : 'Inspect plan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleDeleteStrategy(strat.id);
                        }}
                        className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--ink-tertiary)] hover:text-[var(--danger)]"
                        aria-label="Delete saved strategy"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  {expanded ? (
                    <div className="grid gap-4 border-t border-[var(--border)] pt-4 text-xs sm:grid-cols-2">
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          Positioning & Audience
                        </h4>
                        <p className="mt-1 text-[var(--ink)]">
                          {plan.positioning.valueProposition}
                        </p>
                        <p className="mt-1 text-[var(--ink-secondary)]">
                          Audience: {plan.positioning.targetAudience}
                        </p>
                        <p className="mt-1 text-[var(--ink-tertiary)]">
                          Tone: {plan.positioning.toneGuidance}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          INR Budget Split ({formatINRFromPaise(plan.campaignPlan.totalBudgetPaise)}
                          )
                        </h4>
                        <ul className="mt-1 space-y-1">
                          {plan.campaignPlan.budgetSplit.map((item) => (
                            <li
                              key={item.channel}
                              className="font-mono-tabular flex justify-between gap-2"
                            >
                              <span className="font-sans text-[var(--ink-secondary)]">
                                {item.channel} ({item.percentage}%)
                              </span>
                              <span className="font-semibold">
                                {formatINRFromPaise(item.amountPaise)}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          Milestones ({plan.campaignPlan.recommendedDurationDays} days)
                        </h4>
                        <ol className="mt-1 list-decimal space-y-1 pl-4 text-[var(--ink-secondary)]">
                          {plan.campaignPlan.milestones.map((m) => (
                            <li key={m}>{m}</li>
                          ))}
                        </ol>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          Content Formats & Screening Checks
                        </h4>
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {plan.influencerCriteria.contentFormats.map((fmt) => (
                            <span
                              key={fmt}
                              className="rounded border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]"
                            >
                              {fmt}
                            </span>
                          ))}
                        </div>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--ink-secondary)]">
                          {plan.influencerCriteria.screeningChecks.map((check) => (
                            <li key={check}>{check}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          EN & Hinglish Hooks
                        </h4>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--ink-secondary)]">
                          {plan.contentHooks.english.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                          {plan.contentHooks.hinglish.map((h) => (
                            <li key={h}>{h}</li>
                          ))}
                        </ul>
                        <p className="mt-2 rounded bg-[#fffbeb] p-2 text-[#92400e]">
                          {plan.contentHooks.disclosureReminder}
                        </p>
                      </div>
                      <div>
                        <h4 className="font-bold uppercase text-[var(--ink-tertiary)]">
                          KPIs & Measurement
                        </h4>
                        <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--ink-secondary)]">
                          {plan.kpis.map((kpi) => (
                            <li key={kpi}>{kpi}</li>
                          ))}
                        </ul>
                        <h4 className="mt-3 font-bold uppercase text-[var(--ink-tertiary)]">
                          Matched Public Creators & Limitations
                        </h4>
                        {plan.influencerCriteria.matchedPlatformCreators.length > 0 ? (
                          <ul className="mt-1 space-y-1">
                            {plan.influencerCriteria.matchedPlatformCreators.map((cr) => (
                              <li key={cr.creatorId}>
                                <strong>{cr.displayName}</strong> (@{cr.handle}) — {cr.provenance}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="mt-1 text-[var(--ink-secondary)]">
                            No matching registered public creators yet (zero fabricated handles).
                          </p>
                        )}
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-[var(--ink-tertiary)]">
                          {plan.limitations.map((lim) => (
                            <li key={lim}>{lim}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  ) : null}
                </article>
              );
            })
          )}
        </section>
      ) : null}

      {user && canUseBrandCopilot && selectedBrandId && tab === 'approvals' ? (
        <section className="space-y-3">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--canvas)] px-4 py-2.5 text-xs text-[var(--ink-secondary)]">
            <ShieldAlert
              className="mr-1.5 inline h-4 w-4 text-[var(--accent)]"
              aria-hidden="true"
            />
            Approving records human sign-off in PostgreSQL and audit logs. It does{' '}
            <strong>not</strong> send external messages or commit real INR payments yet.
          </div>
          {approvals.length === 0 ? (
            <div className="surface-card rounded-2xl p-6 text-center text-sm text-[var(--ink-secondary)]">
              No approval requests yet. Consequential actions proposed by the Copilot appear here.
            </div>
          ) : (
            approvals.map((req) => (
              <article key={req.id} className="surface-card space-y-3 rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular rounded bg-[var(--canvas)] px-2 py-0.5 text-[11px] font-semibold">
                        {req.actionType}
                      </span>
                      <span className="rounded-full border border-[var(--border-strong)] px-2 py-0.5 text-[10px] font-semibold uppercase">
                        {req.status}
                      </span>
                      <span className="rounded-full border border-[#fcd34d] bg-[#fffbeb] px-2 py-0.5 text-[10px] font-semibold text-[#92400e]">
                        Execution disabled · Review record only
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-[var(--ink)]">{req.summary}</p>
                    {req.estimatedCostPaise !== null ? (
                      <div className="font-mono-tabular mt-1 text-xs text-[var(--ink-secondary)]">
                        Estimated cost: {formatINRFromPaise(req.estimatedCostPaise)}
                      </div>
                    ) : null}
                  </div>
                </div>

                {req.status === 'pending' && canApprove ? (
                  <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3 sm:flex-row">
                    <input
                      value={reviewNotes[req.id] ?? ''}
                      onChange={(e) => {
                        setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }));
                      }}
                      className="input-base flex-1 text-xs"
                      placeholder="Optional reviewer note"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          void handleReviewApproval(req.id, 'approved');
                        }}
                        className="btn-primary h-9 min-h-9 bg-[var(--ok)] text-xs hover:bg-[#0d5f59]"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          void handleReviewApproval(req.id, 'rejected');
                        }}
                        className="btn-secondary h-9 min-h-9 text-xs text-[var(--danger)]"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ) : req.reviewNote ? (
                  <p className="text-xs text-[var(--ink-tertiary)]">
                    Review note: {req.reviewNote}
                  </p>
                ) : null}
              </article>
            ))
          )}
        </section>
      ) : null}

      {tab === 'agents' && catalog ? (
        <div className="space-y-6">
          {user && canUseBrandCopilot && runs.length > 0 ? (
            <section className="surface-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold">
                <History className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                <span>Recent Orchestration Runs ({runs.length})</span>
              </div>
              <div className="divide-y divide-[var(--border)] text-xs">
                {runs.map((run) => (
                  <div key={run.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold uppercase">
                        {run.agentRole.replace('_', ' ')}
                      </span>
                      <div className="flex items-center gap-2">
                        <ProvenanceBadge level={run.dataProvenance} />
                        <span className="font-mono-tabular text-[var(--ink-tertiary)]">
                          {run.status}
                        </span>
                      </div>
                    </div>
                    <p className="text-[var(--ink-secondary)]">{run.inputSummary}</p>
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {run.tools.map((t) => (
                        <span
                          key={t.id}
                          className="font-mono-tabular rounded border border-[var(--border)] bg-[var(--canvas)] px-1.5 py-0.5 text-[10px]"
                        >
                          {t.toolName} ({t.status})
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--ink-tertiary)]">
              Orchestrator & Specialist Agents ({catalog.agents.length})
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {catalog.agents.map((agent) => (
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
                </article>
              ))}
            </div>
          </section>

          <section className="surface-card rounded-2xl p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-[var(--ink)]">
              <Wrench className="h-4 w-4 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Registered Tool Registry ({catalog.registeredTools.length})</span>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {catalog.registeredTools.map((tool) => (
                <div
                  key={tool.name}
                  className="flex flex-col gap-1 py-2.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="font-mono-tabular text-xs font-semibold">{tool.name}</div>
                    <p className="text-xs text-[var(--ink-secondary)]">{tool.description}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded border border-[var(--border)] bg-[var(--canvas)] px-2 py-0.5 text-[11px]">
                      {tool.riskLevel}
                    </span>
                    {tool.requiresHumanApproval ? (
                      <span className="rounded border border-[#fcd34d] bg-[#fffbeb] px-2 py-0.5 text-[11px] text-[#92400e]">
                        Human gate
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </div>
  );
}
