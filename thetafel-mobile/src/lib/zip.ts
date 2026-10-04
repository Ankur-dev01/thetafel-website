// Minimal, pure-JS ZIP writer for the "Download all table QRs" flow.
//
// STORE method (no compression) is sufficient here because the entries are
// PNG files, which are already compressed. Writing uncompressed keeps the
// code small and dependency-free. Produces a standard .zip archive readable
// by Finder, Explorer, iOS Files, Android Files and 7-Zip.
//
// References:
//   APPNOTE.TXT (PKWARE ZIP spec) · sections 4.3.6, 4.3.7, 4.3.12, 4.3.16.
//
// Not a general-purpose implementation — no Zip64, no encryption, no
// Unicode-path EFS flag beyond ASCII filenames. The caller is expected to
// pass filesystem-safe ASCII names (e.g. `tafel-table-A1-qr.png`).

// Precomputed CRC32 table.
const CRC_TABLE: Uint32Array = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function utf8(name: string): Uint8Array {
  // Expo RN has TextEncoder in the global scope; fall back to a basic ASCII
  // encoder if a host unexpectedly lacks it.
  if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(name);
  const out = new Uint8Array(name.length);
  for (let i = 0; i < name.length; i++) out[i] = name.charCodeAt(i) & 0xff;
  return out;
}

type Writer = {
  push: (bytes: Uint8Array) => void;
  concat: () => Uint8Array;
  offset: () => number;
};

function makeWriter(): Writer {
  const chunks: Uint8Array[] = [];
  let total = 0;
  return {
    push(bytes) {
      chunks.push(bytes);
      total += bytes.length;
    },
    concat() {
      const out = new Uint8Array(total);
      let o = 0;
      for (const c of chunks) {
        out.set(c, o);
        o += c.length;
      }
      return out;
    },
    offset: () => total,
  };
}

function u16(v: number): Uint8Array {
  return new Uint8Array([v & 0xff, (v >>> 8) & 0xff]);
}
function u32(v: number): Uint8Array {
  return new Uint8Array([v & 0xff, (v >>> 8) & 0xff, (v >>> 16) & 0xff, (v >>> 24) & 0xff]);
}

export type ZipEntry = {
  name: string; // ASCII-safe filename inside the archive
  data: Uint8Array;
};

export function buildZip(entries: ZipEntry[]): Uint8Array {
  const w = makeWriter();
  const central: {
    nameBytes: Uint8Array;
    crc: number;
    size: number;
    offset: number;
  }[] = [];

  for (const e of entries) {
    const nameBytes = utf8(e.name);
    const crc = crc32(e.data);
    const size = e.data.length;
    const offset = w.offset();

    // Local file header (signature 0x04034b50).
    w.push(u32(0x04034b50));
    w.push(u16(20)); // version needed
    w.push(u16(0)); // flags
    w.push(u16(0)); // method = STORE
    w.push(u16(0)); // mod time
    w.push(u16(0)); // mod date
    w.push(u32(crc));
    w.push(u32(size)); // compressed size
    w.push(u32(size)); // uncompressed size
    w.push(u16(nameBytes.length));
    w.push(u16(0)); // extra length
    w.push(nameBytes);
    w.push(e.data);

    central.push({ nameBytes, crc, size, offset });
  }

  const cdStart = w.offset();
  for (const c of central) {
    // Central directory header (signature 0x02014b50).
    w.push(u32(0x02014b50));
    w.push(u16(20)); // version made by
    w.push(u16(20)); // version needed
    w.push(u16(0)); // flags
    w.push(u16(0)); // method
    w.push(u16(0)); // mod time
    w.push(u16(0)); // mod date
    w.push(u32(c.crc));
    w.push(u32(c.size));
    w.push(u32(c.size));
    w.push(u16(c.nameBytes.length));
    w.push(u16(0)); // extra length
    w.push(u16(0)); // comment length
    w.push(u16(0)); // disk number
    w.push(u16(0)); // internal attrs
    w.push(u32(0)); // external attrs
    w.push(u32(c.offset));
    w.push(c.nameBytes);
  }
  const cdEnd = w.offset();

  // End of central directory record (signature 0x06054b50).
  w.push(u32(0x06054b50));
  w.push(u16(0)); // disk
  w.push(u16(0)); // disk with CD start
  w.push(u16(central.length));
  w.push(u16(central.length));
  w.push(u32(cdEnd - cdStart));
  w.push(u32(cdStart));
  w.push(u16(0)); // comment length

  return w.concat();
}

// Base64 of a Uint8Array without relying on Buffer/atob availability.
export function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  let i = 0;
  for (; i + 2 < bytes.length; i += 3) {
    const n = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
    out += alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63] + alphabet[(n >>> 6) & 63] + alphabet[n & 63];
  }
  if (i < bytes.length) {
    const r = bytes.length - i;
    const n = (bytes[i] << 16) | ((r > 1 ? bytes[i + 1] : 0) << 8);
    out += alphabet[(n >>> 18) & 63] + alphabet[(n >>> 12) & 63];
    out += r === 2 ? alphabet[(n >>> 6) & 63] : '=';
    out += '=';
  }
  return out;
}

export function base64ToBytes(b64: string): Uint8Array {
  const lookup = new Int8Array(128).fill(-1);
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  for (let i = 0; i < alphabet.length; i++) lookup[alphabet.charCodeAt(i)] = i;
  const clean = b64.replace(/[^A-Za-z0-9+/=]/g, '');
  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = (clean.length / 4) * 3 - pad;
  const out = new Uint8Array(outLen);
  let o = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = lookup[clean.charCodeAt(i)];
    const b = lookup[clean.charCodeAt(i + 1)];
    const c = clean.charCodeAt(i + 2) === 61 ? 0 : lookup[clean.charCodeAt(i + 2)];
    const d = clean.charCodeAt(i + 3) === 61 ? 0 : lookup[clean.charCodeAt(i + 3)];
    const n = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < outLen) out[o++] = (n >>> 16) & 0xff;
    if (o < outLen) out[o++] = (n >>> 8) & 0xff;
    if (o < outLen) out[o++] = n & 0xff;
  }
  return out;
}
