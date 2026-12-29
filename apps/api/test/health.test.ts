import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import type { DatabaseHandle } from '../src/db/client.js';
import { createLogger, redactSensitive } from '../src/lib/logger.js';

const silentLogger = createLogger('error', () => {
  // Suppress test logs
});

describe('API foundation (versioning, health, headers, CORS, config)', () => {
  it('reports honest degraded health when DATABASE_URL is not configured', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const { app } = createApp({ config, logger: silentLogger });

    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Request-ID')).toBeTruthy();
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('Cache-Control')).toBe('no-store');

    const body = (await res.json()) as {
      ok: boolean;
      data: {
        status: string;
        checks: {
          database: { status: string; configured: boolean };
          aiGateway: { status: string; externalCallsEnabled: boolean };
        };
      };
      meta: { version: string; requestId: string };
    };
    expect(body.ok).toBe(true);
    expect(body.meta.version).toBe('v1');
    expect(body.data.status).toBe('degraded');
    expect(body.data.checks.database.status).toBe('not_configured');
    expect(body.data.checks.database.configured).toBe(false);
    expect(body.data.checks.aiGateway.status).toBe('mock');
    expect(body.data.checks.aiGateway.externalCallsEnabled).toBe(false);

    const readyRes = await app.request('/api/v1/health/ready');
    expect(readyRes.status).toBe(503);
  });

  it('reports 503 unhealthy when database ping fails', async () => {
    const failingDb: DatabaseHandle = {
      configured: true,
      db: null,
      ping: () =>
        Promise.resolve({
          status: 'down',
          latencyMs: 5,
          message: 'Connection refused.',
        }),
      close: () => Promise.resolve(),
    };
    const config = loadConfig({ NODE_ENV: 'test' });
    const { app } = createApp({ config, logger: silentLogger, database: failingDb });

    const res = await app.request('/api/v1/health');
    expect(res.status).toBe(503);
    const body = (await res.json()) as { data: { status: string } };
    expect(body.data.status).toBe('unhealthy');
  });

  it('propagates valid X-Request-ID and replaces unsafe ones', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const { app } = createApp({ config, logger: silentLogger });

    const validRes = await app.request('/api/v1/meta', {
      headers: { 'X-Request-ID': 'trace-abc-12345' },
    });
    expect(validRes.headers.get('X-Request-ID')).toBe('trace-abc-12345');

    const badRes = await app.request('/api/v1/meta', {
      headers: { 'X-Request-ID': 'bad value <script>' },
    });
    expect(badRes.headers.get('X-Request-ID')).not.toBe('bad value <script>');
    expect(badRes.headers.get('X-Request-ID')).toMatch(/^[a-f0-9-]{36}$/);
  });

  it('enforces explicit CORS allowlist and forbids wildcard CORS in production', async () => {
    expect(() => loadConfig({ NODE_ENV: 'production', CORS_ORIGINS: '*' })).toThrow(
      'wildcard CORS',
    );

    const config = loadConfig({
      NODE_ENV: 'test',
      CORS_ORIGINS: 'http://localhost:5173',
    });
    const { app } = createApp({ config, logger: silentLogger });

    const allowed = await app.request('/api/v1/meta', {
      headers: { Origin: 'http://localhost:5173' },
    });
    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5173');

    const blocked = await app.request('/api/v1/meta', {
      headers: { Origin: 'https://evil.example.com' },
    });
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('exposes AI agent catalog with mock disclosure and redacts secrets in logs', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const { app } = createApp({ config, logger: silentLogger });

    const res = await app.request('/api/v1/ai/agents');
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      data: { gatewayMode: string; agents: unknown[]; externalCallsEnabled: boolean };
    };
    expect(body.data.gatewayMode).toBe('mock');
    expect(body.data.externalCallsEnabled).toBe(false);
    expect(body.data.agents).toHaveLength(7);

    const redacted = redactSensitive({
      password: 'supersecretpassword',
      token: 'abc',
      databaseUrl: 'postgresql://user:pass@host/db',
      authorization: 'Bearer xyz123',
      headerCopy: 'Bearer xyz123',
      nested: { email: 'creator@example.com', safe: 'ok' },
    }) as Record<string, unknown>;
    expect(redacted.password).toBe('[REDACTED]');
    expect(redacted.token).toBe('[REDACTED]');
    expect(redacted.databaseUrl).toBe('[REDACTED]');
    expect(redacted.authorization).toBe('[REDACTED]');
    expect(redacted.headerCopy).toBe('Bearer [REDACTED]');
    expect((redacted.nested as Record<string, unknown>).email).toBe('[REDACTED]');
    expect((redacted.nested as Record<string, unknown>).safe).toBe('ok');
  });

  it('returns standardized 404 JSON envelope for unknown endpoints', async () => {
    const config = loadConfig({ NODE_ENV: 'test' });
    const { app } = createApp({ config, logger: silentLogger });

    const res = await app.request('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    const body = (await res.json()) as {
      ok: boolean;
      error: { code: string };
      meta: { version: string };
    };
    expect(body.ok).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.meta.version).toBe('v1');
  });
});
