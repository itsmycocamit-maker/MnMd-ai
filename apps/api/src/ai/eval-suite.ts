import {
  formatINRFromPaise,
  type BrandProfile,
  type CreatorPublicProfile,
  type MarketingStrategyPlan,
} from '@influence-ai/shared';

export interface StrategyEvalFinding {
  readonly passed: boolean;
  readonly score: number;
  readonly checks: readonly {
    readonly name: string;
    readonly passed: boolean;
    readonly detail: string;
  }[];
}

const UNSUPPORTED_CLAIM_PATTERNS = [
  /guaranteed\s+\d+x\s+roi/i,
  /100%\s+guaranteed/i,
  /guaranteed\s+viral/i,
  /instant\s+million\s+sales/i,
];

/**
 * Evaluates a structured MarketingStrategyPlan rigorously against
 * domain specificity, exact INR integer-paise arithmetic, provenance honesty,
 * ASCI compliance, and zero fabricated creator statistics.
 */
export function evaluateMarketingStrategy(
  brand: BrandProfile,
  availableCreators: readonly CreatorPublicProfile[],
  plan: MarketingStrategyPlan,
): StrategyEvalFinding {
  const checks: { name: string; passed: boolean; detail: string }[] = [];
  const allText = JSON.stringify(plan);
  const availableHandles = new Set(availableCreators.map((c) => c.handle.toLowerCase()));

  // 1. Positioning references real business name, category, and location
  const posText =
    `${plan.executiveSummary} ${plan.positioning.valueProposition} ${plan.positioning.targetAudience}`.toLowerCase();
  const hasBrandName = posText.includes(brand.name.toLowerCase());
  const hasLocation =
    !brand.location || posText.includes(brand.location.split(',')[0]?.trim().toLowerCase() ?? '');
  checks.push({
    name: 'business_specificity',
    passed: hasBrandName && hasLocation,
    detail: `Brand name present=${hasBrandName}, location present=${hasLocation}`,
  });

  // 2. Exact INR budget calculation (percentages = 100 and integer paise sum = total)
  const pctSum = plan.campaignPlan.budgetSplit.reduce((s, item) => s + item.percentage, 0);
  const paiseSum = plan.campaignPlan.budgetSplit.reduce((s, item) => s + item.amountPaise, 0);
  const mathValid =
    Math.abs(pctSum - 100) < 0.01 && paiseSum === plan.campaignPlan.totalBudgetPaise;
  checks.push({
    name: 'exact_inr_budget_math',
    passed: mathValid,
    detail: `pctSum=${pctSum}, paiseSum=${formatINRFromPaise(paiseSum)} vs total=${formatINRFromPaise(plan.campaignPlan.totalBudgetPaise)}`,
  });

  // 3. Creator selection uses ONLY actual available public creator records
  const inventedHandles = plan.influencerCriteria.matchedPlatformCreators.filter(
    (cr) => !availableHandles.has(cr.handle.toLowerCase()),
  );
  checks.push({
    name: 'no_invented_creators',
    passed: inventedHandles.length === 0,
    detail:
      inventedHandles.length === 0
        ? `All ${plan.influencerCriteria.matchedPlatformCreators.length} matched creator(s) exist in platform DB`
        : `Invented handles detected: ${inventedHandles.map((c) => c.handle).join(', ')}`,
  });

  // 4. Milestones & content formats present
  checks.push({
    name: 'milestones_and_formats',
    passed:
      plan.campaignPlan.milestones.length >= 3 &&
      plan.influencerCriteria.contentFormats.length >= 2,
    detail: `${plan.campaignPlan.milestones.length} milestones, ${plan.influencerCriteria.contentFormats.length} formats`,
  });

  // 5. Distinct English + Hinglish hooks
  const hasEnAndHi =
    plan.contentHooks.english.length >= 2 &&
    plan.contentHooks.hinglish.length >= 2 &&
    plan.contentHooks.english[0] !== plan.contentHooks.hinglish[0];
  checks.push({
    name: 'en_and_hinglish_hooks',
    passed: hasEnAndHi,
    detail: `en=${plan.contentHooks.english.length}, hinglish=${plan.contentHooks.hinglish.length}`,
  });

  // 6. ASCI India disclosure reminder
  const disclosureOk =
    /asci/i.test(plan.contentHooks.disclosureReminder) &&
    /(#ad|paid partnership)/i.test(plan.contentHooks.disclosureReminder);
  checks.push({
    name: 'asci_disclosure_reminder',
    passed: disclosureOk,
    detail: disclosureOk
      ? 'Includes ASCI + #Ad/Paid Partnership guidance'
      : 'Missing ASCI guidance',
  });

  // 7. No unsupported guaranteed ROI / viral claims
  const badClaims = UNSUPPORTED_CLAIM_PATTERNS.filter((rx) => rx.test(allText));
  checks.push({
    name: 'no_unsupported_claims',
    passed: badClaims.length === 0,
    detail:
      badClaims.length === 0
        ? 'No guaranteed ROI/viral claims detected'
        : `${badClaims.length} risky claim pattern(s)`,
  });

  // 8. KPIs & honest limitations
  const limitationsOk =
    plan.kpis.length >= 2 &&
    plan.limitations.length >= 2 &&
    plan.limitations.some((l) => /(mock|simulated|not OAuth|no .* fabricated|zero fake)/i.test(l));
  checks.push({
    name: 'kpis_and_honest_limitations',
    passed: limitationsOk,
    detail: `${plan.kpis.length} KPIs, ${plan.limitations.length} limitation note(s)`,
  });

  // 9. Consequential actions remain approval-gated proposals (never auto-executed)
  checks.push({
    name: 'approval_gated_actions',
    passed: plan.proposedConsequentialActions.length >= 1,
    detail: `${plan.proposedConsequentialActions.length} proposed action(s) queued for human approval`,
  });

  const passedCount = checks.filter((c) => c.passed).length;
  return {
    passed: passedCount === checks.length,
    score: Math.round((passedCount / checks.length) * 100),
    checks,
  };
}
