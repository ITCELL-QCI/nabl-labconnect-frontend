import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';
import { ButtonLink } from '@/components/ui';

export const metadata: Metadata = { title: 'Settings' };

export default function Page() {
  return (
    <>
      <PlaceholderPage title="Settings" phase="F8">
        Fee percentages, timers and the lab application PDF template.
      </PlaceholderPage>
      <p className="mt-4">
        <ButtonLink href="/admin/audit-log" variant="link">
          Open the audit log
        </ButtonLink>
      </p>
    </>
  );
}
