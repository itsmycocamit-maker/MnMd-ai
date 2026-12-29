import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { loadConfig } from './config/env.js';

const config = loadConfig();
const { app, database, logger } = createApp({ config });

const server = serve(
  {
    fetch: app.fetch,
    hostname: config.apiHost,
    port: config.apiPort,
  },
  (info) => {
    logger.info('server_started', {
      host: info.address,
      port: info.port,
      environment: config.nodeEnv,
      databaseConfigured: database.configured,
      aiMode: config.aiProviderMode,
    });
  },
);

const shutdown = (signal: string): void => {
  logger.info('server_stopping', { signal });
  server.close(() => {
    void database.close().finally(() => {
      logger.info('server_stopped');
      process.exit(0);
    });
  });
};

process.on('SIGINT', () => {
  shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  shutdown('SIGTERM');
});
