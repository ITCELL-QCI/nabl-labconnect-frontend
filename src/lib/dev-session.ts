/**
 * TEMPORARY, PHASE F0 ONLY. Delete this file in phase F1.
 *
 * There is no login yet. Until real sessions exist, the "signed-in" role is a plain
 * cookie set by the demo account buttons on /login. It is not authentication: anyone
 * can set it, and nothing here protects data.
 *
 * Everything specific to this mechanism lives in this one file. It is used from:
 * - src/lib/session.ts          getSession() reads the cookie on the server
 * - src/proxy.ts                role-based redirects read the cookie
 * - src/app/(public)/login      the demo account buttons call setDevRole()
 * - src/components/shell/SignOutButton.tsx   calls clearDevRole()
 * F1 swaps those four call sites for the real session and removes this file.
 */
import { ROLES, type Role } from '@/contract';
import type { Session } from './session';

export const DEV_ROLE_COOKIE = 'lc_dev_role';

/** One demo person per role, taken from the prototype's demo accounts. */
export const DEV_USERS: Record<Role, Session & { initials: string; blurb: string }> = {
  buyer: {
    role: 'buyer',
    name: 'Ramesh Kulkarni',
    orgName: 'Apex Auto Components',
    email: 'ramesh@apexauto.in',
    initials: 'RK',
    blurb: 'Search, book, pay, send samples, download reports',
  },
  lab: {
    role: 'lab',
    name: 'Dr. Meera Shah',
    orgName: 'Sigma Testing Laboratories',
    email: 'meera@sigmalabs.in',
    initials: 'MS',
    blurb: 'Accept or reject requests, check samples in, upload reports, get paid',
  },
  admin: {
    role: 'admin',
    name: 'Priya Nair',
    orgName: 'Lab Connect operations',
    email: 'priya@labconnect.in',
    initials: 'PN',
    blurb: 'Monitor bookings, approve labs, close disputes, process refunds',
  },
};

export function parseDevRole(value: string | undefined | null): Role | null {
  return (ROLES as readonly string[]).includes(value ?? '') ? (value as Role) : null;
}

export function devSessionFromCookie(value: string | undefined | null): Session | null {
  const role = parseDevRole(value);
  if (!role) return null;
  const { name, orgName, email } = DEV_USERS[role];
  return { role, name, orgName, email };
}

/** Browser only: become the demo user for a role. */
export function setDevRole(role: Role): void {
  document.cookie = `${DEV_ROLE_COOKIE}=${role}; path=/; max-age=${60 * 60 * 24 * 30}; samesite=lax`;
}

/** Browser only: sign the demo user out. */
export function clearDevRole(): void {
  document.cookie = `${DEV_ROLE_COOKIE}=; path=/; max-age=0; samesite=lax`;
}
