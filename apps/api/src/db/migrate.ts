import { migrate } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../config/env.js';
import { createLogger } from '../lib/logger.js';
import { createDatabaseHandle } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function runMigrations(): Promise<void> {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  if (!config.databaseUrl) {
    logger.error('DATABASE_URL is required to run migrations.');
    process.exitCode = 1;
    return;
  }

  const handle = createDatabaseHandle(config.databaseUrl);
  try {
    if (!handle.db) {
      throw new Error('Database handle failed to initialise.');
    }
    const migrationsFolder = path.resolve(__dirname, '../../drizzle');
    logger.info('running_migrations', { migrationsFolder });
    await migrate(handle.db, { migrationsFolder });
    logger.info('migrations_complete');
  } finally {
    await handle.close();
  }
}

runMigrations().catch((err: unknown) => {
  process.stderr.write(
    `Migration failed: ${err instanceof Error ? err.message : 'Unknown error'}\n`,
  );
  process.exitCode = 1;
});
