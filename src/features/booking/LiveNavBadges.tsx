'use client';

import type { ReactNode } from 'react';
import type { Role } from '@/contract';
import { NavBadgesProvider } from '@/components/shell';
import { useNavBadgeCounts } from './hooks';

/** Feeds the navigation of the shell below it with live booking counts for `role`. */
export function LiveNavBadges({ role, children }: { role: Role; children: ReactNode }) {
  return <NavBadgesProvider badges={useNavBadgeCounts(role)}>{children}</NavBadgesProvider>;
}
