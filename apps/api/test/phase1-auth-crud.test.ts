import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createDatabaseHandle, type DatabaseHandle } from '../src/db/client.js';
import { auditLogs, sessions, users } from '../src/db/schema.js';
import { createLogger } from '../src/lib/logger.js';

const testDbUrl = process.env.TEST_DATABASE_URL;
const runIntegration = Boolean(testDbUrl);

function extractCookies(res: Response): {
  readonly cookieHeader: string;
  readonly sessionCookie: string | undefined;
  readonly csrfCookie: string | undefined;
  readonly rawSetCookie: string[];
} {
  const rawSetCookie = res.headers.getSetCookie();
  const pairs: string[] = [];
  let sessionCookie: string | undefined;
  let csrfCookie: string | undefined;

  for (const line of rawSetCookie) {
    const [pair] = line.split(';');
    if (!pair) continue;
    pairs.push(pair.trim());
    if (pair.startsWith('influence_session=')) {
      sessionCookie = pair.slice('influence_session='.length);
    }
    if (pair.startsWith('influence_csrf=')) {
      csrfCookie = pair.slice('influence_csrf='.length);
    }
  }
  return { cookieHeader: pairs.join('; '), sessionCookie, csrfCookie, rawSetCookie };
}

describe.skipIf(!runIntegration)('Phase 1 live PostgreSQL integration tests', () => {
  let dbHandle: DatabaseHandle;
  const silentLogger = createLogger('error', () => {
    // Suppress logs during test
  });

  const makeApp = (rateLimitAuthMax = 50) => {
    const config = loadConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      RATE_LIMIT_AUTH_MAX: String(rateLimitAuthMax),
      RATE_LIMIT_AUTH_WINDOW_SECONDS: '60',
      CORS_ORIGINS: 'http://localhost:5173',
    });
    return createApp({ config, logger: silentLogger, database: dbHandle }).app;
  };

  beforeAll(async () => {
    dbHandle = createDatabaseHandle(testDbUrl);
    const ping = await dbHandle.ping();
    expect(ping.status).toBe('up');
  });

  afterAll(async () => {
    await dbHandle.close();
  });

  it('covers auth lifecycle, HttpOnly cookies, CSRF enforcement, expiration, reset, and rate limiting', async () => {
    const app = makeApp(50);
    const email = `auth-test-${Date.now()}@example.in`;
    const password = 'StrongPassword123';

    // 1. Register Brand Owner
    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        displayName: 'Auth Tester',
        role: 'brand_owner',
      }),
    });
    expect(regRes.status).toBe(201);
    const cookies = extractCookies(regRes);
    expect(cookies.sessionCookie).toBeTruthy();
    expect(cookies.csrfCookie).toBeTruthy();
    expect(
      cookies.rawSetCookie.some((c) => c.includes('influence_session=') && c.includes('HttpOnly')),
    ).toBe(true);
    const regData = (await regRes.json()) as { data: { user: { id: string }; csrfToken: string } };
    expect(regData.data.csrfToken).toBe(cookies.csrfCookie);

    // 2. Duplicate registration rejected
    const dupRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, displayName: 'Dup', role: 'brand_owner' }),
    });
    expect(dupRes.status).toBe(409);

    // 3. CSRF enforced on cookie-authenticated mutation
    const noCsrfRes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: { Cookie: cookies.cookieHeader, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Should Fail CSRF', category: 'Tech' }),
    });
    expect(noCsrfRes.status).toBe(403);

    // 4. Invalid password rejected
    const badLoginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'WrongPassword123' }),
    });
    expect(badLoginRes.status).toBe(401);

    // 5. Valid logout revokes session
    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Cookie: cookies.cookieHeader, 'X-CSRF-Token': regData.data.csrfToken },
    });
    expect(logoutRes.status).toBe(200);
    const afterLogoutMe = await app.request('/api/v1/auth/me', {
      headers: { Cookie: cookies.cookieHeader },
    });
    expect(afterLogoutMe.status).toBe(401);

    // 6. Login + session expiration check in DB
    const loginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    expect(loginRes.status).toBe(200);
    const loginCookies = extractCookies(loginRes);
    const db = dbHandle.db;
    expect(db).toBeTruthy();
    if (db) {
      await db
        .update(sessions)
        .set({ expiresAt: new Date(Date.now() - 60_000) })
        .where(eq(sessions.userId, regData.data.user.id));
    }
    const expiredMe = await app.request('/api/v1/auth/me', {
      headers: { Cookie: loginCookies.cookieHeader },
    });
    expect(expiredMe.status).toBe(401);

    // 7. Password reset workflow (dev preview only outside prod)
    const resetReq = await app.request('/api/v1/auth/password-reset/request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    expect(resetReq.status).toBe(200);
    const resetReqBody = (await resetReq.json()) as {
      data: { deliveryMode: string; devResetToken?: string };
    };
    expect(resetReqBody.data.deliveryMode).toBe('dev_unconfigured');
    expect(resetReqBody.data.devResetToken).toBeTruthy();

    const resetConfirm = await app.request('/api/v1/auth/password-reset/confirm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        token: resetReqBody.data.devResetToken,
        newPassword: 'UpdatedPassword456',
      }),
    });
    expect(resetConfirm.status).toBe(200);

    const newLoginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'UpdatedPassword456' }),
    });
    expect(newLoginRes.status).toBe(200);

    // Verify audit logs persisted in PostgreSQL
    if (db) {
      const logs = await db
        .select({ action: auditLogs.action })
        .from(auditLogs)
        .where(eq(auditLogs.actorUserId, regData.data.user.id));
      const actions = logs.map((l) => l.action);
      expect(actions).toContain('auth.register');
      expect(actions).toContain('auth.login_succeeded');
      expect(actions).toContain('auth.logout');
      expect(actions).toContain('auth.password_reset_requested');
      expect(actions).toContain('auth.password_reset_confirmed');
      await db.delete(users).where(eq(users.id, regData.data.user.id));
    }

    // 8. Rate limiting check
    const limitedApp = makeApp(3);
    const ip = '203.0.113.10';
    for (let i = 0; i < 3; i += 1) {
      await limitedApp.request('/api/v1/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
        body: JSON.stringify({ email: 'nobody@example.in', password: 'BadPassword123' }),
      });
    }
    const rateLimited = await limitedApp.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({ email: 'nobody@example.in', password: 'BadPassword123' }),
    });
    expect(rateLimited.status).toBe(429);
    expect(rateLimited.headers.get('Retry-After')).toBeTruthy();
  }, 30_000);

  it('covers brand CRUD, team members, campaign CRUD/validation, creator privacy, and cross-tenant isolation in Postgres', async () => {
    const app = makeApp(50);
    const ts = Date.now();
    const pass = 'StrongPassword123';

    const registerAccount = async (prefix: string, role: 'brand_owner' | 'creator') => {
      const res = await app.request('/api/v1/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: `${prefix}-${ts}@example.in`,
          password: pass,
          displayName: `${prefix} User`,
          role,
        }),
      });
      expect(res.status).toBe(201);
      const { cookieHeader, csrfCookie } = extractCookies(res);
      const body = (await res.json()) as { data: { user: { id: string } } };
      return { userId: body.data.user.id, cookie: cookieHeader, csrf: csrfCookie ?? '' };
    };

    const brandAUser = await registerAccount('brand-a', 'brand_owner');
    const brandBUser = await registerAccount('brand-b', 'brand_owner');
    const creatorUser = await registerAccount('creator-a', 'creator');

    // Create & update Brand A
    const brandARes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: 'Test Brand A',
        category: 'Skincare',
        location: 'Mumbai',
        contactEmail: 'brand-a@example.in',
      }),
    });
    expect(brandARes.status).toBe(201);
    const brandA = ((await brandARes.json()) as { data: { id: string } }).data;

    const patchBrandRes = await app.request(`/api/v1/brands/${brandA.id}`, {
      method: 'PATCH',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ location: 'Pune, Maharashtra' }),
    });
    expect(patchBrandRes.status).toBe(200);
    expect(((await patchBrandRes.json()) as { data: { location: string } }).data.location).toBe(
      'Pune, Maharashtra',
    );

    // Cross-brand update rejected
    const crossPatch = await app.request(`/api/v1/brands/${brandA.id}`, {
      method: 'PATCH',
      headers: {
        Cookie: brandBUser.cookie,
        'X-CSRF-Token': brandBUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Hijacked' }),
    });
    expect(crossPatch.status).toBe(403);

    // Campaign CRUD + budget/date validation
    const badDateRes = await app.request(`/api/v1/brands/${brandA.id}/campaigns`, {
      method: 'POST',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Bad Date Campaign',
        objective: 'Check date validation rejects reversed range',
        budgetPaise: 500_000,
        targetPlatforms: ['instagram'],
        startDate: '2026-12-20',
        endDate: '2026-12-01',
      }),
    });
    expect(badDateRes.status).toBe(400);

    const campRes = await app.request(`/api/v1/brands/${brandA.id}/campaigns`, {
      method: 'POST',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Summer Drop 2027',
        objective: 'Drive awareness across India Tier-1 cities',
        budgetPaise: 15_000_000,
        targetPlatforms: ['instagram', 'youtube'],
        creatorNiches: ['skincare'],
        startDate: '2027-03-01',
        endDate: '2027-03-31',
        requiresHumanApproval: false,
      }),
    });
    expect(campRes.status).toBe(201);
    const camp = ((await campRes.json()) as { data: { id: string; budgetPaise: number } }).data;
    expect(camp.budgetPaise).toBe(15_000_000);

    // Merged end date validation on PATCH
    const badPatchDate = await app.request(`/api/v1/brands/${brandA.id}/campaigns/${camp.id}`, {
      method: 'PATCH',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ endDate: '2027-02-01' }),
    });
    expect(badPatchDate.status).toBe(400);

    // Edit campaign
    const editCamp = await app.request(`/api/v1/brands/${brandA.id}/campaigns/${camp.id}`, {
      method: 'PATCH',
      headers: {
        Cookie: brandAUser.cookie,
        'X-CSRF-Token': brandAUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Summer Drop Updated', budgetPaise: 20_000_000 }),
    });
    expect(editCamp.status).toBe(200);

    // Cross-brand campaign read rejected
    const crossCamp = await app.request(`/api/v1/brands/${brandA.id}/campaigns/${camp.id}`, {
      headers: { Cookie: brandBUser.cookie },
    });
    expect(crossCamp.status).toBe(403);

    // Archive campaign hides from default list and shows with includeArchived=true
    const archRes = await app.request(`/api/v1/brands/${brandA.id}/campaigns/${camp.id}/archive`, {
      method: 'POST',
      headers: { Cookie: brandAUser.cookie, 'X-CSRF-Token': brandAUser.csrf },
    });
    expect(archRes.status).toBe(200);

    const activeList = await app.request(`/api/v1/brands/${brandA.id}/campaigns`, {
      headers: { Cookie: brandAUser.cookie },
    });
    expect(((await activeList.json()) as { data: { items: unknown[] } }).data.items).toHaveLength(
      0,
    );

    const allList = await app.request(
      `/api/v1/brands/${brandA.id}/campaigns?includeArchived=true`,
      {
        headers: { Cookie: brandAUser.cookie },
      },
    );
    expect(((await allList.json()) as { data: { items: unknown[] } }).data.items).toHaveLength(1);

    // Creator onboarding, self-reported social account, and public sanitization
    const creatorSave = await app.request('/api/v1/creators/me', {
      method: 'PUT',
      headers: {
        Cookie: creatorUser.cookie,
        'X-CSRF-Token': creatorUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        handle: `creator_${ts}`,
        displayName: 'Ananya Test',
        niches: ['fashion', 'beauty'],
        contentCategories: ['reels'],
        primaryLanguage: 'Hinglish',
        city: 'Delhi',
        audienceSizeSelfReported: 12000,
        contactEmail: 'private-creator@example.in',
        contactPhone: '+91 98765 00000',
        baseRatePaise: 500_000,
      }),
    });
    expect(creatorSave.status).toBe(200);
    const creator = ((await creatorSave.json()) as { data: { id: string } }).data;

    const socialSave = await app.request('/api/v1/creators/me/social-accounts', {
      method: 'PUT',
      headers: {
        Cookie: creatorUser.cookie,
        'X-CSRF-Token': creatorUser.csrf,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        platform: 'instagram',
        username: '@ananya.test',
        followerCountSelfReported: 12000,
      }),
    });
    expect(socialSave.status).toBe(200);
    const socialData = (
      (await socialSave.json()) as {
        data: { followerProvenance: string; isAuthorizedOAuth: boolean };
      }
    ).data;
    expect(socialData.followerProvenance).toBe('self_reported');
    expect(socialData.isAuthorizedOAuth).toBe(false);

    // Brand viewing creator sees public-only projection
    const publicRead = await app.request(`/api/v1/creators/${creator.id}`, {
      headers: { Cookie: brandAUser.cookie },
    });
    expect(publicRead.status).toBe(200);
    const pubData = ((await publicRead.json()) as { data: Record<string, unknown> }).data;
    expect(pubData.contactEmail).toBeUndefined();
    expect(pubData.contactPhone).toBeUndefined();
    expect(pubData.baseRatePaise).toBeUndefined();
    expect(pubData.totalVerifiedEarningsPaise).toBeUndefined();
    expect(pubData.audienceProvenance).toBe('self_reported');

    // Cleanup test accounts (cascades cleanly except brands with restrict -> delete campaigns/brands via cascade or users after brands)
    const db = dbHandle.db;
    if (db) {
      await db.delete(users).where(eq(users.id, creatorUser.userId));
      // Delete owned brands via SQL cascade
      const { brands: brandsTable } = await import('../src/db/schema.js');
      await db.delete(brandsTable).where(eq(brandsTable.ownerUserId, brandAUser.userId));
      await db.delete(users).where(eq(users.id, brandAUser.userId));
      await db.delete(users).where(eq(users.id, brandBUser.userId));
    }
  }, 30_000);
});
