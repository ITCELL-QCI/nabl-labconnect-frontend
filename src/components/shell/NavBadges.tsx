'use client';

import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import type { Role } from '@/contract';
import type { NavBadges } from './nav';

const NavBadgesContext = createContext<NavBadges | null>(null);

/** Hands live counts to the navigation below it. A feature fetches them; the shell only shows them. */
export function NavBadgesProvider({ badges, children }: { badges: NavBadges; children: ReactNode }) {
  return <NavBadgesContext.Provider value={badges}>{children}</NavBadgesContext.Provider>;
}

/** The counts from the nearest provider, or null when there is none. */
export function useNavBadges(): NavBadges | null {
  return useContext(NavBadgesContext);
}

/** A component that wraps the shell in a <NavBadgesProvider> for one role. */
export type NavBadgesSource = ComponentType<{ role: Role; children: ReactNode }>;
