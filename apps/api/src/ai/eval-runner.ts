import type { BrandProfile, CreatorPublicProfile } from '@influence-ai/shared';
import { loadConfig } from '../config/env.js';
import { buildSafeBrandContext, runBrandCopilot } from './copilot.js';
import { evaluateMarketingStrategy } from './eval-suite.js';
import { createAIRuntime } from './registry.js';

const NOW = '2026-12-29T00:00:00.000Z';

const SYNTHETIC_CREATORS: readonly CreatorPublicProfile[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    handle: 'synth.skin.blr',
    displayName: 'Synthetic Skin Creator',
    niches: ['skincare', 'beauty'],
    contentCategories: ['reels'],
    primaryLanguage: 'English',
    city: 'Bengaluru',
    bio: 'Synthetic test creator.',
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
    bio: 'Synthetic test creator.',
    audienceSizeSelfReported: 8500,
    audienceRegionSelfReported: 'Pune',
    audienceProvenance: 'self_reported',
    socialAccounts: [],
    provenance: 'self_reported',
    verificationStatus: 'unverified',
    createdAt: NOW,
  },
];

const SYNTHETIC_SCENARIOS: readonly {
  readonly brand: BrandProfile;
  readonly prompt: string;
  readonly budgetPaise: number;
}[] = [
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000001',
      ownerUserId: '30000000-0000-4000-8000-000000000001',
      name: 'Kaveri Botanicals',
      category: 'Skincare',
      websiteUrl: null,
      description: 'Lightweight niacinamide sunscreen for humid Indian weather.',
      location: 'Bengaluru',
      contactEmail: null,
      contactPhone: null,
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Launch summer sunscreen routine campaign with Bengaluru micro creators.',
    budgetPaise: 15_000_000,
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000002',
      ownerUserId: '30000000-0000-4000-8000-000000000002',
      name: 'Zari Loom Collective',
      category: 'Clothing & Apparel',
      websiteUrl: null,
      description: 'Handloom cotton kurta sets crafted in Jaipur.',
      location: 'Jaipur',
      contactEmail: null,
      contactPhone: null,
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Promote festive handloom kurta sets with styling videos.',
    budgetPaise: 25_000_000,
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
      contactEmail: null,
      contactPhone: null,
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Drive weekend dinner walk-ins from Pune food lovers.',
    budgetPaise: 6_000_000,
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
      contactEmail: null,
      contactPhone: null,
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Increase back-to-college laptop demos and local warranty awareness.',
    budgetPaise: 12_000_000,
  },
  {
    brand: {
      id: '20000000-0000-4000-8000-000000000005',
      ownerUserId: '30000000-0000-4000-8000-000000000005',
      name: 'Malwa Millet Foods',
      category: 'D2C Food Brand',
      websiteUrl: null,
      description: 'Roasted jowar and ragi evening snacks with zero palm oil.',
      location: 'Indore',
      contactEmail: null,
      contactPhone: null,
      countryCode: 'IN',
      defaultCurrency: 'INR',
      provenance: 'demo',
      createdAt: NOW,
      updatedAt: NOW,
    },
    prompt: 'Grow trial-pack orders for healthy millet snacks across Indian households.',
    budgetPaise: 10_000_000,
  },
];

async function main(): Promise<void> {
  const config = loadConfig();
  const runtime = createAIRuntime({
    mode: config.aiProviderMode,
    apiKey: config.aiApiKey,
    baseUrl: config.aiBaseUrl,
    model: config.aiModel,
    privacyApproved: config.aiPrivacyApproved,
  });

  process.stdout.write(
    `Copilot Eval Runner — activeMode=${runtime.status.activeMode}, provider=${runtime.status.providerId}\n`,
  );
  if (runtime.status.missingCredentialReason) {
    process.stdout.write(`Notice: ${runtime.status.missingCredentialReason}\n`);
  }

  let allPassed = true;
  for (const scenario of SYNTHETIC_SCENARIOS) {
    const context = buildSafeBrandContext(scenario.brand, [], SYNTHETIC_CREATORS);
    const result = await runBrandCopilot({
      runtime,
      context,
      prompt: scenario.prompt,
      agentRole: 'orchestrator',
      generateStrategy: true,
      containsConfidentialData: false,
      preferredBudgetPaise: scenario.budgetPaise,
      correlationId: `eval-${scenario.brand.id}`,
    });
    if (!result.structuredPlan) {
      allPassed = false;
      process.stdout.write(`FAIL ${scenario.brand.name}: no structuredPlan returned\n`);
      continue;
    }
    const evalFinding = evaluateMarketingStrategy(
      scenario.brand,
      SYNTHETIC_CREATORS,
      result.structuredPlan,
    );
    process.stdout.write(
      `${evalFinding.passed ? 'PASS' : 'FAIL'} [${evalFinding.score}%] ${scenario.brand.name} (${scenario.brand.category}) mode=${result.providerMode}\n`,
    );
    if (!evalFinding.passed) {
      allPassed = false;
      for (const chk of evalFinding.checks.filter((c) => !c.passed)) {
        process.stdout.write(`   - ${chk.name}: ${chk.detail}\n`);
      }
    }
  }

  if (!allPassed) {
    process.exitCode = 1;
  }
}

main().catch((err: unknown) => {
  process.stderr.write(
    `Eval runner failed: ${err instanceof Error ? err.message : 'Unknown error'}\n`,
  );
  process.exitCode = 1;
});
