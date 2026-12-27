/** Fixed-size bitset over candidate indices, used for sets of hidden states consistent with the play so far. */
export type Bits = Uint32Array;

export const words = (n: number) => (n + 31) >>> 5;

export function fullBits(n: number): Bits {
  const b = new Uint32Array(words(n));
  for (let i = 0; i < n; i++) b[i >>> 5] |= 1 << (i & 31);
  return b;
}

export function singleBit(n: number, i: number): Bits {
  const b = new Uint32Array(words(n));
  b[i >>> 5] |= 1 << (i & 31);
  return b;
}

export function has(b: Bits, i: number): boolean {
  return (b[i >>> 5] & (1 << (i & 31))) !== 0;
}

export function popcount(b: Bits): number {
  let c = 0;
  for (let w of b) {
    w = w - ((w >>> 1) & 0x55555555);
    w = (w & 0x33333333) + ((w >>> 2) & 0x33333333);
    c += (Math.imul((w + (w >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24);
  }
  return c;
}

export function* members(b: Bits): Generator<number> {
  for (let wi = 0; wi < b.length; wi++) {
    let w = b[wi];
    while (w !== 0) {
      const t = w & -w;
      yield (wi << 5) + (31 - Math.clz32(t));
      w ^= t;
    }
  }
}

export function first(b: Bits): number {
  for (const i of members(b)) return i;
  return -1;
}

/** Keeps the members for which pred is true. */
export function filter(b: Bits, pred: (i: number) => boolean): Bits {
  const out = new Uint32Array(b.length);
  for (let wi = 0; wi < b.length; wi++) {
    let w = b[wi];
    while (w !== 0) {
      const t = w & -w;
      const i = (wi << 5) + (31 - Math.clz32(t));
      if (pred(i)) out[wi] |= t;
      w ^= t;
    }
  }
  return out;
}

export function isEmpty(b: Bits): boolean {
  for (const w of b) if (w !== 0) return false;
  return true;
}

export function bitsKey(b: Bits): string {
  return Array.from(b, (w) => w.toString(36)).join('.');
}
