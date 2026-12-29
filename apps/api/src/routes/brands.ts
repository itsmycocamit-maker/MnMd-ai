import {
  addBrandMemberSchema,
  campaignStatusSchema,
  createBrandSchema,
  createCampaignSchema,
  updateBrandSchema,
  updateCampaignSchema,
  uuidSchema,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import type { AppRepository } from '../db/repositories.js';
import {
  conflict,
  jsonSuccess,
  notFound,
  serviceUnavailable,
  validationError,
} from '../lib/errors.js';
import {
  assertBrandAccess,
  assertBrandOwner,
  getActor,
  requireAuth,
  requirePermission,
} from '../middleware/auth.js';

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
    const created = await repo.createBrand(actor.userId, parsed.data, c.get('requestId'));
    return jsonSuccess(c, created, 201);
  });

  router.get('/:brandId', requirePermission('brand:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandAccess(actor, brand.id, brand.ownerUserId);
    return jsonSuccess(c, brand);
  });

  router.patch('/:brandId', requirePermission('brand:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandOwner(actor, brand.ownerUserId);

    const body: unknown = await c.req.json().catch(() => null);
    const parsed = updateBrandSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid brand update payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    const updated = await repo.updateBrand(brand.id, actor.userId, parsed.data, c.get('requestId'));
    if (!updated) throw notFound('Brand not found.');
    return jsonSuccess(c, updated);
  });

  // Brand team membership
  router.get('/:brandId/members', requirePermission('brand:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandAccess(actor, brand.id, brand.ownerUserId);
    const items = await repo.listBrandMembers(brand.id);
    return jsonSuccess(c, { items });
  });

  router.post('/:brandId/members', requirePermission('brand:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandOwner(actor, brand.ownerUserId);

    const body: unknown = await c.req.json().catch(() => null);
    const parsed = addBrandMemberSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError('Please provide a valid teammate email address.');
    }
    const result = await repo.addBrandMemberByEmail(
      brand.id,
      actor.userId,
      parsed.data,
      c.get('requestId'),
    );
    if (result.status === 'user_not_found') {
      throw notFound('No registered INFLUENCE AI account exists for that email yet.');
    }
    if (result.status === 'already_member') {
      throw conflict('That user is already a member of this brand workspace.');
    }
    return jsonSuccess(c, result.member, 201);
  });

  router.delete('/:brandId/members/:userId', requirePermission('brand:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
    const userIdCheck = uuidSchema.safeParse(c.req.param('userId'));
    if (!brandIdCheck.success || !userIdCheck.success) {
      throw validationError('Invalid ID format.');
    }
    const brand = await repo.getBrandById(brandIdCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandOwner(actor, brand.ownerUserId);

    const outcome = await repo.removeBrandMember(
      brand.id,
      actor.userId,
      userIdCheck.data,
      c.get('requestId'),
    );
    if (outcome === 'cannot_remove_owner') {
      throw conflict('Cannot remove the brand owner.');
    }
    if (outcome === 'not_found') {
      throw notFound('Brand member not found.');
    }
    return jsonSuccess(c, { removed: true });
  });

  // Brand Campaigns CRUD
  router.get('/:brandId/campaigns', requirePermission('campaign:read_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandAccess(actor, brand.id, brand.ownerUserId);

    const statusRaw = c.req.query('status');
    const statusParsed = statusRaw ? campaignStatusSchema.safeParse(statusRaw) : null;
    if (statusParsed && !statusParsed.success) {
      throw validationError('Invalid campaign status filter.');
    }
    const includeArchived = c.req.query('includeArchived') === 'true';

    const items = await repo.listCampaignsByBrand(brand.id, {
      ...(statusParsed?.success ? { status: statusParsed.data } : {}),
      includeArchived,
    });
    return jsonSuccess(c, { items });
  });

  router.post('/:brandId/campaigns', requirePermission('campaign:write_own'), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw notFound();
    const idCheck = uuidSchema.safeParse(c.req.param('brandId'));
    if (!idCheck.success) throw validationError('Invalid brand ID format.');
    const brand = await repo.getBrandById(idCheck.data);
    if (!brand) throw notFound('Brand not found.');
    assertBrandAccess(actor, brand.id, brand.ownerUserId);

    const body: unknown = await c.req.json().catch(() => null);
    const parsed = createCampaignSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid campaign payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }
    const campaign = await repo.createCampaign(
      brand.id,
      actor.userId,
      parsed.data,
      c.get('requestId'),
    );
    return jsonSuccess(c, campaign, 201);
  });

  router.get(
    '/:brandId/campaigns/:campaignId',
    requirePermission('campaign:read_own'),
    async (c) => {
      ensureConfigured(repo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const campaignIdCheck = uuidSchema.safeParse(c.req.param('campaignId'));
      if (!brandIdCheck.success || !campaignIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Brand not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const campaign = await repo.getCampaignById(campaignIdCheck.data);
      if (!campaign || campaign.brandId !== brand.id) {
        throw notFound('Campaign not found.');
      }
      return jsonSuccess(c, campaign);
    },
  );

  router.patch(
    '/:brandId/campaigns/:campaignId',
    requirePermission('campaign:write_own'),
    async (c) => {
      ensureConfigured(repo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const campaignIdCheck = uuidSchema.safeParse(c.req.param('campaignId'));
      if (!brandIdCheck.success || !campaignIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Brand not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const existing = await repo.getCampaignById(campaignIdCheck.data);
      if (!existing || existing.brandId !== brand.id) {
        throw notFound('Campaign not found.');
      }

      const body: unknown = await c.req.json().catch(() => null);
      const parsed = updateCampaignSchema.safeParse(body);
      if (!parsed.success) {
        throw validationError(
          'Invalid campaign update payload.',
          parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
        );
      }

      const effectiveStart =
        parsed.data.startDate !== undefined ? parsed.data.startDate : existing.startDate;
      const effectiveEnd =
        parsed.data.endDate !== undefined ? parsed.data.endDate : existing.endDate;
      if (effectiveStart && effectiveEnd && effectiveEnd < effectiveStart) {
        throw validationError('End date must be on or after start date.', [
          { field: 'endDate', message: 'End date must be on or after start date.' },
        ]);
      }

      const updated = await repo.updateCampaign(
        existing.id,
        actor.userId,
        parsed.data,
        c.get('requestId'),
      );
      if (!updated) throw notFound('Campaign not found.');
      return jsonSuccess(c, updated);
    },
  );

  router.post(
    '/:brandId/campaigns/:campaignId/archive',
    requirePermission('campaign:write_own'),
    async (c) => {
      ensureConfigured(repo);
      const actor = getActor(c);
      if (!actor) throw notFound();
      const brandIdCheck = uuidSchema.safeParse(c.req.param('brandId'));
      const campaignIdCheck = uuidSchema.safeParse(c.req.param('campaignId'));
      if (!brandIdCheck.success || !campaignIdCheck.success) {
        throw validationError('Invalid ID format.');
      }
      const brand = await repo.getBrandById(brandIdCheck.data);
      if (!brand) throw notFound('Brand not found.');
      assertBrandAccess(actor, brand.id, brand.ownerUserId);

      const existing = await repo.getCampaignById(campaignIdCheck.data);
      if (!existing || existing.brandId !== brand.id) {
        throw notFound('Campaign not found.');
      }

      const archived = await repo.updateCampaign(
        existing.id,
        actor.userId,
        { status: 'archived' },
        c.get('requestId'),
      );
      return jsonSuccess(c, archived);
    },
  );

  return router;
}
