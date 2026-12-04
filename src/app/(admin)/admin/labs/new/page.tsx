import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { CreateLabForm } from '@/features/admin-labs/CreateLabForm';

export const metadata: Metadata = { title: 'Create lab' };

/** The admin adds a lab directly, without an application; its user is emailed a link to sign in. */
export default function Page() {
  return (
    <>
      <PageHeader
        title="Create lab"
        sub="Add a lab without an application, for example one you have already checked offline. The contact person gets an onboarding email with a link to sign in, and then completes the lab’s profile."
      />
      <CreateLabForm />
    </>
  );
}
