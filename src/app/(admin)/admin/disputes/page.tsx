import type { Metadata } from 'next';
import { PlaceholderPage } from '@/components/shell';

export const metadata: Metadata = { title: 'Disputes' };

export default function Page() {
  return (
    <PlaceholderPage
      title="Disputes"
      phase="F7"
    >
      Open disputes; close each with a note.
    </PlaceholderPage>
  );
}
