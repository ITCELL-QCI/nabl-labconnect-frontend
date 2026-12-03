/**
 * SHA-256 of a file or bytes, computed in the browser with Web Crypto, as 64 lowercase hex
 * characters (the contract's `sha256Schema`). The verify page uses it so that a PDF never leaves
 * the visitor's machine: only the hash is sent.
 */

/** Hex of a digest: two lowercase characters per byte. */
export function toHex(bytes: ArrayBuffer | Uint8Array): string {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let out = '';
  for (const byte of view) out += byte.toString(16).padStart(2, '0');
  return out;
}

/** Reads a Blob as bytes. `Blob.arrayBuffer` is missing in a few older environments, so FileReader is the fallback. */
function readBytes(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as ArrayBuffer);
    reader.onerror = () => reject(reader.error ?? new Error('Could not read the file'));
    reader.readAsArrayBuffer(blob);
  });
}

/** SHA-256 of a file, a Blob, or raw bytes, as 64 lowercase hex characters. */
export async function sha256Hex(input: Blob | ArrayBuffer | Uint8Array): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new Error('This browser cannot compute file hashes. Use an up-to-date browser over https or localhost.');
  const bytes = input instanceof Blob ? await readBytes(input) : input;
  const digest = await subtle.digest('SHA-256', bytes as BufferSource);
  return toHex(digest);
}
