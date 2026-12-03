'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { Role } from '@/contract';
import { Icon } from '@/components/ui';
import { cx } from '@/lib/cx';
import { useNavBadges } from './NavBadges';
import { NAV, VERIFY_ITEM, activeHref, type NavBadges, type NavItem } from './nav';

export interface SideNavProps {
  role: Role;
  badges?: NavBadges;
  className?: string;
}

function NavLink({ item, on, badge }: { item: NavItem; on: boolean; badge?: number }) {
  return (
    <Link
      href={item.href}
      aria-current={on ? 'page' : undefined}
      className={cx(
        'flex w-full items-center gap-[10px] rounded-lg px-3 py-[9px] text-left font-medium no-underline hover:bg-surface hover:text-ink',
        on ? 'bg-surface text-ink shadow-[inset_3px_0_0_var(--accent)]' : 'text-muted',
      )}
    >
      <Icon name={item.icon} />
      {item.label}
      {badge ? (
        <span className="ml-auto rounded-[10px] bg-accent-soft px-2 text-[12px] font-semibold text-accent">{badge}</span>
      ) : null}
    </Link>
  );
}

/** The navigation itself, for a known path. Rendered with `pathname={null}` while the path is not known yet. */
export function SideNavView({ role, badges = {}, className, pathname }: SideNavProps & { pathname: string | null }) {
  const items = NAV[role];
  const active = activeHref(pathname, [...items, VERIFY_ITEM]);
  return (
    <nav
      aria-label="Main"
      className={cx(
        'sticky top-[calc(58px+env(safe-area-inset-top,0px))] flex flex-col gap-[2px] px-3 py-[18px]',
        className,
      )}
    >
      {items.map((item) => (
        <NavLink key={item.href} item={item} on={active === item.href} badge={badges[item.href]} />
      ))}
      <div className="mx-2 my-3 h-px bg-line" />
      <NavLink item={VERIFY_ITEM} on={active === VERIFY_ITEM.href} />
    </nav>
  );
}

/** Desktop side navigation for a role, highlighting the current page. */
export function SideNav(props: SideNavProps) {
  const pathname = usePathname();
  const live = useNavBadges();
  return <SideNavView {...props} badges={props.badges ?? live ?? undefined} pathname={pathname} />;
}
