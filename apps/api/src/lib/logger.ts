export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

const LEVEL_RANK: Readonly<Record<LogLevel, number>> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

const REDACTED_KEYS = new Set([
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'token',
  'tokenhash',
  'resettoken',
  'devresettoken',
  'csrftoken',
  'x-csrf-token',
  'authorization',
  'cookie',
  'set-cookie',
  'secret',
  'apikey',
  'api_key',
  'databaseurl',
  'database_url',
  'sessiontoken',
  'email',
]);

export function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[MAX_DEPTH]';
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    if (value.startsWith('Bearer ')) return 'Bearer [REDACTED]';
    if (value.startsWith('postgres://') || value.startsWith('postgresql://')) {
      return 'postgresql://[REDACTED]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitive(item, depth + 1));
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (REDACTED_KEYS.has(k.toLowerCase())) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSensitive(v, depth + 1);
      }
    }
    return out;
  }
  return value;
}

export interface Logger {
  debug(msg: string, meta?: Record<string, unknown>): void;
  info(msg: string, meta?: Record<string, unknown>): void;
  warn(msg: string, meta?: Record<string, unknown>): void;
  error(msg: string, meta?: Record<string, unknown>): void;
}

export function createLogger(
  minLevel: LogLevel = 'info',
  sink: (line: string) => void = (line) => {
    process.stdout.write(`${line}\n`);
  },
): Logger {
  const minRank = LEVEL_RANK[minLevel];

  const emit = (level: LogLevel, msg: string, meta?: Record<string, unknown>): void => {
    if (LEVEL_RANK[level] < minRank) return;
    const entry = {
      level,
      time: new Date().toISOString(),
      service: 'influence-ai-api',
      msg,
      ...(meta ? (redactSensitive(meta) as Record<string, unknown>) : {}),
    };
    sink(JSON.stringify(entry));
  };

  return {
    debug: (msg, meta) => {
      emit('debug', msg, meta);
    },
    info: (msg, meta) => {
      emit('info', msg, meta);
    },
    warn: (msg, meta) => {
      emit('warn', msg, meta);
    },
    error: (msg, meta) => {
      emit('error', msg, meta);
    },
  };
}
