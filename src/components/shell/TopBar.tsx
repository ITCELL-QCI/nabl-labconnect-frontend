import type { ReactNode } from 'react';
import type { Role } from '@/contract';
import { ButtonLink } from '@/components/ui';
import { LOGIN_PATH, ROLE_HOME } from '@/lib/routes';
import { Brand } from './Brand';
import { NotificationsButton, type NotificationItem } from './NotificationsButton';
import { SignOutButton } from './SignOutButton';
import { ThemeSwitch } from './ThemeSwitch';
import { ROLE_LABEL } from './nav';

export interface TopBarUser {
  name: string;
  /** Organisation or lab name. */
  orgName: string;
}

/** Name and role next to the brand. Hidden on phones, as in the prototype. */
export function TopBarUserInfo({ role, user }: { role: Role; user: TopBarUser }) {
  return (
    <div className="ml-2 flex min-w-0 flex-col border-l border-white/30 pl-3 leading-[1.2] max-[720px]:hidden">
      <b className="truncate text-[14px] font-semibold">{user.name}</b>
      <span className="truncate text-[12px] text-white/[.78]">
        {ROLE_LABEL[role]} · {user.orgName}
      </span>
    </div>
  );
}

export interface TopBarProps {
  /** Signed-in role. Omit for the public bar (brand, theme switch, Sign in). */
  role?: Role;
  /** The user block, usually <TopBarUserInfo>. A slot so it can stream in separately. */
  userSlot?: ReactNode;
  notifications?: readonly NotificationItem[];
  /** Hides the "Sign in" button on the public bar (used on the login page itself). */
  hideSignIn?: boolean;
}

const BAR =
  'sticky top-[env(safe-area-inset-top,0px)] z-20 flex min-h-[58px] items-center gap-[10px] bg-brand px-[clamp(12px,2.5vw,24px)] py-2 text-white';

export function TopBar({ role, userSlot, notifications, hideSignIn }: TopBarProps) {
  if (!role) {
    return (
      <header className={BAR}>
        <Brand href="/" />
        <span className="flex-1" />
        <ThemeSwitch onBrand />
        {hideSignIn ? null : (
          <ButtonLink href={LOGIN_PATH} variant="onBrand" size="sm">
            Sign in
          </ButtonLink>
        )}
      </header>
    );
  }
  return (
    <header className={BAR}>
      <Brand href={ROLE_HOME[role]} />
      {userSlot}
      <span className="flex-1" />
      <NotificationsButton notifications={notifications} />
      <ThemeSwitch onBrand />
      <SignOutButton />
    </header>
  );
}
