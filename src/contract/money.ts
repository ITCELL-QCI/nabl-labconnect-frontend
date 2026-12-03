// GENERATED FILE. Do not edit.
// Source: nabl-labconnect-backend/src/contract. Change it there, then run `pnpm contract:sync`.

/**
 * Money rules of PLAN A5 as pure functions.
 *
 * Units: every amount is an integer number of paise; every rate is an integer
 * number of basis points (1800 = 18%). No floating-point money anywhere.
 *
 * The one rounding rule: each time a rate is applied to an amount, the result is
 * rounded to the nearest paisa, with an exact half rounded up (`applyRate`).
 * Everything else is addition and subtraction of already-rounded amounts, so the
 * parts always add up exactly: `total = tests + gst + fee + feeGst`,
 * `labNet + platformRevenue + feeGst = total`, `refund + feeWithheld = total`.
 *
 * Formatting (rupee sign, digit grouping) is the UI's job and is not done here.
 */
import { z } from 'zod';
import type { RefundTrigger } from './enums';

export const BPS_DENOMINATOR = 10000;

/** The five configurable rates, copied onto a booking at request time (`bookings.fee_rates`). */
export const feeRatesSchema = z.object({
  gstRateBps: z.int().min(0).max(BPS_DENOMINATOR),
  platformFeeRateBps: z.int().min(0).max(BPS_DENOMINATOR),
  commissionRateBps: z.int().min(0).max(BPS_DENOMINATOR),
  cancellationFeeRateBps: z.int().min(0).max(BPS_DENOMINATOR),
  intakeHandlingFeeRateBps: z.int().min(0).max(BPS_DENOMINATOR),
});
export type FeeRates = z.infer<typeof feeRatesSchema>;

/** The rates `computeAmounts` needs. A full `FeeRates` is accepted. */
export type AmountRates = Pick<FeeRates, 'gstRateBps' | 'platformFeeRateBps' | 'commissionRateBps'>;
/** The rates `computeRefund` needs. A full `FeeRates` is accepted. */
export type RefundRates = Pick<FeeRates, 'cancellationFeeRateBps' | 'intakeHandlingFeeRateBps'>;

export interface ComputeAmountsInput {
  /** Per-sample price of each chosen test. A "price on request" test counts as 0. */
  linePricesPaise: readonly number[];
  /** Number of identical samples; every test runs on every sample. */
  sampleCount: number;
  /** The lab's counter adjustment for the whole booking; may be negative. 0 without a counter. */
  priceAdjustmentPaise: number;
  rates: AmountRates;
}

export interface Amounts {
  /** Sum of the line prices: the price of all tests on one sample. */
  unitSumPaise: number;
  /** `unitSum × sampleCount + priceAdjustment`. The base of every rate. */
  testsPaise: number;
  /** GST on the tests. */
  gstPaise: number;
  /** Platform fee charged to the buyer on top of the tests. */
  platformFeePaise: number;
  /** GST on the platform fee. */
  platformFeeGstPaise: number;
  /** What the buyer pays: tests + gst + fee + feeGst. */
  totalPaise: number;
  /** Commission deducted from the lab. */
  commissionPaise: number;
  /** The lab's share: tests + gst − commission. Credited to `lab_pending` at payment. */
  labNetPaise: number;
  /** fee + commission. Credited to the `platform` account at payment. */
  platformRevenuePaise: number;
}

function assertInt(name: string, value: number): void {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${name} must be a safe integer, got ${String(value)}`);
  }
}

function assertRate(name: string, value: number): void {
  assertInt(name, value);
  if (value < 0 || value > BPS_DENOMINATOR) {
    throw new RangeError(`${name} must be between 0 and ${BPS_DENOMINATOR} basis points, got ${value}`);
  }
}

/**
 * `amount × rate`, rounded to the nearest paisa with an exact half rounded up.
 * `amountPaise` must be a non-negative integer and `rateBps` between 0 and 10000.
 */
export function applyRate(amountPaise: number, rateBps: number): number {
  assertInt('amountPaise', amountPaise);
  if (amountPaise < 0) throw new RangeError(`amountPaise must not be negative, got ${amountPaise}`);
  assertRate('rateBps', rateBps);
  const product = amountPaise * rateBps;
  assertInt('amountPaise × rateBps', product);
  return Math.floor((product + BPS_DENOMINATOR / 2) / BPS_DENOMINATOR);
}

/**
 * PLAN A5 amounts. Called once at request time and again only when a counter is
 * accepted. Throws `RangeError` on non-integer input, an empty line list, a
 * sample count below 1, or an adjustment that would make the tests amount negative.
 */
export function computeAmounts(input: ComputeAmountsInput): Amounts {
  const { linePricesPaise, sampleCount, priceAdjustmentPaise, rates } = input;
  if (linePricesPaise.length === 0) throw new RangeError('A booking needs at least one line');
  let unitSumPaise = 0;
  linePricesPaise.forEach((price, i) => {
    assertInt(`linePricesPaise[${i}]`, price);
    if (price < 0) throw new RangeError(`linePricesPaise[${i}] must not be negative, got ${price}`);
    unitSumPaise += price;
  });
  assertInt('sampleCount', sampleCount);
  if (sampleCount < 1) throw new RangeError(`sampleCount must be at least 1, got ${sampleCount}`);
  assertInt('priceAdjustmentPaise', priceAdjustmentPaise);

  const testsPaise = unitSumPaise * sampleCount + priceAdjustmentPaise;
  assertInt('testsPaise', testsPaise);
  if (testsPaise < 0) {
    throw new RangeError(`priceAdjustmentPaise ${priceAdjustmentPaise} makes the tests amount negative`);
  }

  const gstPaise = applyRate(testsPaise, rates.gstRateBps);
  const platformFeePaise = applyRate(testsPaise, rates.platformFeeRateBps);
  const platformFeeGstPaise = applyRate(platformFeePaise, rates.gstRateBps);
  const commissionPaise = applyRate(testsPaise, rates.commissionRateBps);

  return {
    unitSumPaise,
    testsPaise,
    gstPaise,
    platformFeePaise,
    platformFeeGstPaise,
    totalPaise: testsPaise + gstPaise + platformFeePaise + platformFeeGstPaise,
    commissionPaise,
    labNetPaise: testsPaise + gstPaise - commissionPaise,
    platformRevenuePaise: platformFeePaise + commissionPaise,
  };
}

export interface RefundResult {
  trigger: RefundTrigger;
  /** Returned to the buyer. */
  refundPaise: number;
  /** Kept by the platform. `refundPaise + feeWithheldPaise` is always the total paid. */
  feeWithheldPaise: number;
  /** The rate applied to the total to get `feeWithheldPaise`; 0 for a full refund. */
  feeRateBps: number;
}

/**
 * PLAN A5 refund table. The fee is a share of the total the buyer paid.
 *
 * | Trigger           | Refund                              |
 * |-------------------|-------------------------------------|
 * | `buyer_cancel`    | total − cancellation fee            |
 * | `lab_cancel`      | full                                |
 * | `intake_rejected` | total − intake handling fee         |
 * | `admin_cancel`    | full                                |
 * | `unapplied_payment` | full (a payment the booking could not take) |
 */
export function computeRefund(
  trigger: RefundTrigger,
  amounts: Pick<Amounts, 'totalPaise'>,
  rates: RefundRates,
): RefundResult {
  const feeRateBps = refundFeeRateBps(trigger, rates);
  const feeWithheldPaise = applyRate(amounts.totalPaise, feeRateBps);
  return {
    trigger,
    refundPaise: amounts.totalPaise - feeWithheldPaise,
    feeWithheldPaise,
    feeRateBps,
  };
}

/** The fee rate a refund trigger withholds: 0 when the refund is full. */
export function refundFeeRateBps(trigger: RefundTrigger, rates: RefundRates): number {
  switch (trigger) {
    case 'buyer_cancel':
      return rates.cancellationFeeRateBps;
    case 'intake_rejected':
      return rates.intakeHandlingFeeRateBps;
    case 'lab_cancel':
    case 'admin_cancel':
    case 'unapplied_payment':
      return 0;
  }
}
