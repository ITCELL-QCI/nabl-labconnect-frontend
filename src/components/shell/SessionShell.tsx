import { Suspense, type ReactNode } from 'react';
import type { Role } from '@/contract';
import { Loading } from '@/components/ui';
import { getSession, requireSession } from '@/lib/session';
import { SessionProvider } from '@/lib/session-context';
import { AppShell, PublicShell } from './AppShell';
import type { NavBadgesSource } from './NavBadges';
import { TopBar, TopBarUserInfo } from './TopBar';

async function SessionUserInfo({ role }: { role: Role }) {
  const session = await getSession();
  if (!session || session.role !== role) return null;
  return <TopBarUserInfo role={role} user={session} />;
}

/** Confirms the session with the API before the page renders; redirects when it is missing or of another role. */
async function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const session = await requireSession(role);
  return <SessionProvider session={session}>{children}</SessionProvider>;
}

/**
 * Shell for a route group that belongs to one role. The navigation is static (the role is fixed by the
 * route and pre-checked by the proxy); the user's name and the page itself wait for the API to confirm
 * the session. Both waits share one "current user" call.
 */
export function RoleShell({
  role,
  badgesSource,
  children,
}: {
  role: Role;
  badgesSource?: NavBadgesSource;
  children: ReactNode;
}) {
  return (
    <AppShell
      role={role}
      badgesSource={badgesSource}
      userSlot={
        <Suspense fallback={null}>
          <SessionUserInfo role={role} />
        </Suspense>
      }
    >
      <Suspense fallback={<Loading />}>
        <RoleGate role={role}>{children}</RoleGate>
      </Suspense>
    </AppShell>
  );
}

interface SessionShellProps {
  required?: boolean;
  badgesSource?: NavBadgesSource;
  children: ReactNode;
}

async function ShellForSession({ required, badgesSource, children }: SessionShellProps) {
  const session = required ? await requireSession() : await getSession();
  if (!session) return <PublicShell>{children}</PublicShell>;
  return (
    <AppShell
      role={session.role}
      badgesSource={badgesSource}
      userSlot={<TopBarUserInfo role={session.role} user={session} />}
    >
      <SessionProvider session={session}>{children}</SessionProvider>
    </AppShell>
  );
}

/**
 * Shell for pages every role shares (booking detail, verify): the signed-in user's own navigation,
 * or the public bar when nobody is signed in. With `required`, a visitor without a session is sent
 * to the login page instead. The whole shell waits for the session.
 */
export function SessionShell({ required, badgesSource, children }: SessionShellProps) {
  return (
    <Suspense fallback={<TopBar hideSignIn />}>
      <ShellForSession required={required} badgesSource={badgesSource}>
        {children}
      </ShellForSession>
    </Suspense>
  );
}
