import { cookies } from 'next/headers';
import type { Role } from '@/contract';
import { DEV_ROLE_COOKIE, devSessionFromCookie } from './dev-session';

/** The signed-in user as the web app sees it. */
export interface Session {
  role: Role;
  /** Person's name, shown in the top bar. */
  name: string;
  /** Buyer organisation or lab name; for admins, the team. */
  orgName: string;
  email: string;
}

/**
 * The current session, or null when nobody is signed in. Server only.
 *
 * Phase F0: backed by the temporary dev role cookie (see dev-session.ts).
 * Phase F1 replaces the body with a call to the API's session endpoint; callers stay the same.
 *
 * Reads cookies, so under Cache Components it must be awaited inside a <Suspense> boundary.
 */
export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return devSessionFromCookie(store.get(DEV_ROLE_COOKIE)?.value);
}
