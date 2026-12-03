import { describe, expect, it } from 'vitest';
import { CONFIRM_PATIENCE_MS, paymentNotice, readPaymentReturn, returnHref } from './return';

describe('payment return', () => {
  it('adds the outcome to the return address', () => {
    expect(returnHref('http://localhost:3100/bookings/abc', 'captured')).toBe('http://localhost:3100/bookings/abc?payment=paid');
    expect(returnHref('http://localhost:3100/bookings/abc?payment=paid&x=1', 'failed')).toBe(
      'http://localhost:3100/bookings/abc?payment=failed&x=1',
    );
  });

  it('reads only the two known values', () => {
    expect(readPaymentReturn('paid')).toBe('paid');
    expect(readPaymentReturn('failed')).toBe('failed');
    expect(readPaymentReturn('yes')).toBeNull();
    expect(readPaymentReturn(null)).toBeNull();
  });

  it('confirms until the booking moves, then says so', () => {
    expect(paymentNotice('paid', 'ACCEPTED', 0)).toBe('confirming');
    expect(paymentNotice('paid', 'ACCEPTED', CONFIRM_PATIENCE_MS)).toBe('slow');
    expect(paymentNotice('paid', 'PAID', 1000)).toBe('received');
  });

  it('reports a failed attempt while the booking can still be paid', () => {
    expect(paymentNotice('failed', 'ACCEPTED', 0)).toBe('failed');
    expect(paymentNotice('failed', 'CANCELLED', 0)).toBeNull();
    expect(paymentNotice(null, 'ACCEPTED', 0)).toBeNull();
  });
});
