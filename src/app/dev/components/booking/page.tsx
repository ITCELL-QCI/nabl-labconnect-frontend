import type { Metadata } from 'next';
import { BookingDetailDemo } from '../_demo/BookingDetailDemo';
import { DemoShell } from '../_demo/DemoShell';

export const metadata: Metadata = { title: 'Showcase: booking detail' };

export default function Page() {
  return (
    <DemoShell>
      <BookingDetailDemo />
    </DemoShell>
  );
}
