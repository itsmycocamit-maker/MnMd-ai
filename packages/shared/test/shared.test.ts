import {
  AGENT_CATALOG,
  MockAIAdapter,
  ToolRegistry,
  createAIGateway,
  createBrandSchema,
  createCampaignSchema,
  createProvenancedValue,
  formatINRCompactFromPaise,
  formatINRFromPaise,
  formatRupeesInput,
  hasPermission,
  registerSchema,
  requiresHumanApproval,
  rupeesToPaise,
  type AIProviderAdapter,
} from '../src/index.js';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';

describe('INR currency utilities', () => {
  it('formats paise into Indian Rupee grouping accurately', () => {
    expect(formatINRFromPaise(0)).toBe('₹0');
    expect(formatINRFromPaise(150_000)).toBe('₹1,500');
    expect(formatINRFromPaise(12_345_678)).toBe('₹1,23,456.78');
    expect(formatRupeesInput(150_000)).toBe('1500');
    expect(formatRupeesInput(150_050)).toBe('1500.50');
    expect(formatRupeesInput(null)).toBe('');
  });

  it('formats compact lakh and crore amounts', () => {
    expect(formatINRCompactFromPaise(500_000)).toBe('₹5K');
    expect(formatINRCompactFromPaise(25_000_000)).toBe('₹2.5 L');
    expect(formatINRCompactFromPaise(1_250_000_000)).toBe('₹1.25 Cr');
  });

  it('converts rupees to safe integer paise and rejects floats/negatives', () => {
    expect(rupeesToPaise(499.95)).toBe(49_995);
    expect(() => rupeesToPaise(-10)).toThrow(RangeError);
    expect(() => formatINRFromPaise(12.5)).toThrow(RangeError);
  });
});

describe('roles and permissions', () => {
  it('strictly separates brand, creator, and admin capabilities', () => {
    expect(hasPermission('brand_owner', 'campaign:write_own')).toBe(true);
    expect(hasPermission('brand_owner', 'admin:read_overview')).toBe(false);
    expect(hasPermission('brand_member', 'ai:approve_action')).toBe(false);
    expect(hasPermission('creator', 'creator:read_own_private')).toBe(true);
    expect(hasPermission('creator', 'brand:write_own')).toBe(false);
    expect(hasPermission('moderator', 'admin:moderate_content')).toBe(true);
    expect(hasPermission('moderator', 'admin:manage_users')).toBe(false);
    expect(hasPermission('admin', 'admin:manage_users')).toBe(true);
  });
});

describe('provenance and strict Zod schemas', () => {
  it('tags provenanced values explicitly', () => {
    const tagged = createProvenancedValue(1200, 'demo', 'local-fixture');
    expect(tagged.provenance).toBe('demo');
    expect(tagged.value).toBe(1200);
  });

  it('enforces strong self-signup roles and password policy', () => {
    expect(
      registerSchema.safeParse({
        email: 'admin@example.com',
        password: 'StrongPassword123',
        displayName: 'Hack Attempt',
        role: 'admin',
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: 'user@example.com',
        password: 'weak',
        displayName: 'Weak Pass',
        role: 'brand_owner',
      }).success,
    ).toBe(false);

    expect(
      registerSchema.safeParse({
        email: 'founder@brand.in',
        password: 'StrongPassword123',
        displayName: 'Brand Founder',
        role: 'brand_owner',
      }).success,
    ).toBe(true);
  });

  it('rejects unknown ownership injection fields and invalid campaign dates/budgets', () => {
    expect(
      createBrandSchema.safeParse({
        name: 'Chai Craft Co',
        category: 'Beverages',
        ownerUserId: '00000000-0000-0000-0000-000000000001',
      }).success,
    ).toBe(false);

    expect(
      createCampaignSchema.safeParse({
        title: 'Festive Launch',
        objective: 'Increase D2C conversions across metro cities',
        budgetPaise: 10_000_000,
        targetPlatforms: ['instagram'],
        startDate: '2026-10-15',
        endDate: '2026-10-01',
      }).success,
    ).toBe(false);

    expect(
      createCampaignSchema.safeParse({
        title: 'Festive Launch',
        objective: 'Increase D2C conversions across metro cities',
        budgetPaise: 10_000_000,
        targetPlatforms: ['instagram'],
        startDate: '2026-10-01',
        endDate: '2026-10-15',
      }).success,
    ).toBe(true);
  });
});

describe('AI architecture guardrails', () => {
  it('defines orchestrator plus 6 specialist agents', () => {
    expect(AGENT_CATALOG).toHaveLength(7);
    expect(AGENT_CATALOG[0]?.role).toBe('orchestrator');
  });

  it('returns clearly labelled simulated demo output from MockAIAdapter', async () => {
    const gateway = createAIGateway(new MockAIAdapter());
    const result = await gateway.run({
      agentRole: 'brand_strategist',
      prompt: 'Draft positioning for a Pune skincare startup',
      sensitivity: 'internal',
      correlationId: 'test-corr-1',
    });
    expect(result.provenance).toBe('demo');
    expect(result.externalCallPerformed).toBe(false);
    expect(result.mode).toBe('mock');
  });

  it('blocks confidential and personal data from unapproved external AI adapters', async () => {
    const unapprovedExternal: AIProviderAdapter = {
      providerId: 'unapproved-external-test',
      mode: 'live',
      isExternal: true,
      privacyApprovedForConfidential: false,
      generate: () =>
        Promise.resolve({
          providerId: 'unapproved-external-test',
          mode: 'live',
          provenance: 'live',
          content: 'should never execute',
          externalCallPerformed: true,
          disclaimer: 'test',
        }),
    };
    const gateway = createAIGateway(unapprovedExternal);
    await expect(
      gateway.run({
        agentRole: 'outreach_assistant',
        prompt: 'Creator phone numbers',
        sensitivity: 'personal_data',
        correlationId: 'test-corr-2',
      }),
    ).rejects.toThrow('PRIVACY_BLOCKED');

    await expect(
      gateway.run({
        agentRole: 'campaign_strategist',
        prompt: 'Internal margin sheet',
        sensitivity: 'confidential_business',
        correlationId: 'test-corr-3',
      }),
    ).rejects.toThrow('PRIVACY_BLOCKED');
  });

  it('refuses registering consequential tools without human approval', () => {
    const registry = new ToolRegistry();
    expect(() => {
      registry.register({
        name: 'unsafe.spend',
        description: 'Spends money autonomously',
        riskLevel: 'consequential',
        requiresHumanApproval: false,
        maxSensitivity: 'internal',
        inputSchema: z.object({}),
        execute: () => Promise.resolve(null),
      });
    }).toThrow('must require human approval');

    expect(requiresHumanApproval('send_external_message')).toBe(true);
    expect(requiresHumanApproval('spend_budget')).toBe(true);
    expect(requiresHumanApproval('publish_content')).toBe(true);
  });
});
