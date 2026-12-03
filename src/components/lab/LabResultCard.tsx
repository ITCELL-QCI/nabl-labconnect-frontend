import type { ReactNode } from 'react';
import { formatINR } from '@/lib/format';

export interface LabResultTest {
  id: string;
  parameter: string;
  product: string;
  method: string;
  /** Per sample; null is "price on request". */
  pricePaise: number | null;
  tatDays: number;
}

export interface LabResultCardProps {
  name: string;
  /** Where the lab is, e.g. "Naroda GIDC, Ahmedabad". */
  place: string;
  /** Whole kilometres from the buyer's site; null when unknown. */
  distanceKm: number | null;
  /** Shown only when the lab has ratings. */
  rating?: { average: number; count: number } | null;
  /** The accreditation chip, usually <CertChip>. */
  cert: ReactNode;
  /** Lowest matching price; null when every matching test is on request. */
  fromPricePaise: number | null;
  /** The first matching tests (up to three are shown by the search). */
  tests: readonly LabResultTest[];
  /** How many of the lab's tests match in all. */
  matchingTestCount: number;
  /** The button that opens the lab page. */
  action: ReactNode;
}

/** One lab in the search results: header, "from" price, and its matching tests. */
export function LabResultCard({
  name,
  place,
  distanceKm,
  rating,
  cert,
  fromPricePaise,
  tests,
  matchingTestCount,
  action,
}: LabResultCardProps) {
  const more = matchingTestCount - tests.length;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-[18px] gap-y-[6px] border-b border-line p-[18px] last:border-b-0 max-[600px]:grid-cols-[minmax(0,1fr)]">
      <div className="min-w-0">
        <h3 className="text-[16px]">{name}</h3>
        <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-muted">
          <span>
            {place}
            {distanceKm === null ? null : ` · ${distanceKm.toLocaleString('en-IN')} km`}
          </span>
          {rating && rating.count > 0 ? (
            <>
              <span className="font-semibold text-gold">★ {rating.average.toFixed(1)}</span>
              <span>({rating.count})</span>
            </>
          ) : null}
          {cert}
        </div>
      </div>
      <div className="flex flex-col items-end gap-2 text-right max-[600px]:row-start-3 max-[600px]:items-stretch max-[600px]:text-left">
        {fromPricePaise === null ? (
          <span className="text-[13px] text-muted">Price on request</span>
        ) : (
          <div>
            <span className="text-[13px] text-muted">from</span>{' '}
            <span className="font-semibold whitespace-nowrap">{formatINR(fromPricePaise)}</span>
          </div>
        )}
        {action}
      </div>
      <div className="col-span-full mt-[6px] grid gap-1 text-[14px]">
        {tests.map((test) => (
          <div key={test.id} className="flex justify-between gap-3 border-t border-dashed border-line pt-[6px]">
            <span className="min-w-0">
              {test.parameter}{' '}
              <span className="text-[13px] text-muted">
                · {test.product} · {test.method}
              </span>
            </span>
            <span className="text-[13px] whitespace-nowrap">
              {test.pricePaise === null ? 'On request' : formatINR(test.pricePaise)} · {test.tatDays} d
            </span>
          </div>
        ))}
        {more > 0 ? <span className="text-[13px] text-muted">+{more} more matching tests</span> : null}
      </div>
    </div>
  );
}
