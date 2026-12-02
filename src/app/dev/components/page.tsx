import type { Metadata } from 'next';
import { PublicShell } from '@/components/shell';
import { Gallery } from './_demo/Gallery';

export const metadata: Metadata = { title: 'Component showcase' };

export default function ComponentsPage() {
  return (
    <PublicShell>
      <Gallery />
    </PublicShell>
  );
}
