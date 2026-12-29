import type { HealthResponse } from '@influence-ai/shared';
import { Hono } from 'hono';
import type { AIRuntime } from '../ai/registry.js';
import type { AppConfig } from '../config/env.js';
import type { DatabaseHandle } from '../db/client.js';
import { jsonSuccess } from '../lib/errors.js';

export function createHealthRoutes(
  config: AppConfig,
  database: DatabaseHandle,
  aiRuntime: AIRuntime,
  startedAtMs: number,
): Hono {
  const router = new Hono();

  router.get('/', async (c) => {
    const dbCheck = await database.ping();
    const overallStatus: HealthResponse['status'] =
      dbCheck.status === 'down'
        ? 'unhealthy'
        : dbCheck.status === 'not_configured'
          ? 'degraded'
          : 'ok';

    const payload: HealthResponse = {
      service: '@influence-ai/api',
      version: '0.1.0',
      environment: config.nodeEnv,
      status: overallStatus,
      uptimeSeconds: Math.round((Date.now() - startedAtMs) / 1000),
      checkedAt: new Date().toISOString(),
      checks: {
        api: {
          status: 'up',
          message: 'API server is accepting requests.',
        },
        database: {
          ...dbCheck,
          configured: database.configured,
        },
        aiGateway: {
          status:
            aiRuntime.status.activeMode === 'live'
              ? 'up'
              : aiRuntime.status.activeMode === 'mock'
                ? 'mock'
                : 'not_configured',
          mode: aiRuntime.status.activeMode,
          externalCallsEnabled: aiRuntime.status.externalCallsEnabled,
          message:
            aiRuntime.status.activeMode === 'live'
              ? `Live AI provider active (${aiRuntime.status.providerId}).`
              : (aiRuntime.status.missingCredentialReason ?? 'AI gateway disabled.'),
        },
      },
    };

    const httpStatus = overallStatus === 'unhealthy' ? 503 : 200;
    return jsonSuccess(c, payload, httpStatus);
  });

  router.get('/ready', async (c) => {
    const dbCheck = await database.ping();
    const ready = dbCheck.status === 'up';
    return jsonSuccess(
      c,
      {
        ready,
        database: dbCheck,
      },
      ready ? 200 : 503,
    );
  });

  return router;
}
