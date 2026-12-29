import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { createDatabaseHandle } from '../src/db/client.js';
import { brands, users } from '../src/db/schema.js';

const testDbUrl = process.env.TEST_DATABASE_URL;
const describeDb = testDbUrl ? describe : describe.skip;

describe('Mobile CORS & PORT configuration', () => {
  it('allows Capacitor Android HTTPS origin by default without wildcard', () => {
    const config = loadConfig({ NODE_ENV: 'production' });
    expect(config.corsOrigins).toContain('https://localhost');
    expect(config.corsOrigins).not.toContain('*');
  });

  it('respects PORT env variable when API_PORT is unset', () => {
    const config = loadConfig({ PORT: '10000' });
    expect(config.apiPort).toBe(10000);
  });
});

describeDb('Native Android Bearer session authentication (live PostgreSQL)', () => {
  const dbHandle = createDatabaseHandle(testDbUrl);
  const { app } = createApp({
    config: loadConfig({
      NODE_ENV: 'test',
      DATABASE_URL: testDbUrl,
      CORS_ORIGINS: 'http://localhost:5173,https://localhost',
      RATE_LIMIT_AUTH_MAX: '50',
      AI_PROVIDER_MODE: 'mock',
    }),
    database: dbHandle,
  });

  const email = `mobile-bearer-${Date.now()}@example.in`;
  const password = 'StrongMobilePass123';
  let userId = '';
  let brandId = '';
  let bearerToken = '';

  beforeAll(() => {
    if (!dbHandle.db) {
      throw new Error('TEST_DATABASE_URL must be reachable.');
    }
  });

  afterAll(async () => {
    if (dbHandle.db) {
      if (brandId) {
        await dbHandle.db.delete(brands).where(sql`${brands.id} = ${brandId}`);
      }
      if (userId) {
        await dbHandle.db.delete(users).where(sql`${users.id} = ${userId}`);
      }
    }
    await dbHandle.close();
  });

  it('keeps web cookie auth unchanged, supports opt-in Bearer sessions across API calls, and revokes on logout', async () => {
    // 1. Native registration with X-Auth-Transport: bearer returns opaque sessionToken and sets NO cookies
    const regRes = await app.request('/api/v1/auth/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://localhost',
        'X-Auth-Transport': 'bearer',
      },
      body: JSON.stringify({
        displayName: 'Mobile Brand Owner',
        email,
        password,
        role: 'brand_owner',
        locale: 'en-IN',
      }),
    });
    expect(regRes.status).toBe(201);
    expect(regRes.headers.get('set-cookie')).toBeNull();
    expect(regRes.headers.get('access-control-allow-origin')).toBe('https://localhost');

    const regBody = (await regRes.json()) as {
      data: {
        user: { id: string };
        sessionToken?: string;
        authTransport: string;
        csrfToken: string | null;
      };
    };
    expect(regBody.data.authTransport).toBe('bearer');
    expect(regBody.data.csrfToken).toBeNull();
    expect(typeof regBody.data.sessionToken).toBe('string');
    expect((regBody.data.sessionToken ?? '').length).toBeGreaterThanOrEqual(32);

    userId = regBody.data.user.id;
    bearerToken = regBody.data.sessionToken ?? '';

    // 2. Bearer token authenticates /auth/me and mutations without CSRF header
    const meRes = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${bearerToken}`, Origin: 'https://localhost' },
    });
    expect(meRes.status).toBe(200);

    const brandRes = await app.request('/api/v1/brands', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://localhost',
        Authorization: `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({
        name: 'Deccan Roasters',
        category: 'Beverages',
        location: 'Hyderabad',
      }),
    });
    expect(brandRes.status).toBe(201);
    const brandBody = (await brandRes.json()) as { data: { id: string } };
    brandId = brandBody.data.id;

    // 3. Logout immediately revokes the Bearer session in PostgreSQL
    const logoutRes = await app.request('/api/v1/auth/logout', {
      method: 'POST',
      headers: {
        Origin: 'https://localhost',
        Authorization: `Bearer ${bearerToken}`,
      },
    });
    expect(logoutRes.status).toBe(200);

    const afterLogoutRes = await app.request('/api/v1/auth/me', {
      headers: { Authorization: `Bearer ${bearerToken}` },
    });
    expect(afterLogoutRes.status).toBe(401);

    // 4. Normal browser login (without X-Auth-Transport: bearer) does NOT return sessionToken in JSON
    const webLoginRes = await app.request('/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    expect(webLoginRes.status).toBe(200);
    expect(webLoginRes.headers.get('set-cookie')).toContain('influence_session=');
    const webBody = (await webLoginRes.json()) as {
      data: { sessionToken?: string; authTransport: string; csrfToken: string | null };
    };
    expect(webBody.data.authTransport).toBe('cookie');
    expect(webBody.data.sessionToken).toBeUndefined();
    expect(webBody.data.csrfToken).toBeTruthy();
  }, 30_000);
});
