import { describe, expect, it } from 'vitest';
import { fitsKeepalive } from './hooks';

describe('saving a draft as the tab closes', () => {
  it('uses keepalive only under the browser’s 64 KB limit, counting bytes, not characters', () => {
    expect(fitsKeepalive('x'.repeat(60 * 1024))).toBe(true);
    expect(fitsKeepalive('x'.repeat(60 * 1024 + 1))).toBe(false);
    // "₹" is 3 bytes in UTF-8.
    expect(fitsKeepalive('₹'.repeat(21 * 1024))).toBe(false);
  });
});
