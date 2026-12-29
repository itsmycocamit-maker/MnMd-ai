import { upsertCreatorProfileSchema, uuidSchema } from '@influence-ai/shared';
import { Hono } from 'hono';
import { toPublicCreatorProfile, type AppRepository } from '../db/repositories.js';
import { jsonSuccess, notFound, serviceUnavailable, validationError } from '../lib/errors.js';
import { getActor, requireAuth, requirePermission } from '../middleware/auth.js';

function ensureConfigured(repo: AppRepository): void {
  if (!repo.isConfigured) {
    throw serviceUnavailable('PostgreSQL database is not configured yet.');
  }
}

export function createCreatorRoutes(repo: AppRepository): Hono {
  const router = new Hono();

  router.use('*', requireAuth());

  router.get('/me', requirePermission('creator:read_own_private'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const profile = await repo.getCreatorByOwner(actor.userId);
    if (!profile) {
      throw notFound('Creator profile has not been created yet.');
    }
    return jsonSuccess(c, profile);
  });

  router.put('/me', requirePermission('creator:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = upsertCreatorProfileSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid creator profile payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    const saved = await repo.upsertCreatorForOwner(actor.userId, parsed.data);
    return jsonSuccess(c, saved);
  });

  // Cross-user creator reads ALWAYS strip private contact info and earnings totals.
  router.get('/:creatorId', requirePermission('creator:read_public'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('creatorId'));
    if (!idCheck.success) {
      throw validationError('Invalid creator ID format.');
    }
    const creator = await repo.getCreatorById(idCheck.data);
    if (!creator) {
      throw notFound('Creator profile not found.');
    }
    if (actor.role === 'admin' || creator.ownerUserId === actor.userId) {
      return jsonSuccess(c, creator);
    }
    return jsonSuccess(c, toPublicCreatorProfile(creator));
  });

  return router;
}
