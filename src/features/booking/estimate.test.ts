import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, MAX_SAMPLES_PER_BOOKING, computeAmounts } from '@/contract';
import { estimateBooking, readSampleCount, standardFeeRates } from './estimate';

describe('booking estimate', () => {
  it('takes its rates from the contract’s settings defaults', () => {
    expect(standardFeeRates()).toEqual({
      gstRateBps: DEFAULT_SETTINGS.gst_rate_bps,
      platformFeeRateBps: DEFAULT_SETTINGS.platform_fee_rate_bps,
      commissionRateBps: DEFAULT_SETTINGS.commission_rate_bps,
    });
  });

  it('is the contract’s computeAmounts for the chosen tests and samples', () => {
    const rates = { gstRateBps: 1800, platformFeeRateBps: 300, commissionRateBps: 800 };
    const estimate = estimateBooking([85000, 120000], '3', rates);
    expect(estimate.amounts).toEqual(
      computeAmounts({ linePricesPaise: [85000, 120000], sampleCount: 3, priceAdjustmentPaise: 0, rates }),
    );
    // (850 + 1200) × 3 = 6150; GST 1107; fee 184.50 + GST 33.21
    expect(estimate.amounts).toMatchObject({
      testsPaise: 615000,
      gstPaise: 110700,
      platformFeePaise: 18450,
      platformFeeGstPaise: 3321,
      totalPaise: 747471,
    });
    expect(estimate.unpricedCount).toBe(0);
  });

  it('counts a price-on-request test as 0 and reports it', () => {
    const estimate = estimateBooking([85000, null], '2', { gstRateBps: 1800, platformFeeRateBps: 300, commissionRateBps: 800 });
    expect(estimate.amounts.testsPaise).toBe(170000);
    expect(estimate.unpricedCount).toBe(1);
    expect(estimateBooking([null], '1').amounts.totalPaise).toBe(0);
  });

  it('follows changed rates', () => {
    const estimate = estimateBooking([100000], 1, { gstRateBps: 1200, platformFeeRateBps: 0, commissionRateBps: 0 });
    expect(estimate.amounts).toMatchObject({ gstPaise: 12000, platformFeePaise: 0, totalPaise: 112000 });
  });

  it('keeps the sample count inside the booking limits while the buyer types', () => {
    expect(readSampleCount('')).toBe(1);
    expect(readSampleCount('abc')).toBe(1);
    expect(readSampleCount('0')).toBe(1);
    expect(readSampleCount('2.5')).toBe(1);
    expect(readSampleCount(' 7 ')).toBe(7);
    expect(readSampleCount('500')).toBe(MAX_SAMPLES_PER_BOOKING);
    expect(estimateBooking([100000], '').sampleCount).toBe(1);
  });
});
