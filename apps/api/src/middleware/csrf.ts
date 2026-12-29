import type { MiddlewareHandler } from 'hono';
import { AppError } from '../lib/errors.js';
import { constantTimeHashMatches } from '../lib/session.js';
import { getActor } from './auth.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/password-reset/request',
  '/api/v1/auth/password-reset/confirm',
]);

/**
 * Protects cookie-authenticated state-changing requests against CSRF using:
 * 1) Origin allowlist check when an Origin header is supplied.
 * 2) Synchronizer token check (X-CSRF-Token header SHA-256 compared against session.csrfTokenHash).
 *
 * Bearer-token clients (non-cookie transport) are exempt because browsers do not auto-attach Authorization headers.
 */
export function csrfProtection(allowedOrigins: readonly string[]): MiddlewareHandler {
  return async (c, next) => {
    const method = c.req.method.toUpperCase();
    if (SAFE_METHODS.has(method) || CSRF_EXEMPT_PATHS.has(c.req.path)) {
      await next();
      return;
    }

    const origin = c.req.header('origin');
    if (origin && !allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
      throw new AppError('FORBIDDEN', 'Request origin is not allowed.', 403);
    }

    const actor = getActor(c);
    if (!actor || actor.authTransport !== 'cookie') {
      await next();
      return;
    }

    const csrfHeader = c.req.header('x-csrf-token')?.trim();
    if (!csrfHeader || !actor.csrfTokenHash) {
      throw new AppError('FORBIDDEN', 'Missing CSRF token for cookie-authenticated request.', 403);
    }

    if (!constantTimeHashMatches(csrfHeader, actor.csrfTokenHash)) {
      throw new AppError('FORBIDDEN', 'Invalid CSRF token.', 403);
    }

    await next();
  };
}
