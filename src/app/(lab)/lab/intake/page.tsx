import type { Metadata } from 'next';
import { IntakeView } from '@/features/intake/IntakeView';

export const metadata: Metadata = { title: 'Sample intake' };

export default function Page() {
  return <IntakeView />;
}
