import type { BrandProfile, CreatorPublicProfile } from '@influence-ai/shared';
import { describe, expect, it } from 'vitest';
import { buildDeterministicMockPlan, buildSafeBrandContext } from '../src/ai/copilot.js';
import { evaluateMarketingStrategy } from '../src/ai/eval-suite.js';

const NOW = '2026-12-29T00:00:00.000Z';

// Clearly synthetic test creator fixtures — self_reported provenance only.
const SYNTHETIC_CREATORS: readonly CreatorPublicProfile[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    handle: 'synth.skin.blr',
    displayName: 'Synthetic Skin Creator',
    niches: ['skincare', 'beauty'],
    contentCategories: ['reels'],
    primaryLanguage: 'English',
    city: 'Bengaluru',
    bio: 'Synthetic fixture for Copilot evaluation.',
    audienceSizeSelfReported: 14000,
    audienceRegionSelfReported: 'Bengaluru',
    audienceProvenance: 'self_reported',
    socialAccounts: [],
    provenance: 'self_reported',
    verificationStatus: 'unverified',
    createdAt: NOW,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    handle: 'synth.food.pune',
    displayName: 'Synthetic Food Creator',
    niches: ['food', 'local'],
    contentCategories: ['shorts'],
    primaryLanguage: 'Hinglish',
    city: 'Pune',
    bio: 'Synthetic fixture for Copilot evaluation.',
    audienceSizeSelfReported: 8500,
    audienceRegionSelfReported: 'Pune',
    audienceProvenance: 'self_reported',
    socialAccounts: [],
    provenance: 'self_reported',
    verificationStatus: 'unverified',
    createdAt: NOW,
  },
];

const SYNTHETIC_BUSINESSES: readonly {
  readonly brand: BrandProfile;
  readonly prompt: string;
  readonly budgetPaise: number;
  readonly expectCategoryKeyword: RegExp;
  readonly expectCreatorHandle?: string;
}[] = [
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000001',
      ownerUserId: '30000000-0000-4000-8000-000000000001',
      name: 'Kaveri Botanicals',
      category: 'Skincare',
      websiteUrl: 'https://kaveri-synth.example.in',
      description: 'Lightweight niacinamide sunscreen for humid Indian cities.',
      location: 'Bengaluru',
      contactEmail: 'hidden-skincare@example.in',
      contactPhone: '+91 98000 00001',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Launch summer sunscreen routine campaign with Bengaluru micro creators.',
    budgetPaise: 15_000_000,
    expectCategoryKeyword: /ingredient|humidity|routine/i,
    expectCreatorHandle: 'synth.skin.blr',
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000002',
      ownerUserId: '30000000-0000-4000-8000-000000000002',
      name: 'Zari Loom Collective',
      category: 'Clothing & Apparel',
      websiteUrl: 'https://zariloom-synth.example.in',
      description: 'Handloom cotton kurta sets crafted in Jaipur.',
      location: 'Jaipur',
      contactEmail: 'hidden-fashion@example.in',
      contactPhone: '+91 98000 00002',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Promote festive handloom kurta sets with styling videos.',
    budgetPaise: 25_000_000,
    expectCategoryKeyword: /outfit|fabric|wardrobe/i,
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000003',
      ownerUserId: '30000000-0000-4000-8000-000000000003',
      name: 'Tadka Courtyard',
      category: 'Restaurant & Dining',
      websiteUrl: null,
      description: 'Modern Maharashtrian & North Indian courtyard dining.',
      location: 'Pune',
      contactEmail: 'hidden-rest@example.in',
      contactPhone: '+91 98000 00003',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Drive weekend dinner walk-ins from Pune food lovers.',
    budgetPaise: 6_000_000,
    expectCategoryKeyword: /dining|walk-in|dish|menu/i,
    expectCreatorHandle: 'synth.food.pune',
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000004',
      ownerUserId: '30000000-0000-4000-8000-000000000004',
      name: 'Sahyadri Tech Hub',
      category: 'Local Electronics Retailer',
      websiteUrl: null,
      description: 'Authorized laptop, smartphone, and appliance store with exchange support.',
      location: 'Nagpur',
      contactEmail: 'hidden-tech@example.in',
      contactPhone: '+91 98000 00004',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Increase back-to-college laptop demos and local warranty awareness.',
    budgetPaise: 12_000_000,
    expectCategoryKeyword: /warranty|spec|in-store|laptop/i,
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000005',
      ownerUserId: '30000000-0000-4000-8000-000000000005',
      name: 'Malwa Millet Foods',
      category: 'D2C Food Brand',
      websiteUrl: 'https://malwamillet-synth.example.in',
      description: 'Roasted jowar and ragi evening snacks with zero palm oil.',
      location: 'Indore',
      contactEmail: 'hidden-food@example.in',
      contactPhone: '+91 98000 00005',
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Grow trial-pack orders for healthy millet snacks across Indian households.',
    budgetPaise: 9_999_900,
    expectCategoryKeyword: /snack|nutrition|kitchen|recipe/i,
    expectCreatorHandle: 'synth.food.pune',
  },
];

describe('Copilot intelligence evaluation (5 diverse synthetic Indian businesses)', () => {
  for (const scenario of SYNTHETIC_BUSINESSES) {
    it(`scores 100% and stays tailored without fabrication for ${scenario.brand.name} (${scenario.brand.category})`, () => {
      const ctx = buildSafeBrandContext(scenario.brand, [], SYNTHETIC_CREATORS);

      // Private contact email/phone must NEVER appear in AI context
      expect(JSON.stringify(ctx)).not.toContain(scenario.brand.contactEmail ?? 'NEVER');
      expect(JSON.stringify(ctx)).not.toContain(scenario.brand.contactPhone ?? 'NEVER');

      const plan = buildDeterministicMockPlan(
        ctx,
        scenario.prompt,
        'orchestrator',
        scenario.budgetPaise,
      );
      const evaluation = evaluateMarketingStrategy(scenario.brand, SYNTHETIC_CREATORS, plan);

      expect(evaluation.passed).toBe(true);
      expect(evaluation.score).toBe(100);
      expect(JSON.stringify(plan)).toMatch(scenario.expectCategoryKeyword);

      if (scenario.expectCreatorHandle) {
        expect(
          plan.influencerCriteria.matchedPlatformCreators.some(
            (c) => c.handle === scenario.expectCreatorHandle,
          ),
        ).toBe(true);
      } else {
        // When no creators match (e.g. clothing/electronics), zero fake handles invented
        expect(plan.influencerCriteria.matchedPlatformCreators).toHaveLength(0);
      }
    });
  }

  it('flags invented creator handles, broken budget math, and guaranteed ROI claims', () => {
    const scenario = SYNTHETIC_BUSINESSES[0];
    if (!scenario) throw new Error('Missing scenario');
    const ctx = buildSafeBrandContext(scenario.brand, [], SYNTHETIC_CREATORS);
    const badPlan = buildDeterministicMockPlan(ctx, scenario.prompt, 'orchestrator', 10_000_000);
    const tampered = {
      ...badPlan,
      executiveSummary: `${badPlan.executiveSummary} Guaranteed 10x ROI!`,
      campaignPlan: {
        ...badPlan.campaignPlan,
        totalBudgetPaise: 9_999_999,
      },
      influencerCriteria: {
        ...badPlan.influencerCriteria,
        matchedPlatformCreators: [
          {
            creatorId: '99999999-0000-4000-8000-000000000099',
            handle: 'fake.invented.creator',
            displayName: 'Ghost',
            niches: ['skincare'],
            provenance: 'demo' as const,
          },
        ],
      },
    };
    const result = evaluateMarketingStrategy(scenario.brand, SYNTHETIC_CREATORS, tampered);
    expect(result.passed).toBe(false);
    expect(result.checks.find((c) => c.name === 'exact_inr_budget_math')?.passed).toBe(false);
    expect(result.checks.find((c) => c.name === 'no_invented_creators')?.passed).toBe(false);
    expect(result.checks.find((c) => c.name === 'no_unsupported_claims')?.passed).toBe(false);
  });
});
