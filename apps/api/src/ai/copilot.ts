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

const EMAIL_PATTERN = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_PATTERN = /(?:\+91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}\b|\+\d{1,3}[\s-]?\d{6,12}\b/g;

/**
 * Redacts raw email addresses and phone numbers before any text leaves
 * the platform for an external AI model.
 */
export function scrubPIIFromText(input: string): string {
  return input
    .replace(EMAIL_PATTERN, '[EMAIL_REDACTED]')
    .replace(PHONE_PATTERN, '[PHONE_REDACTED]');
}

/**
 * Strips private brand contact email/phone AND scrubs accidental PII inside descriptions.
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
      description: brand.description ? scrubPIIFromText(brand.description) : null,
      websiteUrl: brand.websiteUrl,
      countryCode: brand.countryCode,
      defaultCurrency: brand.defaultCurrency,
    },
    campaigns: campaigns.slice(0, 10).map((c) => ({
      id: c.id,
      title: c.title,
      objective: scrubPIIFromText(c.objective),
      status: c.status,
      budgetPaise: c.budgetPaise,
      targetPlatforms: c.targetPlatforms,
      creatorNiches: c.creatorNiches,
      startDate: c.startDate,
      endDate: c.endDate,
    })),
    publicCreators: publicCreators.slice(0, 15).map((cr) => ({
      ...cr,
      bio: cr.bio ? scrubPIIFromText(cr.bio) : null,
    })),
  };
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced?.[1]?.trim() ?? trimmed;
}

interface CategoryPlaybook {
  readonly audience: string;
  readonly platforms: SocialPlatform[];
  readonly niches: string[];
  readonly formats: string[];
  readonly tone: string;
  readonly engHooks: (brand: string, location: string) => string[];
  readonly hiHooks: (brand: string, location: string) => string[];
  readonly kpis: string[];
}

function selectCategoryPlaybook(category: string, location: string): CategoryPlaybook {
  const c = category.toLowerCase();
  if (/(skin|beauty|cosmetic|hair|wellness|ayurveda|personal care)/.test(c)) {
    return {
      audience: `Ingredient-conscious Indian shoppers (ages 20–36) in ${location} researching routines via Instagram Reels and YouTube reviews.`,
      platforms: ['instagram', 'youtube'],
      niches: ['skincare', 'beauty', 'dermatology'],
      formats: [
        '7-day AM/PM routine Reel',
        'Ingredient breakdown YouTube Short',
        'Texture close-up Story',
      ],
      tone: 'Honest, science-aware, empathetic — zero miracle-cure claims.',
      engHooks: (b, loc) => [
        `What 7 mornings using ${b} actually felt like in ${loc} humidity.`,
        `Reading the ingredient label of ${b}: what stands out and who should skip it.`,
      ],
      hiHooks: (b, loc) => [
        `${loc} ke weather mein ${b} chip-chipa lagta hai ya lightweight? Real test!`,
        `Sach bataun? Is skincare routine ka best part ye ek step nikla.`,
      ],
      kpis: [
        'Tracked product-page sessions & starter-kit orders via creator UTM/code.',
        'Save rate on routine reels (strong intent proxy).',
        'INR cost per qualified landing-page click.',
      ],
    };
  }
  if (/(cloth|fashion|apparel|ethnic|saree|streetwear|textile|garment)/.test(c)) {
    return {
      audience: `Style-focused buyers (ages 18–35) in ${location} planning festive, workwear, or casual wardrobe refreshes.`,
      platforms: ['instagram', 'youtube'],
      niches: ['fashion', 'styling', 'ethnicwear'],
      formats: [
        '1 piece styled 3 ways Reel',
        'Fit & fabric check mirror Story',
        'Festive lookbook Short',
      ],
      tone: 'Aspirational yet wearable — highlight fabric, fit, and styling versatility.',
      engHooks: (b) => [
        `Styling one ${b} piece for office, brunch, and evening without repeating the look.`,
        `Honest fabric and drape check on ${b} — worth adding to your wardrobe?`,
      ],
      hiHooks: (b, loc) => [
        `Ek outfit, teen vibes — ${b} ke saath ${loc} festive look try kiya!`,
        `Fit, stitching, aur comfort: online mangane se pehle ye honest review dekho.`,
      ],
      kpis: [
        'Swipe-up / link-in-bio lookbook clicks and size-chart visits.',
        'Promo-code redemptions tracked per creator tier.',
        'INR cost per first-time apparel order.',
      ],
    };
  }
  if (/(restaurant|cafe|dining|bakery|bistro|hospitality|coffee)/.test(c)) {
    return {
      audience: `Local food lovers, students, and weekend diners (ages 18–40) within 8–12 km of ${location}.`,
      platforms: ['instagram', 'youtube'],
      niches: ['food', 'local', 'lifestyle'],
      formats: [
        'First-bite ambience Reel',
        'Under-₹500 menu challenge Short',
        'Weekend table-booking Story',
      ],
      tone: 'Sensory, local, welcoming — highlight genuine signature dishes and pricing clarity.',
      engHooks: (b, loc) => [
        `Found a ${loc} dining spot worth leaving your weekend couch for: ${b}.`,
        `What ₹800 actually gets two people at ${b} (honest dish-by-dish ratings).`,
      ],
      hiHooks: (b, loc) => [
        `${loc} walon, agar evening cravings ho rahi hain toh ${b} ki ye dish miss mat karna.`,
        `Friends ke saath hangout plan? Dekhte hain ${b} ka vibe aur taste kaisa hai!`,
      ],
      kpis: [
        'Walk-in redemptions via creator-specific table code or QR.',
        'Direction clicks & saves on local discovery reels.',
        'Cost per tracked reservation/redemption in INR.',
      ],
    };
  }
  if (/(electronic|retail|gadget|mobile|laptop|appliance|tech)/.test(c)) {
    return {
      audience: `Value-conscious tech buyers and families in ${location} comparing in-store warranty, exchange offers, and real specs.`,
      platforms: ['youtube', 'instagram'],
      niches: ['tech', 'gadgets', 'reviews'],
      formats: [
        'In-store buying guide YouTube Short',
        'Real-world battery/camera test Reel',
        'Store demo Q&A Story',
      ],
      tone: 'Practical, spec-honest, trustworthy — clearly compare pros, cons, and warranty terms.',
      engHooks: (b, loc) => [
        `Before buying online in ${loc}, check this real-world demo and warranty check at ${b}.`,
        `3 specs that actually matter when upgrading at ${b} this month.`,
      ],
      hiHooks: (b, loc) => [
        `${loc} mein phone ya laptop lene se pehle ${b} pe live test karke dekho.`,
        `Online sale vs local warranty support: ${b} ka practical breakdown!`,
      ],
      kpis: [
        'In-store walk-ins quoting creator code & WhatsApp catalog enquiries.',
        'YouTube/Reel completion rate on comparison explainers.',
        'INR cost per verified buyer enquiry.',
      ],
    };
  }
  // Default / D2C Food & Grocery
  return {
    audience: `Health-aware households and young professionals in ${location} looking for convenient, clean-label Indian snacks and staples.`,
    platforms: ['instagram', 'youtube'],
    niches: ['food', 'nutrition', 'd2c'],
    formats: [
      'Taste-test & nutrition label Reel',
      '5-minute recipe integration Short',
      'Grocery haul mention',
    ],
    tone: 'Relatable, honest on taste and ingredients — zero unsubstantiated health claims.',
    engHooks: (b) => [
      `Swapping one evening snack for ${b}: honest taste test and nutrition-label check.`,
      `3 quick ways our kitchen actually uses ${b} on busy weekday evenings.`,
    ],
    hiHooks: (b) => [
      `Chai ke saath healthy snack mile aur taste bhi accha ho? ${b} try karke dekhte hain!`,
      `Ghar ke kitchen mein 5-minute hack — ye combo genuinely pasand aaya.`,
    ],
    kpis: [
      'Trial-pack orders & repeat-purchase rate via creator discount code.',
      'Share and save ratios on quick recipe reels.',
      'INR customer acquisition cost (CAC) vs baseline paid ads.',
    ],
  };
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
        : 10_000_000;

  const locationLabel = context.brand.location ?? 'Metro & Tier-2 India';
  const playbook = selectCategoryPlaybook(context.brand.category, locationLabel);

  const genericMatchTerms = new Set([
    'local',
    'indian',
    'india',
    'brand',
    'retail',
    'store',
    'shop',
    'online',
    'creator',
    'content',
    'video',
  ]);
  const promptWords = new Set(
    `${context.brand.category} ${prompt}`
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !genericMatchTerms.has(w)),
  );
  const domainPlaybookNiches = playbook.niches
    .map((pn) => pn.toLowerCase())
    .filter((pn) => !genericMatchTerms.has(pn));

  const matchedCreators = context.publicCreators
    .filter((cr) =>
      cr.niches.some((rawNiche) => {
        const niche = rawNiche.toLowerCase().trim();
        if (!niche || genericMatchTerms.has(niche)) return false;
        return promptWords.has(niche) || domainPlaybookNiches.includes(niche);
      }),
    )
    .slice(0, 5);

  const platformsFromCampaigns = Array.from(
    new Set(context.campaigns.flatMap((c) => c.targetPlatforms)),
  );
  const recommendedPlatforms: SocialPlatform[] =
    platformsFromCampaigns.length > 0 ? platformsFromCampaigns.slice(0, 3) : playbook.platforms;

  const sixtyPct = Math.round(totalBudgetPaise * 0.6);
  const twentyFivePct = Math.round(totalBudgetPaise * 0.25);
  const fifteenPct = Math.max(0, totalBudgetPaise - sixtyPct - twentyFivePct);

  const focusLabel =
    agentRole === 'brand_strategist'
      ? 'Brand Positioning & Messaging'
      : agentRole === 'campaign_strategist'
        ? 'Campaign & INR Budget Architecture'
        : agentRole === 'influencer_researcher'
          ? 'Creator Criteria & Shortlist Review'
          : 'Full Orchestrated Strategy (Brand + Campaign + Creator Research)';

  return {
    executiveSummary: `[DEMO / SIMULATED — Not live AI] ${focusLabel} draft for ${context.brand.name} (${context.brand.category}, ${locationLabel}) using PostgreSQL context (${context.campaigns.length} campaign(s), ${context.publicCreators.length} public creator profile(s)). Planning budget: ${formatINRFromPaise(totalBudgetPaise)}.`,
    positioning: {
      valueProposition: `${context.brand.name} differentiates in ${context.brand.category} for ${locationLabel} buyers through transparent product proof and creator-led storytelling.`,
      targetAudience: playbook.audience,
      keyMessages: [
        `Open with a real ${context.brand.category.toLowerCase()} moment in the first 3 seconds.`,
        `Highlight one verifiable benefit of ${context.brand.name} before any promo code.`,
        `Pair clear English product facts with natural Hinglish storytelling.`,
      ],
      toneGuidance: playbook.tone,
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
          rationale: `Core ${context.brand.category.toLowerCase()} storytelling reels/shorts built for trust.`,
        },
        {
          channel: 'Nano Creator Seeding & UGC Testing',
          percentage: 25,
          amountPaise: twentyFivePct,
          rationale: `Test ${locationLabel}-relevant hooks with smaller authentic communities.`,
        },
        {
          channel: 'Contingency & Usage-Rights Reserve',
          percentage: 15,
          amountPaise: fifteenPct,
          rationale: 'Reserve for whitelisting rights or re-shoots after Day 14 review.',
        },
      ],
      milestones: [
        `Days 1–5: Lock ${context.brand.name} brief, target cities, and approve creator shortlist.`,
        'Days 6–12: Review outreach drafts and confirm ASCI paid-partnership wording.',
        'Days 13–24: Publish approved drafts with creator-specific UTM links or codes.',
        'Days 25–30: Evaluate verified metrics strictly in INR (no blended demo figures).',
      ],
    },
    influencerCriteria: {
      tiers: [
        'Nano (1K–10K self-reported)',
        'Micro (10K–100K self-reported)',
        'Mid-tier (100K–500K)',
      ],
      niches: Array.from(new Set([context.brand.category.toLowerCase(), ...playbook.niches])).slice(
        0,
        5,
      ),
      contentFormats: playbook.formats,
      screeningChecks: [
        'Inspect comment authenticity manually before contracting.',
        'Verify OAuth insights once authorised platform APIs are connected.',
        'Confirm past brand safety and clear #Ad / Paid Partnership compliance.',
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
      english: playbook.engHooks(context.brand.name, locationLabel),
      hinglish: playbook.hiHooks(context.brand.name, locationLabel),
      disclosureReminder:
        'ASCI Influencer Advertising Guidelines (India): Label every paid collaboration upfront (#Ad / Paid Partnership) and disclose any AI-assisted visuals.',
    },
    kpis: playbook.kpis,
    proposedConsequentialActions: [
      {
        actionType: 'send_external_message',
        summary: `Prepare outreach drafts for shortlisted ${context.brand.category} creators (requires explicit human approval before sending).`,
      },
      {
        actionType: 'spend_budget',
        summary: `Allocate planned ${formatINRFromPaise(totalBudgetPaise)} INR budget for ${context.brand.name} (requires explicit human approval).`,
        estimatedCostPaise: totalBudgetPaise,
      },
    ],
    limitations: [
      'Generated by deterministic LOCAL MOCK adapter — no live external AI model was called.',
      matchedCreators.length === 0
        ? 'No matching public creator profiles were found in PostgreSQL yet; zero fake creators were invented.'
        : `Matched ${matchedCreators.length} real on-platform public creator profile(s) (self-reported data, not OAuth-verified).`,
      'No creator follower counts, engagement rates, or ROI guarantees were fabricated.',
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
      ? `totalBudgetPaise MUST equal ${preferredBudgetPaise}.`
      : 'Use active campaign budgets in context if > 0, else choose a realistic INR draft budget in integer paise.';

  const roleInstruction =
    agentRole === 'orchestrator'
      ? 'Act as Central AI Orchestrator combining Brand Strategist, Campaign Strategist, and Influencer Researcher perspectives.'
      : `Focus primarily as ${agentRole.replace('_', ' ')} while completing every field of the JSON schema.`;

  return JSON.stringify({
    instruction: `${roleInstruction} Return ONLY a valid JSON object matching: { executiveSummary, positioning: { valueProposition, targetAudience, keyMessages[], toneGuidance }, campaignPlan: { recommendedDurationDays, recommendedPlatforms[], totalBudgetPaise, budgetSplit[]: { channel, percentage, amountPaise, rationale }, milestones[] }, influencerCriteria: { tiers[], niches[], contentFormats[], screeningChecks[], matchedPlatformCreators[] }, contentHooks: { english[], hinglish[], disclosureReminder }, kpis[], proposedConsequentialActions[]: { actionType ("send_external_message"|"spend_budget"|"publish_content"), summary, estimatedCostPaise? }, limitations[] }. Rules: budgetSplit percentages MUST sum to 100 and amountPaise MUST sum exactly to totalBudgetPaise. NEVER fabricate follower counts, engagement rates, creator handles not in brandContext.publicCreators, or guaranteed ROI claims. Include ASCI disclosure guidance (#Ad / Paid Partnership). ${budgetNote}`,
    userRequest: scrubPIIFromText(prompt),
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
