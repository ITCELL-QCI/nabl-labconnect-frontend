import type { Metadata } from 'next';
import { AdminDisputesView } from '@/features/disputes/AdminDisputesView';

export const metadata: Metadata = { title: 'Disputes' };

export default function Page() {
  return <AdminDisputesView />;
}
