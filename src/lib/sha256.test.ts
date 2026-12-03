import { describe, expect, it } from 'vitest';
import { sha256Schema } from '@/contract';
import { sha256Hex, toHex } from './sha256';

describe('sha256Hex', () => {
  it('matches the published digests of known inputs', async () => {
    expect(await sha256Hex(new Uint8Array())).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(await sha256Hex(new TextEncoder().encode('abc'))).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('hashes a File by its bytes, not its name or type', async () => {
    const a = new File(['%PDF-1.4 report'], 'a.pdf', { type: 'application/pdf' });
    const b = new File(['%PDF-1.4 report'], 'renamed.pdf', { type: '' });
    const c = new File(['%PDF-1.4 report!'], 'a.pdf', { type: 'application/pdf' });
    expect(await sha256Hex(a)).toBe(await sha256Hex(b));
    expect(await sha256Hex(a)).not.toBe(await sha256Hex(c));
  });

  it('produces what the contract accepts as a hash', async () => {
    const hash = await sha256Hex(new Blob(['report']));
    expect(sha256Schema.safeParse(hash).success).toBe(true);
  });
});

describe('toHex', () => {
  it('writes two lowercase characters per byte', () => {
    expect(toHex(new Uint8Array([0, 1, 15, 16, 255]))).toBe('00010f10ff');
  });
});
