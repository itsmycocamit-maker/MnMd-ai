import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

const { Pool } = pg;

export type AppDatabase = NodePgDatabase<typeof schema>;

export interface DatabaseHandle {
  readonly configured: boolean;
  readonly db: AppDatabase | null;
  ping(): Promise<{
    readonly status: 'up' | 'down' | 'not_configured';
    readonly latencyMs: number | null;
    readonly message: string;
  }>;
  close(): Promise<void>;
}

export function createDatabaseHandle(databaseUrl: string | undefined): DatabaseHandle {
  if (!databaseUrl) {
    return {
      configured: false,
      db: null,
      ping() {
        return Promise.resolve({
          status: 'not_configured',
          latencyMs: null,
          message: 'DATABASE_URL is not configured; PostgreSQL persistence is disabled.',
        });
      },
      async close() {
        // Nothing to close when unconfigured.
      },
    };
  }

  const pool = new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  const db = drizzle(pool, { schema });

  return {
    configured: true,
    db,
    async ping() {
      const start = performance.now();
      try {
        await pool.query('SELECT 1');
        return {
          status: 'up',
          latencyMs: Math.round((performance.now() - start) * 100) / 100,
          message: 'PostgreSQL connection succeeded.',
        };
      } catch {
        return {
          status: 'down',
          latencyMs: Math.round((performance.now() - start) * 100) / 100,
          message: 'PostgreSQL health check failed. Verify DATABASE_URL and database availability.',
        };
      }
    },
    async close() {
      await pool.end();
    },
  };
}
