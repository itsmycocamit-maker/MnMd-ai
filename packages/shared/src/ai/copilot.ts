import { z } from 'zod';
import { agentRoleSchema } from './agents.js';
import { consequentialActionTypeSchema } from './approvals.js';
import { socialPlatformSchema } from '../constants.js';
import { dataProvenanceSchema } from '../provenance.js';

export const COPILOT_SPECIALIST_ROLES = [
  'orchestrator',
  'brand_strategist',
  'campaign_strategist',
  'influencer_researcher',
] as const;

export type CopilotSpecialistRole = (typeof COPILOT_SPECIALIST_ROLES)[number];
export const copilotSpecialistRoleSchema = z.enum(COPILOT_SPECIALIST_ROLES);

export const budgetSplitItemSchema = z.object({
  channel: z.string().min(1).max(120),
  percentage: z.number().min(0).max(100),
  amountPaise: z.number().int().nonnegative(),
  rationale: z.string().min(1).max(400),
});

export const proposedActionSchema = z.object({
  actionType: consequentialActionTypeSchema,
  summary: z.string().min(10).max(500),
  estimatedCostPaise: z.number().int().nonnegative().optional(),
});

export const marketingStrategyPlanSchema = z.object({
  executiveSummary: z.string().min(10).max(1200),
  positioning: z.object({
    valueProposition: z.string().min(5).max(500),
    targetAudience: z.string().min(5).max(500),
    keyMessages: z.array(z.string().min(2).max(240)).min(1).max(6),
    toneGuidance: z.string().min(3).max(300),
  }),
  campaignPlan: z.object({
    recommendedDurationDays: z.number().int().min(1).max(365),
    recommendedPlatforms: z.array(socialPlatformSchema).min(1).max(6),
    totalBudgetPaise: z.number().int().nonnegative(),
    budgetSplit: z.array(budgetSplitItemSchema).min(1).max(6),
    milestones: z.array(z.string().min(3).max(240)).min(1).max(8),
  }),
  influencerCriteria: z.object({
    tiers: z.array(z.string().min(2).max(120)).min(1).max(5),
    niches: z.array(z.string().min(2).max(80)).min(1).max(8),
    contentFormats: z.array(z.string().min(2).max(100)).min(1).max(6),
    screeningChecks: z.array(z.string().min(3).max(200)).min(1).max(6),
    matchedPlatformCreators: z
      .array(
        z.object({
          creatorId: z.string().uuid(),
          handle: z.string(),
          displayName: z.string(),
          niches: z.array(z.string()),
          provenance: dataProvenanceSchema,
        }),
      )
      .max(10),
  }),
  contentHooks: z.object({
    english: z.array(z.string().min(3).max(240)).min(1).max(5),
    hinglish: z.array(z.string().min(3).max(240)).min(1).max(5),
    disclosureReminder: z.string().min(5).max(300),
  }),
  kpis: z.array(z.string().min(3).max(200)).min(1).max(8),
  proposedConsequentialActions: z.array(proposedActionSchema).max(5),
  limitations: z.array(z.string().min(3).max(300)).min(1).max(6),
});

export type MarketingStrategyPlan = z.infer<typeof marketingStrategyPlanSchema>;

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(2).max(140).optional(),
    primaryAgentRole: copilotSpecialistRoleSchema.default('orchestrator'),
  })
  .strict();

export type CreateConversationInput = z.infer<typeof createConversationSchema>;

export const sendCopilotMessageSchema = z
  .object({
    prompt: z.string().trim().min(5).max(2000),
    agentRole: copilotSpecialistRoleSchema.default('orchestrator'),
    generateStrategy: z.boolean().default(true),
    containsConfidentialData: z.boolean().default(false),
    preferredBudgetPaise: z.number().int().min(0).max(100_000_000_000).optional(),
  })
  .strict();

export type SendCopilotMessageInput = z.infer<typeof sendCopilotMessageSchema>;

export const reviewApprovalSchema = z
  .object({
    decision: z.enum(['approved', 'rejected']),
    reviewNote: z.string().trim().max(500).optional(),
  })
  .strict();

export type ReviewApprovalInput = z.infer<typeof reviewApprovalSchema>;

export const aiConversationSummarySchema = z.object({
  id: z.string().uuid(),
  brandId: z.string().uuid(),
  title: z.string(),
  primaryAgentRole: agentRoleSchema,
  status: z.enum(['active', 'archived']),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type AIConversationSummary = z.infer<typeof aiConversationSummarySchema>;

export const aiMessageSummarySchema = z.object({
  id: z.string().uuid(),
  conversationId: z.string().uuid(),
  senderRole: z.enum(['user', 'assistant', 'system']),
  agentRole: agentRoleSchema.nullable(),
  content: z.string(),
  providerMode: z.enum(['mock', 'disabled', 'live']),
  providerId: z.string(),
  modelId: z.string().nullable(),
  provenance: dataProvenanceSchema,
  runId: z.string().uuid().nullable(),
  strategyId: z.string().uuid().nullable(),
  createdAt: z.string().datetime(),
});

export type AIMessageSummary = z.infer<typeof aiMessageSummarySchema>;

export const aiStrategySummarySchema = z.object({
  id: z.string().uuid(),
  brandId: z.string().uuid(),
  conversationId: z.string().uuid().nullable(),
  title: z.string(),
  summary: z.string(),
  structuredPlan: marketingStrategyPlanSchema,
  providerMode: z.enum(['mock', 'disabled', 'live']),
  providerId: z.string(),
  modelId: z.string().nullable(),
  provenance: dataProvenanceSchema,
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type AIStrategySummary = z.infer<typeof aiStrategySummarySchema>;

export const aiRunSummarySchema = z.object({
  id: z.string().uuid(),
  workspaceId: z.string().uuid(),
  agentRole: agentRoleSchema,
  status: z.string(),
  providerMode: z.string(),
  dataProvenance: dataProvenanceSchema,
  inputSummary: z.string(),
  outputSummary: z.string().nullable(),
  startedAt: z.string().datetime(),
  finishedAt: z.string().datetime().nullable(),
  tools: z.array(
    z.object({
      id: z.string().uuid(),
      toolName: z.string(),
      riskLevel: z.string(),
      status: z.string(),
    }),
  ),
});

export type AIRunSummary = z.infer<typeof aiRunSummarySchema>;
