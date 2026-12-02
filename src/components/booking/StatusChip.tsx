import type { BookingStatus, Role } from '@/contract';
import { Chip } from '@/components/ui';
import { BOOKING_STATUS_META, statusLabel } from './status';

export interface StatusChipProps {
  status: BookingStatus;
  /** Who is looking; changes the wording of a few statuses. */
  viewer?: Role;
  className?: string;
}

export function StatusChip({ status, viewer, className }: StatusChipProps) {
  return (
    <Chip tone={BOOKING_STATUS_META[status].tone} className={className}>
      {statusLabel(status, viewer)}
    </Chip>
  );
}
