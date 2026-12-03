import type { Metadata } from 'next';
import { LabRequests } from '@/features/booking/LabRequests';

export const metadata: Metadata = { title: 'Booking requests' };

export default function Page() {
  return <LabRequests />;
}
