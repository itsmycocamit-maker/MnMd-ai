import {
  changePasswordSchema,
  confirmPasswordResetSchema,
  loginSchema,
  registerSchema,
  requestPasswordResetSchema,
  uuidSchema,
} from '@influence-ai/shared';
import { Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import type { AppConfig } from '../config/env.js';
import type { AppRepository } from '../db/repositories.js';
import type { PasswordResetDeliveryAdapter } from '../lib/email.js';
import {
  AppError,
  conflict,
  jsonSuccess,
  notFound,
  serviceUnavailable,
  unauthorized,
  validationError,
} from '../lib/errors.js';
import type { Logger } from '../lib/logger.js';
import { hashPassword, verifyPassword } from '../lib/password.js';
import { generateOpaqueToken, generateSessionToken, hashSessionToken } from '../lib/session.js';
import { getActor, requireAuth } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rate-limit.js';

function ensureConfigured(repo: AppRepository): void {
  if (!repo.isConfigured) {
    throw serviceUnavailable('PostgreSQL database is not configured yet.');
  }
}

function getSafeUserAgent(raw: string | undefined): string | null {
  if (!raw) return null;
  return (
    raw
      .replace(/[\r\n]/g, ' ')
      .trim()
      .slice(0, 200) || null
  );
}

function isUniqueEmailError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: unknown; cause?: { code?: unknown } }).code;
  const causeCode = (err as { cause?: { code?: unknown } }).cause?.code;
  return code === '23505' || causeCode === '23505';
}

export function createAuthRoutes(
  config: AppConfig,
  repo: AppRepository,
  emailDelivery: PasswordResetDeliveryAdapter,
  logger: Logger,
): Hono {
  const router = new Hono();

  const authRateLimit = createRateLimiter({
    bucket: 'auth',
    maxRequests: config.rateLimitAuthMax,
    windowMs: config.rateLimitAuthWindowSeconds * 1000,
  });

  const resetRateLimit = createRateLimiter({
    bucket: 'password_reset',
    maxRequests: Math.max(5, Math.floor(config.rateLimitAuthMax / 2)),
    windowMs: config.rateLimitAuthWindowSeconds * 1000,
  });

  const setAuthCookies = (
    c: Parameters<typeof setCookie>[0],
    sessionToken: string,
    csrfToken: string,
    maxAgeSeconds: number,
  ): void => {
    setCookie(c, config.sessionCookieName, sessionToken, {
      httpOnly: true,
      sameSite: 'Lax',
      secure: config.cookieSecure,
      path: '/',
      maxAge: maxAgeSeconds,
    });
    setCookie(c, config.csrfCookieName, csrfToken, {
      httpOnly: false,
      sameSite: 'Lax',
      secure: config.cookieSecure,
      path: '/',
      maxAge: maxAgeSeconds,
    });
  };

  const clearAuthCookies = (c: Parameters<typeof deleteCookie>[0]): void => {
    deleteCookie(c, config.sessionCookieName, { path: '/' });
    deleteCookie(c, config.csrfCookieName, { path: '/' });
  };

  // Lazy precomputed dummy hash so missing-user login still pays scrypt cost.
  let dummyHashPromise: Promise<string> | null = null;
  const getDummyHash = (): Promise<string> => {
    dummyHashPromise ??= hashPassword('Dummy!TimingGuardPassword99');
    return dummyHashPromise;
  };

  router.post('/register', authRateLimit, async (c) => {
    ensureConfigured(repo);
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid registration details.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const existing = await repo.findUserByEmail(emailNormalized);
    if (existing) {
      throw conflict('An account with this email address already exists.');
    }

    const passwordHash = await hashPassword(parsed.data.password);
    const sessionTokenPair = generateSessionToken();
    const csrfTokenPair = generateOpaqueToken();
    const ttlSeconds = config.sessionTtlHours * 3600;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const requestId = c.get('requestId');

    let created: {
      readonly user: Awaited<ReturnType<AppRepository['createUserWithSession']>>['user'];
      readonly sessionId: string;
    };
    try {
      created = await repo.createUserWithSession({
        email: emailNormalized,
        passwordHash,
        displayName: parsed.data.displayName,
        role: parsed.data.role,
        locale: parsed.data.locale,
        sessionTokenHash: sessionTokenPair.tokenHash,
        csrfTokenHash: csrfTokenPair.tokenHash,
        expiresAt,
        userAgent: getSafeUserAgent(c.req.header('user-agent')),
        requestId,
      });
    } catch (err) {
      if (isUniqueEmailError(err)) {
        throw conflict('An account with this email address already exists.');
      }
      throw err;
    }

    const useBearer = c.req.header('x-auth-transport')?.trim().toLowerCase() === 'bearer';
    if (!useBearer) {
      setAuthCookies(c, sessionTokenPair.token, csrfTokenPair.token, ttlSeconds);
    }

    return jsonSuccess(
      c,
      {
        user: created.user,
        csrfToken: useBearer ? null : csrfTokenPair.token,
        authTransport: useBearer ? 'bearer' : 'cookie',
        ...(useBearer ? { sessionToken: sessionTokenPair.token } : {}),
        sessionExpiresAt: expiresAt.toISOString(),
        brandIds: [],
      },
      201,
    );
  });

  router.post('/login', authRateLimit, async (c) => {
    ensureConfigured(repo);
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError('Please provide a valid email and password.');
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const record = await repo.findUserByEmail(emailNormalized);
    const requestId = c.get('requestId');

    if (!record) {
      await verifyPassword(parsed.data.password, await getDummyHash());
      await repo.writeAuditLog({
        actorUserId: null,
        action: 'auth.login_failed',
        resourceType: 'user',
        requestId,
        metadata: { reason: 'unknown_account' },
      });
      throw unauthorized('Invalid email or password.');
    }

    const passwordOk = await verifyPassword(parsed.data.password, record.passwordHash);
    if (!passwordOk || !record.isActive) {
      await repo.writeAuditLog({
        actorUserId: record.user.id,
        action: 'auth.login_failed',
        resourceType: 'user',
        resourceId: record.user.id,
        requestId,
        metadata: { reason: record.isActive ? 'bad_password' : 'inactive_account' },
      });
      throw unauthorized('Invalid email or password.');
    }

    const sessionTokenPair = generateSessionToken();
    const csrfTokenPair = generateOpaqueToken();
    const ttlSeconds = config.sessionTtlHours * 3600;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    await repo.createSession({
      userId: record.user.id,
      sessionTokenHash: sessionTokenPair.tokenHash,
      csrfTokenHash: csrfTokenPair.tokenHash,
      expiresAt,
      userAgent: getSafeUserAgent(c.req.header('user-agent')),
    });

    await repo.writeAuditLog({
      actorUserId: record.user.id,
      action: 'auth.login_succeeded',
      resourceType: 'user',
      resourceId: record.user.id,
      requestId,
    });

    const brandIds = await repo.listBrandIdsForUser(record.user.id);
    const useBearer = c.req.header('x-auth-transport')?.trim().toLowerCase() === 'bearer';
    if (!useBearer) {
      setAuthCookies(c, sessionTokenPair.token, csrfTokenPair.token, ttlSeconds);
    }

    return jsonSuccess(c, {
      user: record.user,
      csrfToken: useBearer ? null : csrfTokenPair.token,
      authTransport: useBearer ? 'bearer' : 'cookie',
      ...(useBearer ? { sessionToken: sessionTokenPair.token } : {}),
      sessionExpiresAt: expiresAt.toISOString(),
      brandIds,
    });
  });

  router.post('/logout', requireAuth(), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw unauthorized();
    await repo.revokeSession(actor.userId, actor.sessionId);
    await repo.writeAuditLog({
      actorUserId: actor.userId,
      action: 'auth.logout',
      resourceType: 'session',
      resourceId: actor.sessionId,
      requestId: c.get('requestId'),
    });
    if (actor.authTransport === 'cookie') {
      clearAuthCookies(c);
    }
    return jsonSuccess(c, { loggedOut: true });
  });

  router.get('/me', requireAuth(), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw unauthorized();
    const record = await repo.findUserById(actor.userId);
    if (!record || !record.isActive) {
      throw unauthorized();
    }
    const brandIds = await repo.listBrandIdsForUser(actor.userId);
    const csrfCookie = getCookie(c, config.csrfCookieName) ?? null;

    return jsonSuccess(c, {
      user: record.user,
      brandIds,
      csrfToken: csrfCookie,
      sessionId: actor.sessionId,
    });
  });

  router.get('/sessions', requireAuth(), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw unauthorized();
    const items = await repo.listActiveSessionsForUser(actor.userId, actor.sessionId);
    return jsonSuccess(c, { items });
  });

  router.delete('/sessions/:sessionId', requireAuth(), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw unauthorized();
    const idCheck = uuidSchema.safeParse(c.req.param('sessionId'));
    if (!idCheck.success) {
      throw validationError('Invalid session ID format.');
    }
    const revoked = await repo.revokeSession(actor.userId, idCheck.data);
    if (!revoked) {
      throw notFound('Active session not found.');
    }
    await repo.writeAuditLog({
      actorUserId: actor.userId,
      action: 'auth.session_revoked',
      resourceType: 'session',
      resourceId: idCheck.data,
      requestId: c.get('requestId'),
    });
    if (idCheck.data === actor.sessionId) {
      clearAuthCookies(c);
    }
    return jsonSuccess(c, { revoked: true, wasCurrent: idCheck.data === actor.sessionId });
  });

  router.post('/change-password', requireAuth(), async (c) => {
    ensureConfigured(repo);
    const actor = getActor(c);
    if (!actor) throw unauthorized();
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid password update request.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const record = await repo.findUserById(actor.userId);
    if (!record) throw unauthorized();

    const currentValid = await verifyPassword(parsed.data.currentPassword, record.passwordHash);
    if (!currentValid) {
      throw new AppError('UNAUTHORIZED', 'Current password is incorrect.', 401);
    }

    const newHash = await hashPassword(parsed.data.newPassword);
    await repo.updatePasswordAndRevokeOthers({
      userId: actor.userId,
      newPasswordHash: newHash,
      currentSessionId: actor.sessionId,
      requestId: c.get('requestId'),
    });

    return jsonSuccess(c, { changed: true });
  });

  router.post('/password-reset/request', resetRateLimit, async (c) => {
    ensureConfigured(repo);
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = requestPasswordResetSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError('Please provide a valid email address.');
    }

    const emailNormalized = parsed.data.email.trim().toLowerCase();
    const record = await repo.findUserByEmail(emailNormalized);
    const requestId = c.get('requestId');

    let devResetToken: string | undefined;
    if (record && record.isActive) {
      const tokenPair = generateOpaqueToken();
      const expiresAt = new Date(Date.now() + config.passwordResetTtlMinutes * 60 * 1000);
      await repo.createPasswordResetToken({
        userId: record.user.id,
        tokenHash: tokenPair.tokenHash,
        expiresAt,
      });

      await repo.writeAuditLog({
        actorUserId: record.user.id,
        action: 'auth.password_reset_requested',
        resourceType: 'user',
        resourceId: record.user.id,
        requestId,
        metadata: { deliveryMode: emailDelivery.mode },
      });

      if (emailDelivery.configured) {
        await emailDelivery.sendPasswordReset({
          email: record.user.email,
          resetToken: tokenPair.token,
          expiresAt,
        });
      } else if (config.allowDevResetPreview) {
        // Explicit non-production fallback — NEVER logged and NEVER returned in production.
        devResetToken = tokenPair.token;
        logger.info('password_reset_dev_preview_issued', {
          requestId,
          deliveryMode: emailDelivery.mode,
        });
      }
    }

    return jsonSuccess(c, {
      message: 'If an account exists for that email, reset instructions have been prepared.',
      deliveryMode: emailDelivery.mode,
      ...(devResetToken ? { devResetToken } : {}),
    });
  });

  router.post('/password-reset/confirm', resetRateLimit, async (c) => {
    ensureConfigured(repo);
    const body: unknown = await c.req.json().catch(() => null);
    const parsed = confirmPasswordResetSchema.safeParse(body);
    if (!parsed.success) {
      throw validationError(
        'Invalid password reset payload.',
        parsed.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })),
      );
    }

    const tokenHash = hashSessionToken(parsed.data.token);
    const newPasswordHash = await hashPassword(parsed.data.newPassword);

    const updated = await repo.consumePasswordResetTokenAndUpdatePassword({
      tokenHash,
      newPasswordHash,
      requestId: c.get('requestId'),
    });

    if (!updated) {
      throw new AppError('VALIDATION_ERROR', 'Reset token is invalid or has expired.', 400);
    }

    clearAuthCookies(c);
    return jsonSuccess(c, {
      reset: true,
      message: 'Password updated and all previous sessions revoked. Please sign in again.',
    });
  });

  return router;
}
