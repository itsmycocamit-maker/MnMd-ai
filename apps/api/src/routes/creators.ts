import {
  upsertCreatorProfileSchema,
  upsertSocialAccountSchema,
  uuidSchema,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import { toPublicCreatorProfile, type AppRepository } from '../db/repositories.js';
import {
  conflict,
  jsonSuccess,
  notFound,
  serviceUnavailable,
  validationError,
} from '../lib/errors.js';
import { getActor, requireAuth, requirePermission } from '../middleware/auth.js';

function ensureConfigured(repo: AppRepository): void {
  if (!repo.isConfigured) {
    throw serviceUnavailable('PostgreSQL database is not configured yet.');
  }
}

function isUniqueError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown; cause?: { code?: unknown } }).code;
  const causeCode = (err as { cause?: { code?: unknown } }).cause?.code;
  return code === '23505' || causeCode === '23505';
}

export function createCreatorRoutes(repo: AppRepository): Hono {
  const router = new Hono();

  router.use('*', requireAuth());

  // Public-only discovery list — private fields are always stripped.
  router.get('/', requirePermission('creator:read_public'), async (c) => {
    ensureConfigured(repo);
    const items = await repo.listPublicCreators();
    return jsonSuccess(c, { items });
  });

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
    try {
      const saved = await repo.upsertCreatorForOwner(actor.userId, parsed.data, c.get('requestId'));
      return jsonSuccess(c, saved);
    } catch (err) {
      if (isUniqueError(err)) {
        throw conflict('That creator handle is already taken. Please choose another.');
      }
      throw err;
    }
  });

  router.put('/me/social-accounts', requirePermission('creator:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = upsertSocialAccountSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid social account payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    const saved = await repo.upsertSocialAccountForOwner(
      actor.userId,
      parsed.data,
      c.get('requestId'),
    );
    if (!saved) {
      throw notFound('Please create your creator profile before adding social accounts.');
    }
    return jsonSuccess(c, saved);
  });

  router.delete(
    '/me/social-accounts/:accountId',
    requirePermission('creator:write_own'),
    async (c) => {
      ensureConfigured(repo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const idCheck = uuidSchema.safeParse(c.req.param('accountId'));
      if (!idCheck.success) throw validationError('Invalid account ID format.');
      const removed = await repo.deleteSocialAccountForOwner(
        actor.userId,
        idCheck.data,
        c.get('requestId'),
      );
      if (!removed) throw notFound('Social account not found.');
      return jsonSuccess(c, { removed: true });
    },
  );

  // Cross-user creator reads ALWAYS strip private contact info, phone, baseRate, and earnings.
  router.get('/:creatorId', requirePermission('creator:read_public'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('creatorId'));
    if (!idCheck.success) throw validationError('Invalid creator ID format.');
    const creator = await repo.getCreatorById(idCheck.data);
    if (!creator) throw notFound('Creator profile not found.');
    const forcePublic = c.req.query('view') === 'public';
    if (!forcePublic && (actor.role === 'admin' || creator.ownerUserId === actor.userId)) {
      return jsonSuccess(c, creator);
    }
    return jsonSuccess(c, toPublicCreatorProfile(creator));
  });

  return router;
}
