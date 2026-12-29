import {
  API_VERSION,
  DEFAULT_CURRENCY,
  MODULE_CATALOG,
  SUPPORTED_LOCALES,
  type PlatformMeta,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import type { AIRuntime } from '../ai/registry.js';
import { jsonSuccess } from '../lib/errors.js';
import type { SessionResolver } from '../lib/session.js';

export function createMetaRoutes(aiRuntime: AIRuntime, sessionResolver: SessionResolver): Hono {
  const router = new Hono();

  router.get('/', (c) => {
    const meta: PlatformMeta = {
      productName: 'INFLUENCE AI',
      version: '0.1.0',
      apiVersion: API_VERSION,
      defaultCurrency: DEFAULT_CURRENCY,
      supportedLocales: [...SUPPORTED_LOCALES],
      authMode: sessionResolver.mode,
      aiMode: aiRuntime.gateway.mode,
      modules: [...MODULE_CATALOG],
    };
    return jsonSuccess(c, meta);
  });

  return router;
}
