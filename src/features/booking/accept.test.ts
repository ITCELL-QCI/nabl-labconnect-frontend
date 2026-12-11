import { describe, expect, it } from 'vitest';
import { messageAt, resolve } from '@/lib/form-testing';
import { acceptDefaults, acceptPreview, acceptResolver, sampleLines, toAcceptBody, type AcceptFormValues } from './accept';

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const S1 = id(1);
const S2 = id(2);

const booking = {
  samples: [{ id: S1 }, { id: S2 }],
  lines: [
    { id: id(11), sampleId: S1, unitPricePaise: 85000 },
    { id: id(12), sampleId: S1, unitPricePaise: null },
    { id: id(21), sampleId: S2, unitPricePaise: 50000 },
  ],
  price: { gstRateBps: 1800, platformFeeRateBps: 300, commissionRateBps: 1000 },
} as unknown as Parameters<typeof acceptPreview>[0];

function withSample(values: AcceptFormValues, index: number, patch: Partial<AcceptFormValues['samples'][number]>): AcceptFormValues {
  return { samples: values.samples.map((sample, i) => (i === index ? { ...sample, ...patch } : sample)) };
}

describe('accept form', () => {
  const defaults = acceptDefaults(booking);

  it('starts with every sample accepted and an empty price for each “price on request” test', () => {
    expect(defaults.samples).toEqual([
      { sampleId: S1, decision: 'accept', reason: '', note: '', prices: [{ lineId: id(12), unitPricePaise: '' }] },
      { sampleId: S2, decision: 'accept', reason: '', note: '', prices: [] },
    ]);
    expect(sampleLines(booking.lines, S2).map((line) => line.id)).toEqual([id(21)]);
  });

  it('builds the body with typed prices in paise', async () => {
    const values = withSample(defaults, 0, { prices: [{ lineId: id(12), unitPricePaise: '1,200.50' }] });
    const { values: body, errors } = await resolve(acceptResolver, values);
    expect(errors).toEqual({});
    expect(body).toEqual({
      samples: [
        { sampleId: S1, decision: 'accept', prices: [{ lineId: id(12), unitPricePaise: 120050 }] },
        { sampleId: S2, decision: 'accept', prices: [] },
      ],
    });
  });

  it('needs the price of a “price on request” test', async () => {
    const { errors } = await resolve(acceptResolver, defaults);
    expect(messageAt(errors, 'samples.0.prices.0.unitPricePaise')).toBeDefined();
  });

  it('drops the prices of a rejected sample and needs its reason', async () => {
    const rejected = withSample(defaults, 0, { decision: 'reject', prices: [{ lineId: id(12), unitPricePaise: '999' }] });
    expect(toAcceptBody(rejected).samples[0]).toEqual({ sampleId: S1, decision: 'reject', reason: undefined, note: undefined, prices: [] });
    const { errors } = await resolve(acceptResolver, rejected);
    expect(messageAt(errors, 'samples.0.reason')).toBe('Say why the sample is rejected');
    const other = await resolve(acceptResolver, withSample(rejected, 0, { reason: 'other' }));
    expect(messageAt(other.errors, 'samples.0.note')).toBe('Say why');
    const fine = await resolve(acceptResolver, withSample(rejected, 0, { reason: 'not_applicable' }));
    expect(fine.errors).toEqual({});
  });
});

describe('accept preview', () => {
  it('sums the accepted samples, each priced on its own', () => {
    const values = withSample(acceptDefaults(booking), 0, { prices: [{ lineId: id(12), unitPricePaise: '150' }] });
    const preview = acceptPreview(booking, values);
    // S1: 850 + 150 = 1,000 -> GST 180, fee 30, fee GST 5.40 -> 1,215.40; commission 100 -> lab 1,080.
    // S2: 500 -> GST 90, fee 15, fee GST 2.70 -> 607.70; commission 50 -> lab 540.
    expect(preview).toEqual({ acceptedCount: 2, testsPaise: 150000, totalPaise: 182310, labNetPaise: 162000, missingPrice: false });
  });

  it('leaves out rejected samples and notes a missing price', () => {
    const values = withSample(acceptDefaults(booking), 1, { decision: 'reject' });
    const preview = acceptPreview(booking, values);
    expect(preview).toMatchObject({ acceptedCount: 1, testsPaise: 85000, missingPrice: true });
  });

  it('has no lab share without the commission rate (the buyer’s view)', () => {
    const buyerView = { ...booking, price: { gstRateBps: 1800, platformFeeRateBps: 300 } } as typeof booking;
    expect(acceptPreview(buyerView, acceptDefaults(booking)).labNetPaise).toBeUndefined();
  });
});
