import { Hono } from 'hono';
import type { DatabaseHandle } from '../db/client.js';
import { jsonSuccess } from '../lib/errors.js';
import { requirePermission } from '../middleware/auth.js';

export function createAdminRoutes(database: DatabaseHandle): Hono {
  const router = new Hono();

  router.use('*', requirePermission('admin:read_overview'));

  router.get('/overview', async (c) => {
    const dbCheck = await database.ping();
    return jsonSuccess(c, {
      status: 'foundation_only',
      database: dbCheck,
      message:
        'Admin Platform RBAC guard is active. Operational user, moderation, and subscription dashboards are planned for later phases.',
    });
  });

  return router;
}
