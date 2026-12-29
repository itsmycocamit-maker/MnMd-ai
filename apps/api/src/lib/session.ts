import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { UserRole } from '@influence-ai/shared';

export interface SessionActor {
  readonly userId: string;
  readonly sessionId: string;
  readonly role: UserRole;
  readonly email: string;
  readonly displayName: string;
  readonly brandIds: readonly string[];
  readonly csrfTokenHash: string | null;
  readonly authTransport: 'cookie' | 'bearer';
}

export interface SessionResolver {
  readonly mode: 'session_unconfigured' | 'session_db';
  resolve(tokenHash: string, authTransport: 'cookie' | 'bearer'): Promise<SessionActor | null>;
}

/**
 * Generates a high-entropy opaque session token (256 bits) for HttpOnly cookie / Bearer storage.
 * Only the SHA-256 hash is stored server-side in PostgreSQL so DB leaks cannot hijack sessions.
 */
export function generateSessionToken(): { readonly token: string; readonly tokenHash: string } {
  const token = randomBytes(32).toString('base64url');
  return {
    token,
    tokenHash: hashSessionToken(token),
  };
}

export function generateOpaqueToken(): { readonly token: string; readonly tokenHash: string } {
  return generateSessionToken();
}

export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function constantTimeHashMatches(rawValue: string, expectedHashHex: string): boolean {
  const actual = Buffer.from(hashSessionToken(rawValue), 'hex');
  const expected = Buffer.from(expectedHashHex, 'hex');
  if (actual.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(actual, expected);
}

/**
 * Default fail-closed session resolver used when DATABASE_URL is absent. Never grants access.
 */
export const failClosedSessionResolver: SessionResolver = {
  mode: 'session_unconfigured',
  resolve(): Promise<SessionActor | null> {
    return Promise.resolve(null);
  },
};
