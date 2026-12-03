import { describe, expect, it } from 'vitest';
import { bpsToPercent, percentToBps } from './percent';

describe('bpsToPercent', () => {
  it('writes whole and fractional percentages without trailing zeros', () => {
    expect(bpsToPercent(1800)).toBe('18');
    expect(bpsToPercent(250)).toBe('2.5');
    expect(bpsToPercent(1)).toBe('0.01');
    expect(bpsToPercent(0)).toBe('0');
    expect(bpsToPercent(10000)).toBe('100');
    expect(bpsToPercent(1234)).toBe('12.34');
  });

  it('refuses fractions and negatives', () => {
    expect(() => bpsToPercent(1.5)).toThrow(TypeError);
    expect(() => bpsToPercent(-1)).toThrow(TypeError);
  });
});

describe('percentToBps', () => {
  it('reads percentages with up to two decimals', () => {
    expect(percentToBps('18')).toBe(1800);
    expect(percentToBps('2.5')).toBe(250);
    expect(percentToBps('0.01')).toBe(1);
    expect(percentToBps(' 12.34 % ')).toBe(1234);
    expect(percentToBps('0')).toBe(0);
    expect(percentToBps('100')).toBe(10000);
  });

  it('gives NaN for anything else, so the schema refuses it', () => {
    for (const text of ['', '   ', 'abc', '-1', '1.234', '1,5', '.5', null, undefined]) {
      expect(percentToBps(text), String(text)).toBeNaN();
    }
  });

  it('round-trips every basis point value', () => {
    for (let bps = 0; bps <= 10000; bps += 1) expect(percentToBps(bpsToPercent(bps))).toBe(bps);
  });
});
