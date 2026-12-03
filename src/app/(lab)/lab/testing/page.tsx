import type { Metadata } from 'next';
import { TestingView } from '@/features/reports/TestingView';

export const metadata: Metadata = { title: 'Testing' };

export default function Page() {
  return <TestingView />;
}
