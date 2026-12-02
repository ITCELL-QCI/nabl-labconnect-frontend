import { ROLES, type Role } from '@/contract';

/** Name of the role hint cookie the API sets beside the session cookie. A routing hint only, never trusted. */
export const ROLE_COOKIE = 'lc_role';

export function parseRole(value: string | undefined | null): Role | null {
  return (ROLES as readonly string[]).includes(value ?? '') ? (value as Role) : null;
}

/** Where each role lands after signing in. */
export const ROLE_HOME: Record<Role, string> = {
  buyer: '/search',
  lab: '/lab/requests',
  admin: '/admin',
};

export const LOGIN_PATH = '/login';

/** True when `pathname` is `base` or lies below it (segment-aware: /lab does not match /labs). */
export function isUnder(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(base + '/');
}

/**
 * Who may open a path:
 * - a role: only that role
 * - 'any': any signed-in user (the shared booking detail)
 * - null: public
 */
export function requiredRole(pathname: string): Role | 'any' | null {
  if (isUnder(pathname, '/admin')) return 'admin';
  if (isUnder(pathname, '/lab')) return 'lab';
  if (pathname.startsWith('/bookings/')) return 'any';
  if (['/search', '/labs', '/bookings', '/reports'].some((base) => isUnder(pathname, base))) return 'buyer';
  return null;
}
