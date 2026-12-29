import { z } from 'zod';

/**
 * Core platform roles.
 * - brand_owner / brand_member: Brand Platform workspace access scoped strictly to owned brand orgs.
 * - creator: Creator Platform access scoped strictly to their own profile & earnings.
 * - admin / moderator: Admin Platform operational access with explicit RBAC checks.
 */
export const USER_ROLES = ['brand_owner', 'brand_member', 'creator', 'moderator', 'admin'] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const userRoleSchema = z.enum(USER_ROLES);

export const PERMISSIONS = [
  'brand:read_own',
  'brand:write_own',
  'campaign:read_own',
  'campaign:write_own',
  'creator:read_public',
  'creator:read_own_private',
  'creator:write_own',
  'ai:read_agents',
  'ai:request_run',
  'ai:approve_action',
  'studio:read_own',
  'studio:write_own',
  'admin:read_overview',
  'admin:manage_users',
  'admin:moderate_content',
  'admin:manage_subscriptions',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS: Readonly<Record<UserRole, readonly Permission[]>> = {
  brand_owner: [
    'brand:read_own',
    'brand:write_own',
    'campaign:read_own',
    'campaign:write_own',
    'creator:read_public',
    'ai:read_agents',
    'ai:request_run',
    'ai:approve_action',
    'studio:read_own',
    'studio:write_own',
  ],
  brand_member: [
    'brand:read_own',
    'campaign:read_own',
    'campaign:write_own',
    'creator:read_public',
    'ai:read_agents',
    'ai:request_run',
    'studio:read_own',
  ],
  creator: [
    'creator:read_public',
    'creator:read_own_private',
    'creator:write_own',
    'ai:read_agents',
    'ai:approve_action',
  ],
  moderator: [
    'creator:read_public',
    'admin:read_overview',
    'admin:moderate_content',
    'ai:read_agents',
  ],
  admin: [
    'brand:read_own',
    'brand:write_own',
    'campaign:read_own',
    'campaign:write_own',
    'creator:read_public',
    'creator:read_own_private',
    'creator:write_own',
    'ai:read_agents',
    'ai:request_run',
    'ai:approve_action',
    'studio:read_own',
    'studio:write_own',
    'admin:read_overview',
    'admin:manage_users',
    'admin:moderate_content',
    'admin:manage_subscriptions',
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function isAdminRole(role: UserRole): boolean {
  return role === 'admin' || role === 'moderator';
}
