import {
  marketingStrategyPlanSchema,
  type AIConversationSummary,
  type AIMessageSummary,
  type AIRunSummary,
  type AIStrategySummary,
  type AgentRole,
  type ApprovalRequest,
  type ConsequentialActionType,
  type CopilotSpecialistRole,
  type DataProvenance,
  type MarketingStrategyPlan,
} from '@influence-ai/shared';
import { and, desc, eq } from 'drizzle-orm';
import type { AppDatabase } from './client.js';
import {
  aiAgentRuns,
  aiConversations,
  aiMessages,
  aiStrategies,
  aiToolInvocations,
  approvalRequests,
  auditLogs,
} from './schema.js';

export interface CopilotRepository {
  readonly isConfigured: boolean;
  listConversations(brandId: string): Promise<readonly AIConversationSummary[]>;
  getConversation(brandId: string, conversationId: string): Promise<AIConversationSummary | null>;
  createConversation(input: {
    readonly brandId: string;
    readonly userId: string;
    readonly title: string;
    readonly primaryAgentRole: CopilotSpecialistRole;
    readonly requestId: string;
  }): Promise<AIConversationSummary>;
  listMessages(brandId: string, conversationId: string): Promise<readonly AIMessageSummary[]>;
  persistCopilotTurn(input: {
    readonly brandId: string;
    readonly conversationId: string;
    readonly userId: string;
    readonly userPrompt: string;
    readonly agentRole: CopilotSpecialistRole;
    readonly specialistChain: readonly AgentRole[];
    readonly toolsUsed: readonly {
      readonly toolName: string;
      readonly riskLevel: string;
      readonly status: string;
    }[];
    readonly assistantContent: string;
    readonly providerMode: 'mock' | 'disabled' | 'live';
    readonly providerId: string;
    readonly modelId: string | null;
    readonly provenance: DataProvenance;
    readonly strategyTitle: string;
    readonly strategySummary: string;
    readonly structuredPlan: MarketingStrategyPlan | null;
    readonly proposedActions: readonly {
      readonly actionType: ConsequentialActionType;
      readonly summary: string;
      readonly estimatedCostPaise?: number | undefined;
    }[];
    readonly requestId: string;
  }): Promise<{
    readonly userMessage: AIMessageSummary;
    readonly assistantMessage: AIMessageSummary;
    readonly strategy: AIStrategySummary | null;
    readonly runId: string;
    readonly approvalsCreated: readonly ApprovalRequest[];
  }>;
  listStrategies(brandId: string): Promise<readonly AIStrategySummary[]>;
  getStrategy(brandId: string, strategyId: string): Promise<AIStrategySummary | null>;
  deleteStrategy(
    brandId: string,
    strategyId: string,
    actorUserId: string,
    requestId: string,
  ): Promise<boolean>;
  listRuns(brandId: string): Promise<readonly AIRunSummary[]>;
  listApprovals(brandId: string): Promise<readonly ApprovalRequest[]>;
  reviewApproval(input: {
    readonly brandId: string;
    readonly approvalId: string;
    readonly reviewerUserId: string;
    readonly decision: 'approved' | 'rejected';
    readonly reviewNote: string | null;
    readonly requestId: string;
  }): Promise<ApprovalRequest | 'not_found' | 'already_reviewed'>;
}

function mapConversation(row: typeof aiConversations.$inferSelect): AIConversationSummary {
  return {
    id: row.id,
    brandId: row.brandId,
    title: row.title,
    primaryAgentRole: row.primaryAgentRole,
    status: row.status === 'archived' ? 'archived' : 'active',
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapMessage(row: typeof aiMessages.$inferSelect): AIMessageSummary {
  return {
    id: row.id,
    conversationId: row.conversationId,
    senderRole:
      row.senderRole === 'user' || row.senderRole === 'system' ? row.senderRole : 'assistant',
    agentRole: row.agentRole,
    content: row.content,
    providerMode:
      row.providerMode === 'live' || row.providerMode === 'disabled' ? row.providerMode : 'mock',
    providerId: row.providerId,
    modelId: row.modelId,
    provenance: row.provenance,
    runId: row.runId,
    strategyId: row.strategyId,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapStrategy(row: typeof aiStrategies.$inferSelect): AIStrategySummary {
  const parsed = marketingStrategyPlanSchema.parse(row.structuredPlan);
  return {
    id: row.id,
    brandId: row.brandId,
    conversationId: row.conversationId,
    title: row.title,
    summary: row.summary,
    structuredPlan: parsed,
    providerMode:
      row.providerMode === 'live' || row.providerMode === 'disabled' ? row.providerMode : 'mock',
    providerId: row.providerId,
    modelId: row.modelId,
    provenance: row.provenance,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapApproval(row: typeof approvalRequests.$inferSelect): ApprovalRequest {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    requestedByUserId: row.requestedByUserId,
    agentRole: row.agentRole,
    actionType: row.actionType,
    status: row.status,
    summary: row.summary,
    payloadPreview: row.payloadPreview,
    estimatedCostPaise: row.estimatedCostPaise,
    reviewedByUserId: row.reviewedByUserId,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    reviewNote: row.reviewNote,
    createdAt: row.createdAt.toISOString(),
  };
}

export function createDrizzleCopilotRepository(db: AppDatabase): CopilotRepository {
  return {
    isConfigured: true,

    async listConversations(brandId) {
      const rows = await db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.brandId, brandId))
        .orderBy(desc(aiConversations.updatedAt));
      return rows.map(mapConversation);
    },

    async getConversation(brandId, conversationId) {
      const [row] = await db
        .select()
        .from(aiConversations)
        .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.brandId, brandId)))
        .limit(1);
      return row ? mapConversation(row) : null;
    },

    async createConversation(input) {
      return db.transaction(async (tx) => {
        const [row] = await tx
          .insert(aiConversations)
          .values({
            brandId: input.brandId,
            createdByUserId: input.userId,
            title: input.title,
            primaryAgentRole: input.primaryAgentRole,
            status: 'active',
          })
          .returning();
        if (!row) throw new Error('Failed to create AI conversation.');

        await tx.insert(auditLogs).values({
          actorUserId: input.userId,
          action: 'ai.conversation_created',
          resourceType: 'ai_conversation',
          resourceId: row.id,
          requestId: input.requestId,
          metadata: { brandId: input.brandId, agentRole: input.primaryAgentRole },
        });

        return mapConversation(row);
      });
    },

    async listMessages(brandId, conversationId) {
      const rows = await db
        .select()
        .from(aiMessages)
        .where(and(eq(aiMessages.conversationId, conversationId), eq(aiMessages.brandId, brandId)))
        .orderBy(aiMessages.createdAt);
      return rows.map(mapMessage);
    },

    async persistCopilotTurn(input) {
      return db.transaction(async (tx) => {
        const now = new Date();

        // 1. User message
        const [userRow] = await tx
          .insert(aiMessages)
          .values({
            conversationId: input.conversationId,
            brandId: input.brandId,
            senderRole: 'user',
            agentRole: null,
            content: input.userPrompt,
            providerMode: input.providerMode,
            providerId: input.providerId,
            modelId: input.modelId,
            provenance: 'self_reported',
          })
          .returning();
        if (!userRow) throw new Error('Failed to persist user message.');

        // 2. Orchestration run record
        const [runRow] = await tx
          .insert(aiAgentRuns)
          .values({
            workspaceType: 'brand',
            workspaceId: input.brandId,
            actorUserId: input.userId,
            agentRole: input.agentRole,
            status: input.proposedActions.length > 0 ? 'awaiting_approval' : 'completed',
            providerMode: input.providerMode,
            dataProvenance: input.provenance,
            inputSummary: input.userPrompt.slice(0, 240),
            outputSummary: input.strategySummary.slice(0, 320),
            startedAt: now,
            finishedAt: now,
          })
          .returning();
        if (!runRow) throw new Error('Failed to persist AI run.');

        // 3. Tool invocation records
        for (const tool of input.toolsUsed) {
          await tx.insert(aiToolInvocations).values({
            runId: runRow.id,
            toolName: tool.toolName,
            riskLevel: tool.riskLevel,
            status: tool.status,
            requestedAt: now,
            completedAt: now,
          });
        }

        // 4. Saved strategy record (when requested)
        let savedStrategy: AIStrategySummary | null = null;
        if (input.structuredPlan) {
          const [strategyRow] = await tx
            .insert(aiStrategies)
            .values({
              brandId: input.brandId,
              conversationId: input.conversationId,
              createdByUserId: input.userId,
              title: input.strategyTitle,
              summary: input.strategySummary,
              structuredPlan: input.structuredPlan,
              providerMode: input.providerMode,
              providerId: input.providerId,
              modelId: input.modelId,
              provenance: input.provenance,
            })
            .returning();
          if (strategyRow) {
            savedStrategy = mapStrategy(strategyRow);
          }
        }

        // 5. Assistant message linked to run & strategy
        const [assistantRow] = await tx
          .insert(aiMessages)
          .values({
            conversationId: input.conversationId,
            brandId: input.brandId,
            senderRole: 'assistant',
            agentRole: input.agentRole,
            content: input.assistantContent,
            providerMode: input.providerMode,
            providerId: input.providerId,
            modelId: input.modelId,
            provenance: input.provenance,
            runId: runRow.id,
            strategyId: savedStrategy?.id ?? null,
          })
          .returning();
        if (!assistantRow) throw new Error('Failed to persist assistant message.');

        // 6. Queue consequential actions as pending approvals (never executed autonomously)
        const createdApprovals: ApprovalRequest[] = [];
        for (const action of input.proposedActions) {
          const [appRow] = await tx
            .insert(approvalRequests)
            .values({
              workspaceId: input.brandId,
              requestedByUserId: input.userId,
              agentRole: input.agentRole,
              actionType: action.actionType,
              status: 'pending',
              summary: action.summary,
              payloadPreview: {
                source: 'brand_copilot',
                runId: runRow.id,
                strategyId: savedStrategy?.id ?? null,
                providerMode: input.providerMode,
              },
              estimatedCostPaise: action.estimatedCostPaise ?? null,
            })
            .returning();
          if (appRow) {
            createdApprovals.push(mapApproval(appRow));
          }
        }

        // 7. Touch conversation timestamp & audit log
        await tx
          .update(aiConversations)
          .set({ updatedAt: now })
          .where(eq(aiConversations.id, input.conversationId));

        await tx.insert(auditLogs).values({
          actorUserId: input.userId,
          action: 'ai.copilot_run_completed',
          resourceType: 'ai_agent_run',
          resourceId: runRow.id,
          requestId: input.requestId,
          metadata: {
            brandId: input.brandId,
            agentRole: input.agentRole,
            specialistChain: input.specialistChain,
            providerMode: input.providerMode,
            approvalsQueued: createdApprovals.length,
            strategySaved: Boolean(savedStrategy),
          },
        });

        return {
          userMessage: mapMessage(userRow),
          assistantMessage: mapMessage(assistantRow),
          strategy: savedStrategy,
          runId: runRow.id,
          approvalsCreated: createdApprovals,
        };
      });
    },

    async listStrategies(brandId) {
      const rows = await db
        .select()
        .from(aiStrategies)
        .where(eq(aiStrategies.brandId, brandId))
        .orderBy(desc(aiStrategies.createdAt));
      return rows.map(mapStrategy);
    },

    async getStrategy(brandId, strategyId) {
      const [row] = await db
        .select()
        .from(aiStrategies)
        .where(and(eq(aiStrategies.id, strategyId), eq(aiStrategies.brandId, brandId)))
        .limit(1);
      return row ? mapStrategy(row) : null;
    },

    async deleteStrategy(brandId, strategyId, actorUserId, requestId) {
      const [deleted] = await db
        .delete(aiStrategies)
        .where(and(eq(aiStrategies.id, strategyId), eq(aiStrategies.brandId, brandId)))
        .returning({ id: aiStrategies.id });
      if (!deleted) return false;
      await db.insert(auditLogs).values({
        actorUserId,
        action: 'ai.strategy_deleted',
        resourceType: 'ai_strategy',
        resourceId: strategyId,
        requestId,
        metadata: { brandId },
      });
      return true;
    },

    async listRuns(brandId) {
      const runs = await db
        .select()
        .from(aiAgentRuns)
        .where(eq(aiAgentRuns.workspaceId, brandId))
        .orderBy(desc(aiAgentRuns.startedAt))
        .limit(30);

      const results: AIRunSummary[] = [];
      for (const r of runs) {
        const tools = await db
          .select({
            id: aiToolInvocations.id,
            toolName: aiToolInvocations.toolName,
            riskLevel: aiToolInvocations.riskLevel,
            status: aiToolInvocations.status,
          })
          .from(aiToolInvocations)
          .where(eq(aiToolInvocations.runId, r.id));
        results.push({
          id: r.id,
          workspaceId: r.workspaceId,
          agentRole: r.agentRole,
          status: r.status,
          providerMode: r.providerMode,
          dataProvenance: r.dataProvenance,
          inputSummary: r.inputSummary,
          outputSummary: r.outputSummary,
          startedAt: r.startedAt.toISOString(),
          finishedAt: r.finishedAt ? r.finishedAt.toISOString() : null,
          tools,
        });
      }
      return results;
    },

    async listApprovals(brandId) {
      const rows = await db
        .select()
        .from(approvalRequests)
        .where(eq(approvalRequests.workspaceId, brandId))
        .orderBy(desc(approvalRequests.createdAt));
      return rows.map(mapApproval);
    },

    async reviewApproval(input) {
      return db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(approvalRequests)
          .where(
            and(
              eq(approvalRequests.id, input.approvalId),
              eq(approvalRequests.workspaceId, input.brandId),
            ),
          )
          .limit(1);
        if (!existing) return 'not_found';
        if (existing.status !== 'pending') return 'already_reviewed';

        const now = new Date();
        const [updated] = await tx
          .update(approvalRequests)
          .set({
            status: input.decision,
            reviewedByUserId: input.reviewerUserId,
            reviewedAt: now,
            reviewNote: input.reviewNote,
          })
          .where(eq(approvalRequests.id, existing.id))
          .returning();
        if (!updated) return 'not_found';

        await tx.insert(auditLogs).values({
          actorUserId: input.reviewerUserId,
          action: `ai.approval_${input.decision}`,
          resourceType: 'approval_request',
          resourceId: existing.id,
          requestId: input.requestId,
          metadata: { brandId: input.brandId, actionType: existing.actionType },
        });

        return mapApproval(updated);
      });
    },
  };
}

const unconfiguredError = (): Promise<never> =>
  Promise.reject(new Error('DATABASE_NOT_CONFIGURED'));

export const unconfiguredCopilotRepository: CopilotRepository = {
  isConfigured: false,
  listConversations: () => Promise.resolve([]),
  getConversation: () => Promise.resolve(null),
  createConversation: unconfiguredError,
  listMessages: () => Promise.resolve([]),
  persistCopilotTurn: unconfiguredError,
  listStrategies: () => Promise.resolve([]),
  getStrategy: () => Promise.resolve(null),
  deleteStrategy: () => Promise.resolve(false),
  listRuns: () => Promise.resolve([]),
  listApprovals: () => Promise.resolve([]),
  reviewApproval: unconfiguredError,
};
