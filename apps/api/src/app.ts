import { API_BASE_PATH } from '@influence-ai/shared';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { createAIRuntime, type AIRuntime } from './ai/registry.js';
import type { AppConfig } from './config/env.js';
import { createDatabaseHandle, type DatabaseHandle } from './db/client.js';
import {
  createDrizzleCopilotRepository,
  unconfiguredCopilotRepository,
  type CopilotRepository,
} from './db/copilot-repository.js';
import {
  createDrizzleRepository,
  unconfiguredRepository,
  type AppRepository,
} from './db/repositories.js';
import { createDbSessionResolver } from './db/session-resolver.js';
import {
  unconfiguredEmailDeliveryAdapter,
  type PasswordResetDeliveryAdapter,
} from './lib/email.js';
import { AppError, jsonError } from './lib/errors.js';
import { createLogger, type Logger } from './lib/logger.js';
import { failClosedSessionResolver, type SessionResolver } from './lib/session.js';
import { attachSession } from './middleware/auth.js';
import { csrfProtection } from './middleware/csrf.js';
import { requestLoggerMiddleware } from './middleware/logger.js';
import { requestIdMiddleware } from './middleware/request-id.js';
import { apiSecurityHeaders } from './middleware/security.js';
import { createAdminRoutes } from './routes/admin.js';
import { createAIRoutes } from './routes/ai.js';
import { createAuthRoutes } from './routes/auth.js';
import { createBrandRoutes } from './routes/brands.js';
import { createCreatorRoutes } from './routes/creators.js';
import { createHealthRoutes } from './routes/health.js';
import { createMetaRoutes } from './routes/meta.js';

export interface AppDependencies {
  readonly config: AppConfig;
  readonly logger?: Logger;
  readonly database?: DatabaseHandle;
  readonly repository?: AppRepository;
  readonly copilotRepository?: CopilotRepository;
  readonly sessionResolver?: SessionResolver;
  readonly aiRuntime?: AIRuntime;
  readonly emailDelivery?: PasswordResetDeliveryAdapter;
}

export interface CreatedApp {
  readonly app: Hono;
  readonly database: DatabaseHandle;
  readonly logger: Logger;
}

export function createApp(deps: AppDependencies): CreatedApp {
  const { config } = deps;
  const logger = deps.logger ?? createLogger(config.logLevel);
  const database = deps.database ?? createDatabaseHandle(config.databaseUrl);
  const repository =
    deps.repository ??
    (database.db ? createDrizzleRepository(database.db) : unconfiguredRepository);
  const copilotRepository =
    deps.copilotRepository ??
    (database.db ? createDrizzleCopilotRepository(database.db) : unconfiguredCopilotRepository);
  const sessionResolver =
    deps.sessionResolver ??
    (database.db ? createDbSessionResolver(database.db) : failClosedSessionResolver);
  const aiRuntime =
    deps.aiRuntime ??
    createAIRuntime({
      mode: config.aiProviderMode,
      apiKey: config.aiApiKey,
      baseUrl: config.aiBaseUrl,
      model: config.aiModel,
      privacyApproved: config.aiPrivacyApproved,
    });
  const emailDelivery = deps.emailDelivery ?? unconfiguredEmailDeliveryAdapter;
  const startedAtMs = Date.now();

  const app = new Hono();

  app.use('*', requestIdMiddleware);
  app.use('*', ...apiSecurityHeaders);
  app.use(
    '*',
    cors({
      origin: (origin) => {
        if (!origin) return null;
        return config.corsOrigins.includes(origin) ? origin : null;
      },
      allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: [
        'Content-Type',
        'Authorization',
        'X-Request-ID',
        'X-CSRF-Token',
        'X-Auth-Transport',
      ],
      exposeHeaders: ['X-Request-ID'],
      credentials: true,
      maxAge: 600,
    }),
  );
  app.use('*', requestLoggerMiddleware(logger));
  app.use('*', attachSession(sessionResolver, config.sessionCookieName));
  app.use('*', csrfProtection(config.corsOrigins));

  app.onError((err, c) => {
    const requestId = c.get('requestId');
    if (err instanceof AppError) {
      return jsonError(c, err.code, err.message, err.status, err.details);
    }
    logger.error('unhandled_error', {
      requestId,
      errorName: err.name,
      errorMessage: err.message,
    });
    return jsonError(c, 'INTERNAL_ERROR', 'An unexpected server error occurred.', 500);
  });

  app.notFound((c) => jsonError(c, 'NOT_FOUND', 'API endpoint not found.', 404));

  const v1 = new Hono();
  v1.route('/health', createHealthRoutes(config, database, aiRuntime, startedAtMs));
  v1.route('/meta', createMetaRoutes(aiRuntime, sessionResolver));
  v1.route('/auth', createAuthRoutes(config, repository, emailDelivery, logger));
  v1.route('/brands', createBrandRoutes(repository));
  v1.route('/creators', createCreatorRoutes(repository));
  v1.route('/ai', createAIRoutes(aiRuntime, repository, copilotRepository));
  v1.route('/admin', createAdminRoutes(database));

  app.route(API_BASE_PATH, v1);

  return { app, database, logger };
}
