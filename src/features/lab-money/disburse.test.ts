import { describe, expect, it } from 'vitest';
import { messageAt, resolve } from '@/lib/form-testing';
import { disburseDefaults, disburseResolver, disburseState, signedAmount } from './disburse';

describe('disburse eligibility', () => {
  it('is enabled with a verified account and something available', () => {
    expect(disburseState({ availablePaise: 1, bankAccountVerified: true })).toEqual({ enabled: true, reason: null });
  });

  it('names the bank account first when it is not verified', () => {
    const state = disburseState({ availablePaise: 0, bankAccountVerified: false });
    expect(state.enabled).toBe(false);
    expect(state.reason).toMatch(/bank account is not verified/);
    expect(disburseState({ availablePaise: 500000, bankAccountVerified: false }).reason).toMatch(/not verified/);
  });

  it('says nothing is available when the balance is zero', () => {
    const state = disburseState({ availablePaise: 0, bankAccountVerified: true });
    expect(state.enabled).toBe(false);
    expect(state.reason).toMatch(/Nothing is available/);
  });
});

describe('disburse form', () => {
  const AVAILABLE = 1_234_550; // ₹12,345.50

  it('starts with the whole available balance', () => {
    expect(disburseDefaults(AVAILABLE)).toEqual({ amountPaise: '12345.50' });
    expect(disburseDefaults(500000)).toEqual({ amountPaise: '5000' });
  });

  it('sends the typed amount in paise', async () => {
    const { values, errors } = await resolve(disburseResolver(AVAILABLE), { amountPaise: '1,000.5' });
    expect(errors).toEqual({});
    expect(values).toEqual({ amountPaise: 100050 });
  });

  it('allows exactly the available balance and refuses a paisa more', async () => {
    expect((await resolve(disburseResolver(AVAILABLE), { amountPaise: '12345.50' })).errors).toEqual({});
    const over = await resolve(disburseResolver(AVAILABLE), { amountPaise: '12345.51' });
    expect(messageAt(over.errors, 'amountPaise')).toBe('At most ₹12,345.50, your available balance');
  });

  it('asks for an amount above zero', async () => {
    for (const typed of ['', 'abc', '1.234']) {
      const { errors } = await resolve(disburseResolver(AVAILABLE), { amountPaise: typed });
      expect(messageAt(errors, 'amountPaise'), typed).toBe('Enter an amount in rupees');
    }
    const zero = await resolve(disburseResolver(AVAILABLE), { amountPaise: '0' });
    expect(messageAt(zero.errors, 'amountPaise')).toBe('Enter an amount above ₹0');
  });
});

describe('ledger amounts', () => {
  it('shows credits as positive and debits as negative', () => {
    expect(signedAmount({ debitPaise: 0, creditPaise: 5000 })).toBe(5000);
    expect(signedAmount({ debitPaise: 5000, creditPaise: 0 })).toBe(-5000);
  });
});
