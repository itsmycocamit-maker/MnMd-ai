import { hasPermission, isAdminRole, type Permission, type UserRole } from '@influence-ai/shared';
import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { forbidden, unauthorized } from '../lib/errors.js';
import { hashSessionToken, type SessionActor, type SessionResolver } from '../lib/session.js';

export function extractSessionToken(
  c: Context,
  cookieName: string,
): { readonly token: string; readonly transport: 'cookie' | 'bearer' } | null {
  const authHeader = c.req.header('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token.length >= 24 && token.length <= 256) {
      return { token, transport: 'bearer' };
    }
    return null;
  }
  const cookieToken = getCookie(c, cookieName);
  if (cookieToken && cookieToken.length >= 24 && cookieToken.length <= 256) {
    return { token: cookieToken, transport: 'cookie' };
  }
  return null;
}

export function attachSession(resolver: SessionResolver, cookieName: string): MiddlewareHandler {
  return async (c, next) => {
    const extracted = extractSessionToken(c, cookieName);
    if (extracted) {
      const tokenHash = hashSessionToken(extracted.token);
      const actor = await resolver.resolve(tokenHash, extracted.transport);
      c.set('actor', actor);
    } else {
      c.set('actor', null);
    }
    await next();
  };
}

export function getActor(c: Context): SessionActor | null {
  return c.get('actor') ?? null;
}

export function requireAuth(): MiddlewareHandler {
  return async (c, next) => {
    if (!getActor(c)) {
      throw unauthorized();
    }
    await next();
  };
}

export function requireRole(...allowedRoles: readonly UserRole[]): MiddlewareHandler {
  return async (c, next) => {
    const actor = getActor(c);
    if (!actor) {
      throw unauthorized();
    }
    if (!allowedRoles.includes(actor.role)) {
      throw forbidden();
    }
    await next();
  };
}

export function requirePermission(permission: Permission): MiddlewareHandler {
  return async (c, next) => {
    const actor = getActor(c);
    if (!actor) {
      throw unauthorized();
    }
    if (!hasPermission(actor.role, permission)) {
      throw forbidden();
    }
    await next();
  };
}

export function assertBrandAccess(actor: SessionActor, brandId: string, ownerUserId: string): void {
  if (actor.role === 'admin') {
    return;
  }
  const isOwner = ownerUserId === actor.userId;
  const isMember = actor.brandIds.includes(brandId);
  if (!isOwner && !isMember) {
    throw forbidden('Access to this brand workspace is denied.');
  }
}

export function assertBrandOwner(actor: SessionActor, ownerUserId: string): void {
  if (actor.role === 'admin') {
    return;
  }
  if (ownerUserId !== actor.userId) {
    throw forbidden('Only the brand owner can perform this action.');
  }
}

export function assertOwnerOrAdmin(actor: SessionActor, ownerUserId: string): void {
  if (actor.role === 'admin') {
    return;
  }
  if (ownerUserId !== actor.userId) {
    throw forbidden('Access to this private resource is denied.');
  }
}

export function canModerate(actor: SessionActor): boolean {
  return isAdminRole(actor.role);
}
