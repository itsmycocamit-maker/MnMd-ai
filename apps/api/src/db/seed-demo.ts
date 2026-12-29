import { loadConfig } from '../config/env.js';
import { createLogger } from '../lib/logger.js';

/**
 * Placeholder for idempotent demo seeding.
 * All demo rows MUST use provenance = 'demo' and NEVER run automatically in production.
 */
function main(): void {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  if (config.nodeEnv === 'production') {
    logger.error('Refusing to run demo seed in production environment.');
    process.exitCode = 1;
    return;
  }

  if (!config.databaseUrl) {
    logger.warn('seed_skipped_no_database', {
      message: 'Configure DATABASE_URL and run migrations before seeding demo records.',
    });
    return;
  }

  logger.info('seed_demo_ready', {
    message:
      'Foundation phase intentionally avoids seeding fake creator stats. Add explicit provenance=demo fixtures when onboarding UI is built in Phase 1.',
  });
}

main();
