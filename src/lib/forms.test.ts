import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api';
import { applyApiError, applyApiErrorWithCodes, errorMessage, numberOrUndefined, paiseToRupees, rupeesToPaise, textOrNull } from './forms';

describe('input text helpers', () => {
  it('textOrNull', () => {
    expect(textOrNull('  ')).toBeNull();
    expect(textOrNull(' a ')).toBe('a');
    expect(textOrNull(undefined)).toBeNull();
  });

  it('numberOrUndefined', () => {
    expect(numberOrUndefined('')).toBeUndefined();
    expect(numberOrUndefined(' 18.76 ')).toBe(18.76);
    expect(numberOrUndefined('-3')).toBe(-3);
    expect(numberOrUndefined('1e3')).toBeNaN();
    expect(numberOrUndefined('abc')).toBeNaN();
  });

  it('rupeesToPaise never goes through floating-point rupees', () => {
    expect(rupeesToPaise('')).toBeNull();
    expect(rupeesToPaise('850')).toBe(85000);
    expect(rupeesToPaise('0.07')).toBe(7);
    expect(rupeesToPaise('1.1')).toBe(110);
    expect(rupeesToPaise('2187.72')).toBe(218772);
    expect(rupeesToPaise('1,23,456')).toBe(12345600);
    expect(rupeesToPaise('1.234')).toBeNaN();
    expect(rupeesToPaise('-1')).toBeNaN();
  });

  it('paiseToRupees is the reverse', () => {
    expect(paiseToRupees(null)).toBe('');
    expect(paiseToRupees(85000)).toBe('850');
    expect(paiseToRupees(85050)).toBe('850.50');
    expect(paiseToRupees(7)).toBe('0.07');
    for (const paise of [0, 7, 110, 85000, 218772]) expect(rupeesToPaise(paiseToRupees(paise))).toBe(paise);
  });
});

describe('applyApiError', () => {
  const validation = (issues: { path: string; message: string }[]) =>
    new ApiError(400, { code: 'VALIDATION_FAILED', message: 'Check the highlighted fields.', details: { issues } });

  it('puts field messages on their inputs and returns nothing for the form', () => {
    const setError = vi.fn();
    const formMessage = applyApiError(validation([{ path: 'site.pincode', message: 'Expected a 6-digit PIN code' }]), setError, [
      'site.pincode',
      'email',
    ]);
    expect(formMessage).toBeNull();
    expect(setError).toHaveBeenCalledWith('site.pincode', { type: 'server', message: 'Expected a 6-digit PIN code' });
  });

  it('returns issues that have no input as the form message', () => {
    const setError = vi.fn();
    const formMessage = applyApiError(validation([{ path: 'applicationFormFileId', message: 'Invalid UUID' }]), setError, ['email']);
    expect(formMessage).toBe('applicationFormFileId: Invalid UUID');
    expect(setError).not.toHaveBeenCalled();
  });

  it('returns the API message of a business error', () => {
    const setError = vi.fn();
    const error = new ApiError(401, { code: 'INVALID_CREDENTIALS', message: 'Wrong or expired code.' });
    expect(applyApiError(error, setError, ['email'])).toBe('Wrong or expired code.');
    expect(setError).not.toHaveBeenCalled();
  });

  it('has a fallback for anything else', () => {
    expect(errorMessage(new TypeError('x'))).toBe('Something went wrong on our side. Please try again in a few minutes.');
  });
});

describe('applyApiErrorWithCodes', () => {
  const mismatch = new ApiError(422, { code: 'BATCH_MISMATCH', message: 'Batch must match the booking (HT-2611-07).' });

  it('puts a business error about one input under that input', () => {
    const setError = vi.fn();
    const formMessage = applyApiErrorWithCodes(mismatch, setError, ['confirmedBatchNo'], {
      BATCH_MISMATCH: 'confirmedBatchNo',
      COUNT_MISMATCH: 'confirmedCount',
    });
    expect(formMessage).toBeNull();
    expect(setError).toHaveBeenCalledWith('confirmedBatchNo', {
      type: 'server',
      message: 'Batch must match the booking (HT-2611-07).',
    });
  });

  it('falls back to applyApiError for other errors', () => {
    const setError = vi.fn();
    const error = new ApiError(409, { code: 'INVALID_STATE_TRANSITION', message: 'Already dispatched.' });
    expect(applyApiErrorWithCodes(error, setError, ['confirmedBatchNo'], { BATCH_MISMATCH: 'confirmedBatchNo' })).toBe(
      'Already dispatched.',
    );
    expect(setError).not.toHaveBeenCalled();
  });
});
