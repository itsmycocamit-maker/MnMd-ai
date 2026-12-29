import type { MiddlewareHandler } from 'hono';
import type { Logger } from '../lib/logger.js';

export function requestLoggerMiddleware(logger: Logger): MiddlewareHandler {
  return async (c, next) => {
    const start = performance.now();
    await next();
    const durationMs = Math.round((performance.now() - start) * 100) / 100;
    const requestId = (c.get('requestId') as string | undefined) ?? 'unknown';
    const status = c.res.status;
    const meta = {
      requestId,
      method: c.req.method,
      path: c.req.path,
      status,
      durationMs,
    };
    if (status >= 500) {
      logger.error('http_request', meta);
    } else if (status >= 400) {
      logger.warn('http_request', meta);
    } else {
      logger.info('http_request', meta);
    }
  };
}
