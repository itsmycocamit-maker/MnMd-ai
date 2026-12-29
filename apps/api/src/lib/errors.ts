import { API_VERSION, type ApiErrorCode, type ApiErrorDetail } from '@influence-ai/shared';
import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: ContentfulStatusCode;
  readonly details: readonly ApiErrorDetail[] | undefined;

  constructor(
    code: ApiErrorCode,
    message: string,
    status: ContentfulStatusCode,
    details?: readonly ApiErrorDetail[],
  ) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function unauthorized(message = 'Authentication required.'): AppError {
  return new AppError('UNAUTHORIZED', message, 401);
}

export function forbidden(
  message = 'You do not have permission to perform this action.',
): AppError {
  return new AppError('FORBIDDEN', message, 403);
}

export function notFound(message = 'Requested resource was not found.'): AppError {
  return new AppError('NOT_FOUND', message, 404);
}

export function validationError(
  message = 'Request validation failed.',
  details?: readonly ApiErrorDetail[],
): AppError {
  return new AppError('VALIDATION_ERROR', message, 400, details);
}

export function conflict(message: string): AppError {
  return new AppError('CONFLICT', message, 409);
}

export function serviceUnavailable(message: string): AppError {
  return new AppError('SERVICE_UNAVAILABLE', message, 503);
}

export function jsonSuccess(
  c: Context,
  data: unknown,
  status: ContentfulStatusCode = 200,
): Response {
  const requestId = (c.get('requestId') as string | undefined) ?? 'unknown';
  return c.json(
    {
      ok: true as const,
      data,
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        version: API_VERSION,
      },
    },
    status,
  );
}

export function jsonError(
  c: Context,
  code: ApiErrorCode,
  message: string,
  status: ContentfulStatusCode,
  details?: readonly ApiErrorDetail[],
): Response {
  const requestId = (c.get('requestId') as string | undefined) ?? 'unknown';
  return c.json(
    {
      ok: false as const,
      error: {
        code,
        message,
        ...(details && details.length > 0 ? { details } : {}),
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
        version: API_VERSION,
      },
    },
    status,
  );
}
