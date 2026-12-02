import { Suspense, type ReactNode } from 'react';
import type { Role } from '@/contract';
import { getSession } from '@/lib/session';
import { AppShell, PublicShell } from './AppShell';
import { TopBar, TopBarUserInfo } from './TopBar';

async function SessionUserInfo({ role }: { role: Role }) {
  const session = await getSession();
  if (!session || session.role !== role) return null;
  return <TopBarUserInfo role={role} user={session} />;
}

/**
 * Shell for a route group that belongs to one role. The role is fixed by the route (and enforced by
 * the proxy), so the shell is static; only the user's name streams in from the session.
 */
export function RoleShell({ role, children }: { role: Role; children: ReactNode }) {
  return (
    <AppShell
      role={role}
      userSlot={
        <Suspense fallback={null}>
          <SessionUserInfo role={role} />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}

async function ShellForSession({ children }: { children: ReactNode }) {
  const session = await getSession();
  if (!session) return <PublicShell>{children}</PublicShell>;
  return (
    <AppShell role={session.role} userSlot={<TopBarUserInfo role={session.role} user={session} />}>
      {children}
    </AppShell>
  );
}

/**
 * Shell for pages every role shares (booking detail, verify): the signed-in user's own navigation,
 * or the public bar when nobody is signed in. The whole shell waits for the session.
 */
export function SessionShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<TopBar hideSignIn />}>
      <ShellForSession>{children}</ShellForSession>
    </Suspense>
  );
}
