'use client';

import { createContext, useContext, type ReactNode } from 'react';
import type { Session } from './session';

const SessionContext = createContext<Session | null>(null);

/** Hands the session the server layout confirmed to the client components below it. */
export function SessionProvider({ session, children }: { session: Session; children: ReactNode }) {
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

/** The signed-in user, or null on a public page. */
export function useSession(): Session | null {
  return useContext(SessionContext);
}
