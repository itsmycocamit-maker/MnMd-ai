import { z } from 'zod';

const logLevelSchema = z.enum(['debug', 'info', 'warn', 'error']);
const nodeEnvSchema = z.enum(['development', 'test', 'production']);
const aiModeSchema = z.enum(['mock', 'disabled', 'groq', 'gemini', 'openai_compatible']);

const rawEnvSchema = z.object({
  NODE_ENV: nodeEnvSchema.default('development'),
  API_HOST: z.string().trim().min(1).default('127.0.0.1'),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  CORS_ORIGINS: z
    .string()
    .default(
      'http://localhost:5173,http://127.0.0.1:5173,http://127.0.0.1:4173,http://localhost:4173,https://localhost,capacitor://localhost',
    ),
  DATABASE_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) => v === undefined || v.startsWith('postgres://') || v.startsWith('postgresql://'),
      'DATABASE_URL must start with postgres:// or postgresql://',
    ),
  LOG_LEVEL: logLevelSchema.default('info'),
  // Server-side AI provider configuration — NEVER expose AI_API_KEY to frontend or Git.
  AI_PROVIDER_MODE: aiModeSchema.default('mock'),
  AI_API_KEY: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  AI_BASE_URL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined))
    .refine(
      (v) =>
        v === undefined ||
        v.startsWith('https://') ||
        v.startsWith('http://127.0.0.1') ||
        v.startsWith('http://localhost'),
      'AI_BASE_URL must use https:// (or localhost for local Ollama testing).',
    ),
  AI_MODEL: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  AI_PRIVACY_APPROVED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  SESSION_COOKIE_NAME: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{3,40}$/)
    .default('influence_session'),
  CSRF_COOKIE_NAME: z
    .string()
    .regex(/^[a-zA-Z0-9_-]{3,40}$/)
    .default('influence_csrf'),
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(168),
  PASSWORD_RESET_TTL_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().min(3).max(200).default(10),
  RATE_LIMIT_AUTH_WINDOW_SECONDS: z.coerce.number().int().min(10).max(3600).default(60),
});

export type AIProviderModeEnv = z.infer<typeof aiModeSchema>;

export interface AppConfig {
  readonly nodeEnv: z.infer<typeof nodeEnvSchema>;
  readonly apiHost: string;
  readonly apiPort: number;
  readonly corsOrigins: readonly string[];
  readonly databaseUrl: string | undefined;
  readonly logLevel: z.infer<typeof logLevelSchema>;
  readonly aiProviderMode: AIProviderModeEnv;
  readonly aiApiKey: string | undefined;
  readonly aiBaseUrl: string | undefined;
  readonly aiModel: string | undefined;
  readonly aiPrivacyApproved: boolean;
  readonly sessionCookieName: string;
  readonly csrfCookieName: string;
  readonly sessionTtlHours: number;
  readonly passwordResetTtlMinutes: number;
  readonly rateLimitAuthMax: number;
  readonly rateLimitAuthWindowSeconds: number;
  readonly cookieSecure: boolean;
  readonly allowDevResetPreview: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const normalizedEnv: NodeJS.ProcessEnv =
    !env.API_PORT && env.PORT ? { ...env, API_PORT: env.PORT } : env;
  const parsed = rawEnvSchema.safeParse(normalizedEnv);
  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const corsOrigins = parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter((origin) => origin.length > 0);

  if (parsed.data.NODE_ENV === 'production' && corsOrigins.includes('*')) {
    throw new Error(
      'Invalid environment configuration: wildcard CORS origin (*) is forbidden in production.',
    );
  }

  const isProd = parsed.data.NODE_ENV === 'production';

  return {
    nodeEnv: parsed.data.NODE_ENV,
    apiHost: parsed.data.API_HOST,
    apiPort: parsed.data.API_PORT,
    corsOrigins,
    databaseUrl: parsed.data.DATABASE_URL,
    logLevel: parsed.data.LOG_LEVEL,
    aiProviderMode: parsed.data.AI_PROVIDER_MODE,
    aiApiKey: parsed.data.AI_API_KEY,
    aiBaseUrl: parsed.data.AI_BASE_URL,
    aiModel: parsed.data.AI_MODEL,
    aiPrivacyApproved: parsed.data.AI_PRIVACY_APPROVED,
    sessionCookieName: parsed.data.SESSION_COOKIE_NAME,
    csrfCookieName: parsed.data.CSRF_COOKIE_NAME,
    sessionTtlHours: parsed.data.SESSION_TTL_HOURS,
    passwordResetTtlMinutes: parsed.data.PASSWORD_RESET_TTL_MINUTES,
    rateLimitAuthMax: parsed.data.RATE_LIMIT_AUTH_MAX,
    rateLimitAuthWindowSeconds: parsed.data.RATE_LIMIT_AUTH_WINDOW_SECONDS,
    cookieSecure: isProd,
    allowDevResetPreview: !isProd,
  };
}
