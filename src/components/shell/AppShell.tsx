import { Fragment, Suspense, type ReactNode } from 'react';
import type { Role } from '@/contract';
import type { NavBadgesSource } from './NavBadges';
import type { NotificationItem } from './NotificationsButton';
import { NotificationBanner } from './NotificationBanner';
import { SideNav, SideNavView } from './SideNav';
import { TabBar, TabBarView } from './TabBar';
import { TopBar } from './TopBar';
import type { NavBadges } from './nav';

export interface AppShellProps {
  role: Role;
  /** The user block for the top bar, usually <TopBarUserInfo>. */
  userSlot?: ReactNode;
  /** Counts next to navigation items, keyed by href. */
  badges?: NavBadges;
  /** Fetches live counts for the navigation (used when `badges` is not given). */
  badgesSource?: NavBadgesSource;
  notifications?: readonly NotificationItem[];
  children: ReactNode;
}

/**
 * The signed-in layout: brand top bar, side navigation on desktop, tab bar on phones (below 880px).
 * The navigation reads the current path, which is unknown while a page with a dynamic segment is
 * prerendered, so each is wrapped in <Suspense> with an un-highlighted copy as the fallback.
 */
export function AppShell({ role, userSlot, badges, badgesSource: Source, notifications, children }: AppShellProps) {
  const body = (
    <>
      <TopBar role={role} userSlot={userSlot} notifications={notifications} />
      <NotificationBanner />
      <div className="grid grid-cols-[236px_minmax(0,1fr)] items-start max-[880px]:grid-cols-[minmax(0,1fr)]">
        <Suspense fallback={<SideNavView role={role} badges={badges} pathname={null} className="max-[880px]:hidden" />}>
          <SideNav role={role} badges={badges} className="max-[880px]:hidden" />
        </Suspense>
        <main
          id="main"
          className="max-w-[1120px] min-w-0 px-[clamp(14px,3vw,36px)] pt-[26px] pb-14 max-[880px]:pb-[calc(96px+env(safe-area-inset-bottom,0px))]"
        >
          {children}
        </main>
      </div>
      <Suspense fallback={<TabBarView role={role} badges={badges} pathname={null} />}>
        <TabBar role={role} badges={badges} />
      </Suspense>
    </>
  );
  return Source ? <Source role={role}>{body}</Source> : <Fragment>{body}</Fragment>;
}

/** Layout for pages anyone can open: the public top bar and a centred column. */
export function PublicShell({ children, hideSignIn }: { children: ReactNode; hideSignIn?: boolean }) {
  return (
    <>
      <TopBar hideSignIn={hideSignIn} />
      <main id="main" className="mx-auto max-w-[1120px] min-w-0 px-[clamp(14px,3vw,36px)] pt-[26px] pb-14">
        {children}
      </main>
    </>
  );
}
