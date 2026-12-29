import {
  CONSEQUENTIAL_ACTION_TYPES,
  createApprovalRequestSchema,
  uuidSchema,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import type { AIRuntime } from '../ai/registry.js';
import type { AppRepository } from '../db/repositories.js';
import { jsonSuccess, notFound, serviceUnavailable, validationError } from '../lib/errors.js';
import { assertBrandAccess, getActor, requireAuth, requirePermission } from '../middleware/auth.js';

export function createAIRoutes(aiRuntime: AIRuntime, repo: AppRepository): Hono {
  const router = new Hono();

  // Public non-sensitive architecture metadata so the web shell can show live agent catalog & mock mode.
  router.get('/agents', (c) => {
    return jsonSuccess(c, {
      gatewayMode: aiRuntime.gateway.mode,
      providerId: aiRuntime.gateway.providerId,
      externalCallsEnabled: aiRuntime.gateway.externalCallsEnabled,
      provenance: 'demo' as const,
      humanApprovalRequiredActions: CONSEQUENTIAL_ACTION_TYPES,
      agents: aiRuntime.agents,
      registeredTools: aiRuntime.toolRegistry.list(),
    });
  });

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
      if (!idCheck.success) {
        throw validationError('Invalid workspace ID format.');
      }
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
      if (!idCheck.success) {
        throw validationError('Invalid workspace ID format.');
      }
      const brand = await repo.getBrandById(idCheck.data);
      if (!brand) throw notFound('Workspace not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const items = await repo.listApprovalRequestsForWorkspace(brand.id);
      return jsonSuccess(c, { items });
    },
  );

  return router;
}
