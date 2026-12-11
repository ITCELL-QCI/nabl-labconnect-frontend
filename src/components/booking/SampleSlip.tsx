import type { ReactNode } from 'react';
import { KeyValue } from '@/components/ui';
import { cx } from '@/lib/cx';

export interface SampleSlipProps {
  /** Booking code, e.g. LS-24803. Without `sampleRef` the slip shows the reference LS-24803-S2. */
  bookingCode: string;
  /** The sample reference from the API (`LS-24803-S2`); built from the code and index when left out. */
  sampleRef?: string;
  /** 1-based position of this sample. */
  index: number;
  count: number;
  /** The sample's name with its grade, e.g. "TMT bars, Fe 500D". */
  item: string;
  /** As the buyer typed it, e.g. "3 pieces × 600 mm"; left out when not given. */
  quantity?: string | null;
  tests: readonly string[];
  deliverTo: { name: string; address: string; hours: string };
  hazard: string;
  className?: string;
}

/** One printable slip to attach to a sample container. No QR code: the reference is read by people. */
export function SampleSlip({ bookingCode, sampleRef, index, count, item, quantity, tests, deliverTo, hazard, className }: SampleSlipProps) {
  return (
    <div className={cx('slip mb-3 break-inside-avoid rounded-[10px] border-[1.5px] border-dashed border-muted px-4 py-[14px]', className)}>
      <div className="flex flex-wrap items-center justify-between gap-[10px]">
        <span className="text-[13px] text-muted">Lab Connect sample slip</span>
        <span className="text-[13px]">
          {index} of {count}
        </span>
      </div>
      <div className="text-[22px] font-bold tracking-[.01em]">
        {sampleRef ?? `${bookingCode}-S${index}`}
      </div>
      <KeyValue
        small
        className="mt-2"
        items={[
          { label: 'Sample', value: <b>{item}</b> },
          quantity ? { label: 'Quantity', value: quantity } : null,
          { label: 'Tests', value: tests.join('; ') },
          {
            label: 'Deliver to',
            value: (
              <>
                {deliverTo.name}, {deliverTo.address}
                <br />
                {deliverTo.hours}
              </>
            ),
          },
          { label: 'Hazard', value: hazard },
        ]}
      />
    </div>
  );
}

/** Wraps the slips to print. Only this area appears on paper (see the print rules in globals.css). */
export function SampleSlipSheet({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx('printable', className)}>{children}</div>;
}
