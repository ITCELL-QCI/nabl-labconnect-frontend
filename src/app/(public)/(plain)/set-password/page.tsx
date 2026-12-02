import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Loading, PageHeader } from '@/components/ui';
import { SetPasswordForm } from '@/features/auth/SetPasswordForm';

export const metadata: Metadata = { title: 'Set your password' };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Set your password"
        sub="Your lab has been approved on Lab Connect. Choose the password you will sign in with."
      />
      {/* The token is read from the address, which is only known at request time. */}
      <Suspense fallback={<Loading />}>
        <SetPasswordForm />
      </Suspense>
    </>
  );
}
