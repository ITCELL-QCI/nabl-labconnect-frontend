import Link from 'next/link';
import type { ReactNode } from 'react';
import type { BookingStatus, Role } from '@/contract';
import { Chip } from '@/components/ui';
import { plural } from '@/lib/format';
import { MiniTrack } from './ProgressTrack';
import { StatusChip } from './StatusChip';

export interface BookingRowProps {
  href: string;
  /** Booking code, e.g. LS-24801. */
  code: string;
  /** The samples in a few words, e.g. "TMT bars, 16 mm + 1 more". */
  samples: string;
  sampleCount: number;
  /** Short test names. */
  tests: readonly string[];
  /** The other side: lab name for a buyer, buyer organisation for a lab. Admins pass both lines. */
  parties: readonly string[];
  /** What happens next, e.g. "Pay by 3 Dec, 5:00 am". */
  nextLine: ReactNode;
  status: BookingStatus;
  /** For an exit status: the status the booking held just before it ended. */
  exitedFrom?: BookingStatus | null;
  /** The stage index the API sent (`progress.step`). */
  step?: number;
  viewer?: Role;
  flagged?: boolean;
}

/** One booking in a list. The whole row is a link to the booking. */
export function BookingRow({
  href,
  code,
  samples,
  sampleCount,
  tests,
  parties,
  nextLine,
  status,
  exitedFrom,
  step,
  viewer,
  flagged,
}: BookingRowProps) {
  return (
    <Link
      href={href}
      className="grid w-full grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] items-center gap-x-[18px] gap-y-[6px] border-b border-line px-[18px] py-[14px] text-left text-ink no-underline last:border-b-0 hover:bg-surface-2 max-[700px]:grid-cols-[minmax(0,1fr)]"
    >
      <div>
        <div className="font-semibold">
          {code} <span className="font-normal text-muted">· {samples}</span>
        </div>
        <div className="text-[13px] text-muted">
          {plural(sampleCount, 'sample')} · {tests.join(', ')}
        </div>
      </div>
      <div className="text-[13px] text-muted">
        {parties.map((party) => (
          <div key={party}>{party}</div>
        ))}
        <div>{nextLine}</div>
      </div>
      <div className="flex flex-col items-end gap-[6px] max-[700px]:flex-row max-[700px]:flex-wrap max-[700px]:items-start">
        <StatusChip status={status} viewer={viewer} />
        {flagged ? <Chip tone="bad">Flagged</Chip> : null}
        <MiniTrack status={status} exitedFrom={exitedFrom} step={step} />
      </div>
    </Link>
  );
}
