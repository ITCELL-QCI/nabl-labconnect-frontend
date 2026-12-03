'use client';

import type { ReactNode } from 'react';
import type { BookingListItem, Role } from '@/contract';
import { BookingRow } from '@/components/booking';
import { useNow } from '@/lib/use-now';
import { nextLine } from './next-action';

/**
 * Booking list items as rows, with the other party and the next step worded for `role`.
 * `lineOf` replaces the next-step line (the admin's exceptions show why each booking is one).
 */
export function BookingRows({
  items,
  role,
  lineOf,
}: {
  items: readonly BookingListItem[];
  role: Role;
  lineOf?: (item: BookingListItem) => ReactNode;
}) {
  const now = useNow();
  return (
    <>
      {items.map((item) => (
        <BookingRow
          key={item.id}
          href={`/bookings/${item.id}`}
          code={item.code}
          item={item.itemName}
          batch={item.batchNo}
          sampleCount={item.sampleCount}
          tests={item.lines.map((line) => line.parameter.split(',')[0])}
          parties={role === 'buyer' ? [item.lab.name] : role === 'lab' ? [item.buyer.orgName] : [item.lab.name, item.buyer.orgName]}
          nextLine={lineOf ? lineOf(item) : nextLine(item, role, now)}
          status={item.status}
          step={item.progress.step}
          viewer={role}
          flagged={item.flags.length > 0}
        />
      ))}
    </>
  );
}
