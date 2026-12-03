import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '@/contract';
import {
  DEFAULT_REFUND_RATES,
  cancelRefundPreview,
  intakeRejectionPreview,
  refundRatesOf,
  refundSentence,
} from './refund';

const rates = { cancellationFeeRateBps: 1000, intakeHandlingFeeRateBps: 500 };
const paid = { status: 'PAID' as const, price: { totalPaise: 747471 }, payment: { id: 'p' } };

describe('cancel refund preview', () => {
  it('keeps the cancellation fee when the buyer cancels a paid booking', () => {
    const preview = cancelRefundPreview(paid, 'buyer', rates);
    // 10% of ₹7,474.71 is ₹747.471, rounded to 74747 paise
    expect(preview).toEqual({
      trigger: 'buyer_cancel',
      totalPaise: 747471,
      refundPaise: 672724,
      feeWithheldPaise: 74747,
      feeRateBps: 1000,
    });
    expect(preview!.refundPaise + preview!.feeWithheldPaise).toBe(747471);
  });

  it('refunds in full when the lab cancels, before or after dispatch', () => {
    for (const status of ['PAID', 'SHIPPED', 'AWAITING_DROP'] as const) {
      expect(cancelRefundPreview({ ...paid, status }, 'lab', rates)).toMatchObject({
        trigger: 'lab_cancel',
        refundPaise: 747471,
        feeWithheldPaise: 0,
      });
    }
  });

  it('uses the rates stored on the booking over the live ones', () => {
    const stored = { ...paid, price: { totalPaise: 100000, cancellationFeeRateBps: 2000, intakeHandlingFeeRateBps: 300 } };
    expect(cancelRefundPreview(stored, 'buyer', rates)).toMatchObject({ feeWithheldPaise: 20000, feeRateBps: 2000 });
    expect(intakeRejectionPreview(stored, rates)).toMatchObject({ feeWithheldPaise: 3000, feeRateBps: 300 });
  });

  it('is null when nothing was paid or the role may not cancel', () => {
    expect(cancelRefundPreview({ ...paid, status: 'ACCEPTED', payment: null }, 'buyer', rates)).toBeNull();
    expect(cancelRefundPreview({ ...paid, status: 'SHIPPED' }, 'buyer', rates)).toBeNull();
  });
});

describe('intake rejection preview', () => {
  it('keeps the intake handling fee', () => {
    expect(intakeRejectionPreview({ price: { totalPaise: 100000 } }, rates)).toMatchObject({
      trigger: 'intake_rejected',
      refundPaise: 95000,
      feeWithheldPaise: 5000,
    });
  });
});

describe('refund rates', () => {
  it('fills missing live rates from the contract defaults', () => {
    expect(refundRatesOf(null)).toEqual(DEFAULT_REFUND_RATES);
    expect(DEFAULT_REFUND_RATES.cancellationFeeRateBps).toBe(DEFAULT_SETTINGS.cancellation_fee_rate_bps);
    expect(refundRatesOf({ intakeHandlingFeeRateBps: 250 })).toEqual({
      cancellationFeeRateBps: DEFAULT_SETTINGS.cancellation_fee_rate_bps,
      intakeHandlingFeeRateBps: 250,
    });
  });
});

describe('refund sentence', () => {
  it('names the fee kept, or says the refund is full', () => {
    expect(refundSentence(cancelRefundPreview(paid, 'buyer', rates)!, 'buyer')).toBe(
      'You get ₹6,727.24 back: the ₹7,474.71 you paid less the 10% cancellation fee (₹747.47).',
    );
    expect(refundSentence(cancelRefundPreview(paid, 'lab', rates)!, 'lab')).toBe(
      'The buyer gets a full refund of ₹7,474.71.',
    );
    expect(refundSentence(intakeRejectionPreview({ price: { totalPaise: 100000 } }, rates), 'buyer')).toBe(
      'You get ₹950 back: the ₹1,000 you paid less the 5% intake handling fee (₹50).',
    );
  });
});
