/**
 * The lab's decision on a request, one sample at a time: accept or reject each sample, and type
 * the price of every "price on request" test of an accepted sample. The new total is worked out
 * with the contract's `computeAmounts` and the rates stored on the booking, so it equals what the
 * API will charge.
 */
import {
  acceptBookingBodySchema,
  computeAmounts,
  type BookingDetail,
  type RejectReason,
} from '@/contract';
import { contractResolver, rupeesToPaise, textOrNull } from '@/lib/forms';

/** What the inputs hold for one sample. Names match the request body. */
export interface AcceptSampleValues {
  sampleId: string;
  decision: 'accept' | 'reject';
  /** Empty until a reason is chosen. */
  reason: RejectReason | '';
  note: string;
  /** One entry per "price on request" test of the sample, the price as typed in rupees. */
  prices: { lineId: string; unitPricePaise: string }[];
}

export interface AcceptFormValues {
  samples: AcceptSampleValues[];
}

type DecidedBooking = Pick<BookingDetail, 'samples' | 'lines' | 'price'>;

/** The tests of one sample, in booking order. */
export function sampleLines<L extends { sampleId: string }>(lines: readonly L[], sampleId: string): L[] {
  return lines.filter((line) => line.sampleId === sampleId);
}

/** Every sample accepted, every price empty. */
export function acceptDefaults(booking: Pick<BookingDetail, 'samples' | 'lines'>): AcceptFormValues {
  return {
    samples: booking.samples.map((sample) => ({
      sampleId: sample.id,
      decision: 'accept',
      reason: '',
      note: '',
      prices: sampleLines(booking.lines, sample.id)
        .filter((line) => line.unitPricePaise === null)
        .map((line) => ({ lineId: line.id, unitPricePaise: '' })),
    })),
  };
}

export function toAcceptBody(values: AcceptFormValues) {
  return {
    samples: values.samples.map((sample) =>
      sample.decision === 'accept'
        ? {
            sampleId: sample.sampleId,
            decision: 'accept' as const,
            prices: sample.prices.map((price) => ({ lineId: price.lineId, unitPricePaise: rupeesToPaise(price.unitPricePaise) })),
          }
        : {
            sampleId: sample.sampleId,
            decision: 'reject' as const,
            reason: sample.reason || undefined,
            note: textOrNull(sample.note) ?? undefined,
            prices: [],
          },
    ),
  };
}

export const acceptResolver = contractResolver(acceptBookingBodySchema, toAcceptBody);

export interface AcceptPreview {
  acceptedCount: number;
  testsPaise: number;
  totalPaise: number;
  /** Present when the booking's price carries the commission rate (lab and admin). */
  labNetPaise?: number;
  /** A "price on request" test of an accepted sample has no valid price yet; it counts as 0. */
  missingPrice: boolean;
}

/** What the buyer will pay (and the lab will get) for the answers as they stand. */
export function acceptPreview(booking: DecidedBooking, values: AcceptFormValues): AcceptPreview {
  const rates = {
    gstRateBps: booking.price.gstRateBps,
    platformFeeRateBps: booking.price.platformFeeRateBps,
    commissionRateBps: booking.price.commissionRateBps ?? 0,
  };
  const preview: AcceptPreview = { acceptedCount: 0, testsPaise: 0, totalPaise: 0, missingPrice: false };
  let labNetPaise = 0;
  for (const sample of values.samples) {
    if (sample.decision !== 'accept') continue;
    const typed = new Map(sample.prices.map((price) => [price.lineId, rupeesToPaise(price.unitPricePaise)]));
    const prices = sampleLines(booking.lines, sample.sampleId).map((line) => {
      if (line.unitPricePaise !== null) return line.unitPricePaise;
      const price = typed.get(line.id);
      if (price === null || price === undefined || !Number.isSafeInteger(price)) {
        preview.missingPrice = true;
        return 0;
      }
      return price;
    });
    if (!prices.length) continue;
    const amounts = computeAmounts({ linePricesPaise: prices, sampleCount: 1, priceAdjustmentPaise: 0, rates });
    preview.acceptedCount += 1;
    preview.testsPaise += amounts.testsPaise;
    preview.totalPaise += amounts.totalPaise;
    labNetPaise += amounts.labNetPaise;
  }
  if (booking.price.commissionRateBps !== undefined) preview.labNetPaise = labNetPaise;
  return preview;
}
