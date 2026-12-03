import type { ReactNode } from 'react';
import type { BookingStatus, Role } from '@/contract';
import { Chip } from '@/components/ui';
import { StatusChip } from './StatusChip';

export interface BookingHeaderProps {
  /** Booking code, e.g. LS-24801. */
  code: string;
  status: BookingStatus;
  viewer?: Role;
  /** Wording of each flag set on the booking ("Sample not received"). */
  flags?: readonly string[];
  /** The line under the code: item, batch and the two parties. */
  children?: ReactNode;
}

/** The top of the booking page: code, status chip, flags and a one-line summary. */
export function BookingHeader({ code, status, viewer, flags = [], children }: BookingHeaderProps) {
  return (
    <>
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-[10px]">
        <h1>{code}</h1>
        <StatusChip status={status} viewer={viewer} />
        {flags.map((flag) => (
          <Chip key={flag} tone="bad">
            {flag}
          </Chip>
        ))}
      </div>
      {children ? <p className="mt-1 text-muted">{children}</p> : null}
    </>
  );
}
