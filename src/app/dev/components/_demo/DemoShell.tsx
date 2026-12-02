import type { ReactNode } from 'react';
import { AppShell, TopBarUserInfo } from '@/components/shell';
import { ButtonLink } from '@/components/ui';
import { NOTIFICATIONS } from './seed';

/** The buyer's app shell with demo badges and notifications, for comparing whole screens with the prototype. */
export function DemoShell({ children }: { children: ReactNode }) {
  return (
    <AppShell
      role="buyer"
      userSlot={<TopBarUserInfo role="buyer" user={{ name: 'Ramesh Kulkarni', orgName: 'Apex Auto Components' }} />}
      badges={{ '/bookings': 3 }}
      notifications={NOTIFICATIONS}
    >
      {children}
      <p className="mt-7 text-[12px] text-muted">
        Showcase page with demo data.{' '}
        <ButtonLink href="/dev/components" variant="link" size="sm" className="text-[12px]">
          Back to all components
        </ButtonLink>
      </p>
    </AppShell>
  );
}
