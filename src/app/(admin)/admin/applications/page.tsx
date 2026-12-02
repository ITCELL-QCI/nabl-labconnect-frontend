import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Lab applications' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Lab applications"
      phase="F2"
    >
      Review each application with its uploaded PDF, then approve or reject it.
    </PlaceholderPage>
  );
}
