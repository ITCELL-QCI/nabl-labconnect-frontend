import type { Metadata } from 'next';
import { OverviewView } from '@/features/admin/OverviewView';

export const metadata: Metadata = { title: 'Operations overview' };

export default function Page() {
  return <OverviewView />;
}
