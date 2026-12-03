import type { Metadata } from 'next';
import { BuyerReports } from '@/features/reports/BuyerReports';

export const metadata: Metadata = { title: 'Reports' };

export default function Page() {
  return <BuyerReports />;
}
