'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import type { Role } from '@/contract';
import { Icon, Modal } from '@/components/ui';
import { cx } from '@/lib/cx';
import { useNavBadges } from './NavBadges';
import { NAV, VERIFY_ITEM, activeHref, type NavBadges, type NavItem } from './nav';

/** Most tabs that fit a phone with readable labels. Longer menus show four and a "More" tab. */
const MAX_TABS = 5;

export interface TabBarProps {
  role: Role;
  badges?: NavBadges;
  className?: string;
}

const TAB =
  'relative flex flex-1 flex-col items-center gap-[2px] px-[2px] py-1 text-center text-[11px] leading-[1.2] font-medium no-underline';

function Dot() {
  return <span className="absolute top-0 right-[calc(50%-18px)] h-2 w-2 rounded-full bg-bad" />;
}

export function TabBarView({ role, badges = {}, className, pathname }: TabBarProps & { pathname: string | null }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const all: readonly NavItem[] = [...NAV[role], VERIFY_ITEM];
  const overflow = all.length > MAX_TABS;
  const tabs = overflow ? all.slice(0, MAX_TABS - 1) : all;
  const rest = overflow ? all.slice(MAX_TABS - 1) : [];
  const active = activeHref(pathname, all);
  const restActive = rest.some((item) => item.href === active);
  const restBadged = rest.some((item) => badges[item.href]);

  return (
    <nav
      aria-label="Main"
      className={cx(
        'fixed inset-x-0 bottom-0 z-20 hidden border-t border-line bg-surface px-1 pt-[6px] pb-[calc(6px+env(safe-area-inset-bottom,0px))] max-[880px]:flex',
        className,
      )}
    >
      {tabs.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active === item.href ? 'page' : undefined}
          className={cx(TAB, active === item.href ? 'text-accent' : 'text-muted')}
        >
          <Icon name={item.icon} size={22} />
          {item.tabLabel ?? item.label}
          {badges[item.href] ? (
            <>
              <Dot />
              <span className="sr-only">, {badges[item.href]} waiting</span>
            </>
          ) : null}
        </Link>
      ))}
      {overflow ? (
        <>
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
            className={cx(TAB, 'border-0 bg-transparent', restActive ? 'text-accent' : 'text-muted')}
          >
            <Icon name="more" size={22} />
            More
            {restBadged ? <Dot /> : null}
          </button>
          <Modal open={moreOpen} onClose={() => setMoreOpen(false)} title="More">
            <div className="flex flex-col gap-[2px]">
              {rest.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active === item.href ? 'page' : undefined}
                  onClick={() => setMoreOpen(false)}
                  className={cx(
                    'flex items-center gap-[10px] rounded-lg px-3 py-[11px] font-medium no-underline hover:bg-surface-2',
                    active === item.href ? 'bg-accent-soft text-accent' : 'text-ink',
                  )}
                >
                  <Icon name={item.icon} />
                  {item.label}
                  {badges[item.href] ? (
                    <span className="ml-auto rounded-[10px] bg-accent-soft px-2 text-[12px] font-semibold text-accent">
                      {badges[item.href]}
                    </span>
                  ) : null}
                </Link>
              ))}
            </div>
          </Modal>
        </>
      ) : null}
    </nav>
  );
}

/** Phone navigation, fixed to the bottom edge. Hidden above 880px, where the side navigation shows. */
export function TabBar(props: TabBarProps) {
  const pathname = usePathname();
  const live = useNavBadges();
  return <TabBarView {...props} badges={props.badges ?? live ?? undefined} pathname={pathname} />;
}
