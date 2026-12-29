import {
  formatINRFromPaise,
  marketingStrategyPlanSchema,
  type AgentRole,
  type BrandProfile,
  type CampaignSummary,
  type CopilotSpecialistRole,
  type CreatorPublicProfile,
  type MarketingStrategyPlan,
  type SocialPlatform,
} from '@influence-ai/shared';
import type { AIRuntime } from './registry.js';

export interface SafeBrandContext {
  readonly brand: {
    readonly id: string;
    readonly name: string;
    readonly category: string;
    readonly location: string | null;
    readonly description: string | null;
    readonly websiteUrl: string | null;
    readonly countryCode: string;
    readonly defaultCurrency: 'INR' | 'USD';
  };
  readonly campaigns: readonly {
    readonly id: string;
    readonly title: string;
    readonly objective: string;
    readonly status: string;
    readonly budgetPaise: number;
    readonly targetPlatforms: readonly SocialPlatform[];
    readonly creatorNiches: readonly string[];
    readonly startDate: string | null;
    readonly endDate: string | null;
  }[];
  readonly publicCreators: readonly CreatorPublicProfile[];
}

/**
 * Strips private brand contact email/phone before passing context to AI agents.
 * Public creators already come strictly from toPublicCreatorProfile().
 */
export function buildSafeBrandContext(
  brand: BrandProfile,
  campaigns: readonly CampaignSummary[],
  publicCreators: readonly CreatorPublicProfile[],
): SafeBrandContext {
  return {
    brand: {
      id: brand.id,
      name: brand.name,
      category: brand.category,
      location: brand.location,
      description: brand.description,
      websiteUrl: brand.websiteUrl,
      countryCode: brand.countryCode,
      defaultCurrency: brand.defaultCurrency,
    },
    campaigns: campaigns.slice(0, 10).map((c) => ({
      id: c.id,
      title: c.title,
      objective: c.objective,
      status: c.status,
      budgetPaise: c.budgetPaise,
      targetPlatforms: c.targetPlatforms,
      creatorNiches: c.creatorNiches,
      startDate: c.startDate,
      endDate: c.endDate,
    })),
    publicCreators: publicCreators.slice(0, 15),
  };
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced?.[1]?.trim() ?? trimmed;
}

export function buildDeterministicMockPlan(
  context: SafeBrandContext,
  prompt: string,
  agentRole: CopilotSpecialistRole,
  preferredBudgetPaise?: number,
): MarketingStrategyPlan {
  const activeBudgetTotal = context.campaigns
    .filter((c) => c.status !== 'archived')
    .reduce((sum, c) => sum + c.budgetPaise, 0);
  const totalBudgetPaise =
    preferredBudgetPaise !== undefined && preferredBudgetPaise >= 0
      ? preferredBudgetPaise
      : activeBudgetTotal > 0
        ? activeBudgetTotal
        : 10_000_000; // ₹1,00,000 illustrative draft baseline

  const brandCatLower = context.brand.category.toLowerCase();
  const matchedCreators = context.publicCreators
    .filter((cr) =>
      cr.niches.some(
        (n) =>
          brandCatLower.includes(n.toLowerCase()) ||
          n.toLowerCase().includes(brandCatLower) ||
          prompt.toLowerCase().includes(n.toLowerCase()),
      ),
    )
    .slice(0, 5);

  const platformsFromCampaigns = Array.from(
    new Set(context.campaigns.flatMap((c) => c.targetPlatforms)),
  );
  const recommendedPlatforms: SocialPlatform[] =
    platformsFromCampaigns.length > 0
      ? platformsFromCampaigns.slice(0, 3)
      : ['instagram', 'youtube'];

  const sixtyPct = Math.round(totalBudgetPaise * 0.6);
  const twentyFivePct = Math.round(totalBudgetPaise * 0.25);
  const fifteenPct = Math.max(0, totalBudgetPaise - sixtyPct - twentyFivePct);

  const locationLabel = context.brand.location ?? 'Metro & Tier-2 India';
  const focusLabel =
    agentRole === 'brand_strategist'
      ? 'Brand Positioning & Messaging'
      : agentRole === 'campaign_strategist'
        ? 'Campaign & INR Budget Architecture'
        : agentRole === 'influencer_researcher'
          ? 'Creator Criteria & Shortlist Review'
          : 'Full Orchestrated Strategy (Brand + Campaign + Creator Research)';

  return {
    executiveSummary: `[DEMO / SIMULATED — Not live AI] ${focusLabel} draft for ${context.brand.name} (${context.brand.category}) using your workspace context (${context.campaigns.length} campaign(s) in PostgreSQL, ${context.publicCreators.length} public creator profile(s) registered). Planning baseline: ${formatINRFromPaise(totalBudgetPaise)}.`,
    positioning: {
      valueProposition: `${context.brand.name} delivers authentic ${context.brand.category.toLowerCase()} value tailored for audiences in ${locationLabel}.`,
      targetAudience: `Digital-first Indian consumers (ages 20–38) discovering ${context.brand.category.toLowerCase()} recommendations on ${recommendedPlatforms.join(' & ')}.`,
      keyMessages: [
        `Solve one real customer pain point clearly in the first 3 seconds.`,
        `Show honest product usage before any discount or offer callout.`,
        `Pair English clarity with relatable Hinglish conversational hooks.`,
      ],
      toneGuidance: 'Warm, transparent, mobile-first, non-pushy — avoid exaggerated claims.',
    },
    campaignPlan: {
      recommendedDurationDays: 30,
      recommendedPlatforms,
      totalBudgetPaise,
      budgetSplit: [
        {
          channel: 'Micro & Mid-tier Creator Deliverables',
          percentage: 60,
          amountPaise: sixtyPct,
          rationale: 'Core storytelling reels/shorts focused on genuine product discovery.',
        },
        {
          channel: 'Nano Creator Seeding & UGC Testing',
          percentage: 25,
          amountPaise: twentyFivePct,
          rationale: 'High-trust community voices to test hooks before scaling.',
        },
        {
          channel: 'Contingency & Usage-Rights Reserve',
          percentage: 15,
          amountPaise: fifteenPct,
          rationale: 'Buffer for whitelisting or re-edits after performance review.',
        },
      ],
      milestones: [
        'Days 1–5: Finalise creator criteria and review human-approved shortlist.',
        'Days 6–12: Approve outreach drafts, briefs, and ASCI disclosure checklist.',
        'Days 13–24: Creators publish approved drafts with tracking links/codes.',
        'Days 25–30: Compile verified post-campaign metrics (never mix self-reported estimates).',
      ],
    },
    influencerCriteria: {
      tiers: [
        'Nano (1K–10K self-reported)',
        'Micro (10K–100K self-reported)',
        'Mid-tier (100K–500K)',
      ],
      niches: [context.brand.category.toLowerCase(), 'lifestyle', 'reviews'],
      contentFormats: ['Instagram Reels / Stories', 'YouTube Shorts', 'Before/After Explainers'],
      screeningChecks: [
        'Verify real comment quality manually before contracting.',
        'Confirm OAuth-verified analytics once Phase 3 integrations are live.',
        'Check brand-safety history and mandatory paid-partnership disclosures.',
      ],
      matchedPlatformCreators: matchedCreators.map((cr) => ({
        creatorId: cr.id,
        handle: cr.handle,
        displayName: cr.displayName,
        niches: cr.niches,
        provenance: cr.provenance,
      })),
    },
    contentHooks: {
      english: [
        `3 things I actually noticed after trying ${context.brand.name} for a week.`,
        `Honest review: is this ${context.brand.category.toLowerCase()} pick worth your ₹ budget?`,
      ],
      hinglish: [
        `Sach bataun? ${context.brand.name} try karne ke baad ye 2 cheezein game-changer lagi.`,
        `${locationLabel} ke weather/lifestyle ke liye ye genuinely kaam karta hai kya? Let's test!`,
      ],
      disclosureReminder:
        'Follow ASCI Influencer Advertising Guidelines in India: label every paid collaboration clearly (#Ad / Paid Partnership) and disclose any AI-assisted visuals.',
    },
    kpis: [
      'Qualified link clicks / promo-code redemptions (tracked via brand UTM/codes).',
      'Save-to-view and share ratios (verified insights post-campaign).',
      'Cost per completed view or engagement calculated strictly in INR.',
    ],
    proposedConsequentialActions: [
      {
        actionType: 'send_external_message',
        summary: `Prepare outreach drafts for shortlisted ${context.brand.category} creators (requires explicit human approval before sending).`,
      },
      {
        actionType: 'spend_budget',
        summary: `Allocate planned ${formatINRFromPaise(totalBudgetPaise)} INR campaign budget for ${context.brand.name} (requires explicit human approval).`,
        estimatedCostPaise: totalBudgetPaise,
      },
    ],
    limitations: [
      'Generated by deterministic LOCAL MOCK adapter — no live external AI model was called.',
      matchedCreators.length === 0
        ? 'No matching public creator profiles were found in PostgreSQL yet; zero fake creators were invented.'
        : `Matched ${matchedCreators.length} real platform creator profile(s) using public-only fields (self-reported data).`,
      'No creator follower stats, engagement rates, or ROI guarantees were fabricated.',
    ],
  };
}

function buildLivePrompt(
  context: SafeBrandContext,
  prompt: string,
  agentRole: CopilotSpecialistRole,
  preferredBudgetPaise?: number,
): string {
  const budgetNote =
    preferredBudgetPaise !== undefined
      ? `Preferred budget in integer paise: ${preferredBudgetPaise}.`
      : 'Use active campaign budgets in context if > 0, else propose a realistic INR draft budget in integer paise.';

  const roleInstruction =
    agentRole === 'orchestrator'
      ? 'Act as Central AI Orchestrator combining Brand Strategist, Campaign Strategist, and Influencer Researcher perspectives.'
      : `Focus primarily as ${agentRole.replace('_', ' ')} while completing every field of the JSON schema.`;

  return JSON.stringify({
    instruction: `${roleInstruction} Return ONLY a valid JSON object with keys: executiveSummary, positioning { valueProposition, targetAudience, keyMessages[], toneGuidance }, campaignPlan { recommendedDurationDays, recommendedPlatforms[], totalBudgetPaise, budgetSplit[] { channel, percentage, amountPaise, rationale }, milestones[] }, influencerCriteria { tiers[], niches[], contentFormats[], screeningChecks[], matchedPlatformCreators[] }, contentHooks { english[], hinglish[], disclosureReminder }, kpis[], proposedConsequentialActions[] { actionType ("send_external_message"|"spend_budget"|"publish_content"), summary, estimatedCostPaise? }, limitations[]. Never fabricate follower counts, engagement rates, or creator handles not present in context.publicCreators. ${budgetNote}`,
    userRequest: prompt,
    brandContext: context,
  });
}

export interface CopilotExecutionResult {
  readonly assistantMessage: string;
  readonly strategyTitle: string;
  readonly strategySummary: string;
  readonly structuredPlan: MarketingStrategyPlan | null;
  readonly providerMode: 'mock' | 'disabled' | 'live';
  readonly providerId: string;
  readonly modelId: string | null;
  readonly provenance: 'demo' | 'live';
  readonly specialistChain: readonly AgentRole[];
  readonly proposedActions: MarketingStrategyPlan['proposedConsequentialActions'];
}

export async function runBrandCopilot(params: {
  readonly runtime: AIRuntime;
  readonly context: SafeBrandContext;
  readonly prompt: string;
  readonly agentRole: CopilotSpecialistRole;
  readonly generateStrategy: boolean;
  readonly containsConfidentialData: boolean;
  readonly preferredBudgetPaise?: number | undefined;
  readonly correlationId: string;
}): Promise<CopilotExecutionResult> {
  const { runtime, context, prompt, agentRole, generateStrategy, containsConfidentialData } =
    params;
  const specialistChain: AgentRole[] =
    agentRole === 'orchestrator'
      ? ['orchestrator', 'brand_strategist', 'campaign_strategist', 'influencer_researcher']
      : [agentRole];

  const sensitivity = containsConfidentialData ? 'confidential_business' : 'internal';

  if (runtime.gateway.mode === 'disabled') {
    throw new Error('AI_DISABLED: AI gateway is disabled by server configuration.');
  }

  // Enforce privacy guard even before building/sending prompt
  if (runtime.gateway.mode === 'mock') {
    const plan = buildDeterministicMockPlan(
      context,
      prompt,
      agentRole,
      params.preferredBudgetPaise,
    );
    const assistantMessage = [
      `[DEMO / SIMULATED — Not live AI]`,
      ``,
      plan.executiveSummary,
      ``,
      `**Positioning**: ${plan.positioning.valueProposition}`,
      `**Planned INR Budget**: ${formatINRFromPaise(plan.campaignPlan.totalBudgetPaise)} (${plan.campaignPlan.recommendedPlatforms.join(', ')})`,
      `**Matched Public Creators**: ${plan.influencerCriteria.matchedPlatformCreators.length} on-platform profile(s) (zero fabricated creators).`,
      `**Hinglish Hook Sample**: "${plan.contentHooks.hinglish[0] ?? ''}"`,
      ``,
      plan.proposedConsequentialActions.length > 0
        ? `Queued ${plan.proposedConsequentialActions.length} consequential action(s) in the **Approvals Queue** for explicit human review. Nothing was sent or spent.`
        : '',
    ].join('\n');

    return {
      assistantMessage,
      strategyTitle: `${context.brand.name} — ${agentRole === 'orchestrator' ? 'Marketing Strategy' : agentRole.replace('_', ' ')} (Demo Draft)`,
      strategySummary: plan.executiveSummary,
      structuredPlan: generateStrategy ? plan : null,
      providerMode: 'mock',
      providerId: runtime.status.providerId,
      modelId: null,
      provenance: 'demo',
      specialistChain,
      proposedActions: plan.proposedConsequentialActions,
    };
  }

  // Live external provider path — guarded strictly by createAIGateway() privacy check!
  const gatewayResult = await runtime.gateway.run({
    agentRole,
    prompt: buildLivePrompt(context, prompt, agentRole, params.preferredBudgetPaise),
    sensitivity,
    correlationId: params.correlationId,
    allowExternalProvider: true,
  });

  const cleanedJson = stripJsonFences(gatewayResult.content);
  let rawParsed: unknown;
  try {
    rawParsed = JSON.parse(cleanedJson);
  } catch {
    throw new Error('AI_INVALID_JSON: Live AI provider did not return valid JSON.');
  }

  const validated = marketingStrategyPlanSchema.safeParse(rawParsed);
  if (!validated.success) {
    throw new Error('AI_SCHEMA_MISMATCH: Live AI response did not match the strategy schema.');
  }

  const plan = validated.data;
  const assistantMessage = [
    `**Live AI Draft** (\`${gatewayResult.providerId}\`)`,
    ``,
    plan.executiveSummary,
    ``,
    `**Positioning**: ${plan.positioning.valueProposition}`,
    `**Planned INR Budget**: ${formatINRFromPaise(plan.campaignPlan.totalBudgetPaise)} (${plan.campaignPlan.recommendedPlatforms.join(', ')})`,
    `**Compliance**: ${plan.contentHooks.disclosureReminder}`,
    ``,
    `_${gatewayResult.disclaimer}_`,
  ].join('\n');

  return {
    assistantMessage,
    strategyTitle: `${context.brand.name} — ${agentRole === 'orchestrator' ? 'Marketing Strategy' : agentRole.replace('_', ' ')}`,
    strategySummary: plan.executiveSummary,
    structuredPlan: generateStrategy ? plan : null,
    providerMode: 'live',
    providerId: gatewayResult.providerId,
    modelId: runtime.status.modelId,
    provenance: 'live',
    specialistChain,
    proposedActions: plan.proposedConsequentialActions,
  };
}
