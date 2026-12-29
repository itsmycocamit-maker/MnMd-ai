import {
  CONSEQUENTIAL_ACTION_TYPES,
  createApprovalRequestSchema,
  createConversationSchema,
  reviewApprovalSchema,
  sendCopilotMessageSchema,
  uuidSchema,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import { buildSafeBrandContext, runBrandCopilot } from '../ai/copilot.js';
import type { AIRuntime } from '../ai/registry.js';
import type { CopilotRepository } from '../db/copilot-repository.js';
import type { AppRepository } from '../db/repositories.js';
import {
  AppError,
  conflict,
  jsonSuccess,
  notFound,
  serviceUnavailable,
  validationError,
} from '../lib/errors.js';
import { assertBrandAccess, getActor, requireAuth, requirePermission } from '../middleware/auth.js';

function ensureConfigured(repo: AppRepository, copilotRepo: CopilotRepository): void {
  if (!repo.isConfigured || !copilotRepo.isConfigured) {
    throw serviceUnavailable('PostgreSQL database is not configured yet.');
  }
}

export function createAIRoutes(
  aiRuntime: AIRuntime,
  repo: AppRepository,
  copilotRepo: CopilotRepository,
): Hono {
  const router = new Hono();

  // Public non-sensitive catalog & active provider status (NEVER includes API keys).
  router.get('/agents', (c) => {
    return jsonSuccess(c, {
      gatewayMode: aiRuntime.status.activeMode,
      providerId: aiRuntime.status.providerId,
      modelId: aiRuntime.status.modelId,
      configuredMode: aiRuntime.status.configuredMode,
      externalCallsEnabled: aiRuntime.status.externalCallsEnabled,
      privacyApprovedForConfidential: aiRuntime.status.privacyApprovedForConfidential,
      privacyApprovedForPersonalData: false,
      missingCredentialReason: aiRuntime.status.missingCredentialReason,
      provenance: aiRuntime.status.activeMode === 'live' ? ('live' as const) : ('demo' as const),
      humanApprovalRequiredActions: CONSEQUENTIAL_ACTION_TYPES,
      agents: aiRuntime.agents,
      registeredTools: aiRuntime.toolRegistry.list(),
    });
  });

  // ---------------------------------------------------------------------------
  // Brand-specific AI Copilot Conversations & Orchestration
  // ---------------------------------------------------------------------------

  router.get(
    '/workspaces/:brandId/conversations',
    requireAuth(),
    requirePermission('ai:read_agents'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const items = await copilotRepo.listConversations(brand.id);
      return jsonSuccess(c, { items });
    },
  );

  router.post(
    '/workspaces/:brandId/conversations',
    requireAuth(),
    requirePermission('ai:request_run'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const body: unknown = await c.req.json().catch(() => ({}));
      const parsed = createConversationSchema.safeParse(body);
      if (!parsed.success) {
        throw validationError('Invalid conversation payload.');
      }
      const created = await copilotRepo.createConversation({
        brandId: brand.id,
        userId: actor.userId,
        title: parsed.data.title ?? `${brand.name} Copilot Thread`,
        primaryAgentRole: parsed.data.primaryAgentRole,
        requestId: c.get('requestId'),
      });
      return jsonSuccess(c, created, 201);
    },
  );

  router.get(
    '/workspaces/:brandId/conversations/:conversationId',
    requireAuth(),
    requirePermission('ai:read_agents'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const convIdCheck = uuidSchema.safeParse(c.req.param('conversationId'));
      if (!brandIdCheck.success || !convIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const conversation = await copilotRepo.getConversation(brand.id, convIdCheck.data);
      if (!conversation) throw notFound('Conversation not found.');
      const messages = await copilotRepo.listMessages(brand.id, conversation.id);
      return jsonSuccess(c, { conversation, messages });
    },
  );

  router.post(
    '/workspaces/:brandId/conversations/:conversationId/messages',
    requireAuth(),
    requirePermission('ai:request_run'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const convIdCheck = uuidSchema.safeParse(c.req.param('conversationId'));
      if (!brandIdCheck.success || !convIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const conversation = await copilotRepo.getConversation(brand.id, convIdCheck.data);
      if (!conversation) throw notFound('Conversation not found.');

      const body: unknown = await c.req.json().catch(() => null);
      const parsed = sendCopilotMessageSchema.safeParse(body);
      if (!parsed.success) {
        throw validationError(
          'Invalid prompt payload.',
          parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        );
      }

      // Retrieve strictly sanitized context from PostgreSQL via registered read-only tools.
      const [campaigns, publicCreators] = await Promise.all([
        repo.listCampaignsByBrand(brand.id, { includeArchived: false }),
        repo.listPublicCreators(),
      ]);
      const safeContext = buildSafeBrandContext(brand, campaigns, publicCreators);

      const toolsUsed = [
        { toolName: 'brand.get_context', riskLevel: 'read_only', status: 'executed' },
        { toolName: 'campaign.list_summary', riskLevel: 'read_only', status: 'executed' },
        { toolName: 'creator.search_public', riskLevel: 'read_only', status: 'executed' },
      ];

      let result;
      try {
        result = await runBrandCopilot({
          runtime: aiRuntime,
          context: safeContext,
          prompt: parsed.data.prompt,
          agentRole: parsed.data.agentRole,
          generateStrategy: parsed.data.generateStrategy,
          containsConfidentialData: parsed.data.containsConfidentialData,
          preferredBudgetPaise: parsed.data.preferredBudgetPaise,
          correlationId: c.get('requestId'),
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI execution failed.';
        if (msg.startsWith('PRIVACY_BLOCKED')) {
          throw new AppError('PRIVACY_BLOCKED', msg, 403);
        }
        if (msg.startsWith('AI_PROVIDER_RATE_LIMITED')) {
          throw new AppError('RATE_LIMITED', msg, 429);
        }
        if (msg.startsWith('AI_PROVIDER_TIMEOUT')) {
          throw new AppError('SERVICE_UNAVAILABLE', msg, 504);
        }
        if (msg.startsWith('AI_DISABLED')) {
          throw serviceUnavailable(msg);
        }
        throw new AppError(
          'SERVICE_UNAVAILABLE',
          'AI provider could not complete the request.',
          502,
        );
      }

      if (result.structuredPlan) {
        toolsUsed.push({
          toolName: 'strategy.save_draft',
          riskLevel: 'draft_write',
          status: 'executed',
        });
      }
      if (result.proposedActions.length > 0) {
        toolsUsed.push({
          toolName: 'outreach.send_external_message',
          riskLevel: 'consequential',
          status: 'awaiting_approval',
        });
      }

      const persisted = await copilotRepo.persistCopilotTurn({
        brandId: brand.id,
        conversationId: conversation.id,
        userId: actor.userId,
        userPrompt: parsed.data.prompt,
        agentRole: parsed.data.agentRole,
        specialistChain: result.specialistChain,
        toolsUsed,
        assistantContent: result.assistantMessage,
        providerMode: result.providerMode,
        providerId: result.providerId,
        modelId: result.modelId,
        provenance: result.provenance,
        strategyTitle: result.strategyTitle,
        strategySummary: result.strategySummary,
        structuredPlan: result.structuredPlan,
        proposedActions: result.proposedActions,
        requestId: c.get('requestId'),
      });

      return jsonSuccess(c, persisted, 201);
    },
  );

  // ---------------------------------------------------------------------------
  // Saved Marketing Strategies
  // ---------------------------------------------------------------------------

  router.get(
    '/workspaces/:brandId/strategies',
    requireAuth(),
    requirePermission('ai:read_agents'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const items = await copilotRepo.listStrategies(brand.id);
      return jsonSuccess(c, { items });
    },
  );

  router.delete(
    '/workspaces/:brandId/strategies/:strategyId',
    requireAuth(),
    requirePermission('ai:request_run'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const stratIdCheck = uuidSchema.safeParse(c.req.param('strategyId'));
      if (!brandIdCheck.success || !stratIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const deleted = await copilotRepo.deleteStrategy(
        brand.id,
        stratIdCheck.data,
        actor.userId,
        c.get('requestId'),
      );
      if (!deleted) throw notFound('Saved strategy not found.');
      return jsonSuccess(c, { deleted: true });
    },
  );

  // ---------------------------------------------------------------------------
  // Orchestration Run History
  // ---------------------------------------------------------------------------

  router.get(
    '/workspaces/:brandId/runs',
    requireAuth(),
    requirePermission('ai:read_agents'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const items = await copilotRepo.listRuns(brand.id);
      return jsonSuccess(c, { items });
    },
  );

  // ---------------------------------------------------------------------------
  // Human Approval Workflow
  // ---------------------------------------------------------------------------

  router.post(
    '/workspaces/:brandId/approvals',
    requireAuth(),
    requirePermission('ai:request_run'),
    async (c) => {
      if (!repo.isConfigured) {
        throw serviceUnavailable('PostgreSQL database is not configured yet.');
      }
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const body: unknown = await c.req.json().catch(() => null);
      const parsed = createApprovalRequestSchema.safeParse(body);
      if (!parsed.success) {
        throw validationError(
          'Invalid approval request payload.',
          parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        );
      }
      const approval = await repo.createApprovalRequest(brand.id, actor.userId, parsed.data);
      return jsonSuccess(c, approval, 201);
    },
  );

  router.get(
    '/workspaces/:brandId/approvals',
    requireAuth(),
    requirePermission('ai:read_agents'),
    async (c) => {
      if (!repo.isConfigured) {
        throw serviceUnavailable('PostgreSQL database is not configured yet.');
      }
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
      if (!idCheck.success) throw validationError('Invalid workspace ID format.');
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const items = copilotRepo.isConfigured
        ? await copilotRepo.listApprovals(brand.id)
        : await repo.listApprovalRequestsForWorkspace(brand.id);
      return jsonSuccess(c, { items });
    },
  );

  router.post(
    '/workspaces/:brandId/approvals/:approvalId/review',
    requireAuth(),
    requirePermission('ai:approve_action'),
    async (c) => {
      ensureConfigured(repo, copilotRepo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const approvalIdCheck = uuidSchema.safeParse(c.req.param('approvalId'));
      if (!brandIdCheck.success || !approvalIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const body: unknown = await c.req.json().catch(() => null);
      const parsed = reviewApprovalSchema.safeParse(body);
      if (!parsed.success) {
        throw validationError('Invalid approval decision payload.');
      }

      const outcome = await copilotRepo.reviewApproval({
        brandId: brand.id,
        approvalId: approvalIdCheck.data,
        reviewerUserId: actor.userId,
        decision: parsed.data.decision,
        reviewNote: parsed.data.reviewNote ?? null,
        requestId: c.get('requestId'),
      });
      if (outcome === 'not_found') throw notFound('Approval request not found.');
      if (outcome === 'already_reviewed') {
        throw conflict('This approval request has already been reviewed.');
      }
      return jsonSuccess(c, outcome);
    },
  );

  return router;
}
