/** The live estimate on the booking form: the contract's `computeAmounts` fed from what the buyer has chosen. */
import {
  DEFAULT_SETTINGS,
  MAX_SAMPLES_PER_BOOKING,
  computeAmounts,
  type AmountRates,
  type Amounts,
} from '@/contract';

/**
 * The rates the estimate uses.
 *
 * The contract has no endpoint a buyer may call to read the platform's current rates
 * (`GET /admin/settings` is admin only), so this returns the contract's `DEFAULT_SETTINGS`.
 * If the admin changes a rate the estimate drifts until such an endpoint exists; the booking
 * itself always carries the real amounts, computed by the API when the request is sent.
 * This function is the single place to switch to the real source.
 */
export function standardFeeRates(): AmountRates {
  return {
    gstRateBps: DEFAULT_SETTINGS.gst_rate_bps,
    platformFeeRateBps: DEFAULT_SETTINGS.platform_fee_rate_bps,
    commissionRateBps: DEFAULT_SETTINGS.commission_rate_bps,
  };
}

/** The number of samples typed into the form, kept between 1 and the contract's limit (1 while unreadable). */
export function readSampleCount(text: string | number | null | undefined): number {
  const value = typeof text === 'number' ? text : /^\s*\d+\s*$/.test(text ?? '') ? Number(text) : Number.NaN;
  if (!Number.isFinite(value)) return 1;
  return Math.max(1, Math.min(MAX_SAMPLES_PER_BOOKING, Math.trunc(value)));
}

export interface Estimate {
  sampleCount: number;
  amounts: Amounts;
  rates: AmountRates;
  /** Tests whose price the lab sets in its reply. They count as 0 here, exactly as the API counts them. */
  unpricedCount: number;
}

/** Amounts for the chosen tests and sample count. A "price on request" test (`null`) counts as 0. */
export function estimateBooking(
  linePricesPaise: readonly (number | null)[],
  sampleCountText: string | number | null | undefined,
  rates: AmountRates = standardFeeRates(),
): Estimate {
  const sampleCount = readSampleCount(sampleCountText);
  return {
    sampleCount,
    rates,
    unpricedCount: linePricesPaise.filter((price) => price === null).length,
    amounts: computeAmounts({
      linePricesPaise: linePricesPaise.map((price) => price ?? 0),
      sampleCount,
      priceAdjustmentPaise: 0,
      rates,
    }),
  };
}
