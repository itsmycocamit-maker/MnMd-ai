import { createBrandSchema, createCampaignSchema, uuidSchema } from '@influence-ai/shared';
import { Hono } from 'hono';
import type { AppRepository } from '../db/repositories.js';
import { jsonSuccess, notFound, serviceUnavailable, validationError } from '../lib/errors.js';
import { assertBrandAccess, getActor, requireAuth, requirePermission } from '../middleware/auth.js';

function ensureConfigured(repo: AppRepository): void {
  if (!repo.isConfigured) {
    throw serviceUnavailable('PostgreSQL database is not configured yet.');
  }
}

export function createBrandRoutes(repo: AppRepository): Hono {
  const router = new Hono();

  router.use('*', requireAuth());

  router.get('/', requirePermission('brand:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const list = await repo.listBrandsForActor(
      actor.userId,
      actor.brandIds,
      actor.role === 'admin',
    );
    return jsonSuccess(c, { items: list });
  });

  router.post('/', requirePermission('brand:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = createBrandSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid brand payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    // Always derive ownerUserId from authenticated session, never from request body.
    const created = await repo.createBrand(actor.userId, parsed.data);
    return jsonSuccess(c, created, 201);
  });

  router.get('/:brandId', requirePermission('brand:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) {
      throw validationError('Invalid brand ID format.');
    }
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) {
      throw notFound('Brand not found.');
    }
    assertBrandAccess(actor, brand.id, brand.ownerUserId);
    return jsonSuccess(c, brand);
  });

  router.get('/:brandId/campaigns', requirePermission('campaign:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) {
      throw validationError('Invalid brand ID format.');
    }
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) {
      throw notFound('Brand not found.');
    }
    assertBrandAccess(actor, brand.id, brand.ownerUserId);
    const items = await repo.listCampaignsByBrand(brand.id);
    return jsonSuccess(c, { items });
  });

  router.post('/:brandId/campaigns', requirePermission('campaign:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) {
      throw validationError('Invalid brand ID format.');
    }
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) {
      throw notFound('Brand not found.');
    }
    assertBrandAccess(actor, brand.id, brand.ownerUserId);
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid campaign payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    const campaign = await repo.createCampaign(brand.id, actor.userId, parsed.data);
    return jsonSuccess(c, campaign, 201);
  });

  return router;
}
