/**
 * Zero-dependency MIT ISO/IEC 18004 QR Code Matrix Generator (Byte Mode, ECC Level L, Versions 1–5).
 * Generates genuinely scannable QR matrices for Zero-PII Passport verification payloads without
 * adding any third-party dependency (keeps 100% permissive license audit clean).
 */

interface QrVersionSpec {
  version: number;
  size: number;
  dataCodewords: number;
  ecCodewords: number;
  alignmentCenter: number | null;
}

const VERSION_SPECS: QrVersionSpec[] = [
  { version: 1, size: 21, dataCodewords: 19, ecCodewords: 7, alignmentCenter: null },
  { version: 2, size: 25, dataCodewords: 34, ecCodewords: 10, alignmentCenter: 18 },
  { version: 3, size: 29, dataCodewords: 55, ecCodewords: 15, alignmentCenter: 22 },
  { version: 4, size: 33, dataCodewords: 80, ecCodewords: 20, alignmentCenter: 26 },
  { version: 5, size: 37, dataCodewords: 108, ecCodewords: 26, alignmentCenter: 30 },
];

// ECC Level L (01), Mask 0 (000) => BCH(15,5) + XOR 0x5412 = 0x77C4
const FORMAT_BITS_L_MASK0 = 0x77c4;

const GF_EXP = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    GF_EXP[i] = x;
    GF_LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) {
    GF_EXP[i] = GF_EXP[i - 255];
  }
})();

function gfMul(a: number, b: number): number {
  if (a === 0 || b === 0) return 0;
  return GF_EXP[GF_LOG[a] + GF_LOG[b]];
}

function buildGeneratorPoly(degree: number): Uint8Array {
  let poly: Uint8Array<ArrayBufferLike> = new Uint8Array([1]);
  for (let i = 0; i < degree; i++) {
    const next = new Uint8Array(poly.length + 1);
    const root = GF_EXP[i];
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= poly[j];
      next[j + 1] ^= gfMul(poly[j], root);
    }
    poly = next;
  }
  return poly;
}

function computeReedSolomon(data: Uint8Array, ecCount: number): Uint8Array {
  const gen = buildGeneratorPoly(ecCount);
  const rem = new Uint8Array(ecCount);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    for (let j = 0; j < ecCount - 1; j++) {
      rem[j] = rem[j + 1];
    }
    rem[ecCount - 1] = 0;
    if (factor !== 0) {
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
  }
  return rem;
}

function encodeBytePayload(bytes: Uint8Array, spec: QrVersionSpec): Uint8Array {
  const bits: number[] = [];
  const pushBits = (val: number, count: number) => {
    for (let i = count - 1; i >= 0; i--) {
      bits.push((val >> i) & 1);
    }
  };

  // Mode indicator: Byte (0100) + 8-bit length
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (let i = 0; i < bytes.length; i++) {
    pushBits(bytes[i], 8);
  }

  const maxBits = spec.dataCodewords * 8;
  const termLen = Math.min(4, maxBits - bits.length);
  for (let i = 0; i < termLen; i++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = new Uint8Array(spec.dataCodewords);
  for (let i = 0; i < bits.length / 8; i++) {
    let byte = 0;
    for (let b = 0; b < 8; b++) {
      byte = (byte << 1) | bits[i * 8 + b];
    }
    codewords[i] = byte;
  }

  const pads = [0xec, 0x11];
  let padIdx = 0;
  for (let i = bits.length / 8; i < spec.dataCodewords; i++) {
    codewords[i] = pads[padIdx++ % 2];
  }
  return codewords;
}

export interface QrMatrixResult {
  version: number;
  size: number;
  modules: boolean[][];
}

function truncateUtf8Bytes(text: string, maxBytes: number): Uint8Array {
  const encoder = new TextEncoder();
  const raw = encoder.encode(text);
  if (raw.length <= maxBytes) return raw;
  // Walk back past UTF-8 continuation bytes (10xxxxxx) so we never cut a multi-byte char in half
  let end = maxBytes;
  while (end > 0 && (raw[end] & 0xc0) === 0x80) {
    end--;
  }
  return raw.slice(0, end);
}

export function generateQrMatrix(text: string): QrMatrixResult {
  // Truncate cleanly on UTF-8 character boundary to Version 5 max byte capacity (106 bytes)
  const bytes = truncateUtf8Bytes(text, 106);
  const spec =
    VERSION_SPECS.find((s) => bytes.length + 2 <= s.dataCodewords) ??
    VERSION_SPECS[VERSION_SPECS.length - 1];

  const data = encodeBytePayload(bytes, spec);
  const ec = computeReedSolomon(data, spec.ecCodewords);
  const allCodewords = new Uint8Array(data.length + ec.length);
  allCodewords.set(data, 0);
  allCodewords.set(ec, data.length);

  const size = spec.size;
  const modules: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const reserved: boolean[][] = Array.from({ length: size }, () => Array<boolean>(size).fill(false));

  const setFunctionModule = (r: number, c: number, dark: boolean) => {
    if (r < 0 || r >= size || c < 0 || c >= size) return;
    modules[r][c] = dark;
    reserved[r][c] = true;
  };

  const placeFinder = (top: number, left: number) => {
    for (let dr = -1; dr <= 7; dr++) {
      for (let dc = -1; dc <= 7; dc++) {
        const r = top + dr;
        const c = left + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        const inOuter = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
        const isBorder = dr === 0 || dr === 6 || dc === 0 || dc === 6;
        const isCenter = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
        setFunctionModule(r, c, inOuter && (isBorder || isCenter));
      }
    }
  };

  placeFinder(0, 0);
  placeFinder(0, size - 7);
  placeFinder(size - 7, 0);

  // Timing patterns
  for (let i = 8; i < size - 8; i++) {
    setFunctionModule(6, i, i % 2 === 0);
    setFunctionModule(i, 6, i % 2 === 0);
  }

  // Alignment pattern (Versions 2–5)
  if (spec.alignmentCenter !== null) {
    const center = spec.alignmentCenter;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        const dist = Math.max(Math.abs(dr), Math.abs(dc));
        setFunctionModule(center + dr, center + dc, dist !== 1);
      }
    }
  }

  // Format information bits (ECC L, Mask 0) + mandatory dark module
  const formatBit = (i: number) => ((FORMAT_BITS_L_MASK0 >> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) setFunctionModule(8, i, formatBit(14 - i));
  setFunctionModule(8, 7, formatBit(8));
  setFunctionModule(8, 8, formatBit(7));
  setFunctionModule(7, 8, formatBit(6));
  for (let i = 0; i <= 5; i++) setFunctionModule(5 - i, 8, formatBit(5 - i));

  for (let i = 0; i <= 6; i++) setFunctionModule(size - 1 - i, 8, formatBit(14 - i));
  for (let i = 0; i <= 7; i++) setFunctionModule(8, size - 8 + i, formatBit(7 - i));
  setFunctionModule(4 * spec.version + 9, 8, true);

  // Zigzag data placement with Mask 0 ((r + c) % 2 === 0)
  let bitIndex = 0;
  const totalBits = allCodewords.length * 8;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const r = upward ? size - 1 - step : step;
      for (let colOffset = 0; colOffset < 2; colOffset++) {
        const c = right - colOffset;
        if (reserved[r][c]) continue;
        let dark = false;
        if (bitIndex < totalBits) {
          const byte = allCodewords[bitIndex >> 3];
          dark = ((byte >> (7 - (bitIndex & 7))) & 1) === 1;
          bitIndex++;
        }
        modules[r][c] = (r + c) % 2 === 0 ? !dark : dark;
      }
    }
    upward = !upward;
  }

  return { version: spec.version, size, modules };
}
