import type { Metadata } from 'next';
import { PageHeader } from '@/components/ui';
import { SignUpForm } from '@/features/auth/SignUpForm';

export const metadata: Metadata = { title: 'Create a buyer account' };

export default function Page() {
  return (
    <>
      <PageHeader
        title="Create a buyer account"
        sub="For manufacturers who want to book tests. One account per organisation."
      />
      <SignUpForm />
    </>
  );
}
