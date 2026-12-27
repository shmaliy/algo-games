/**
 * Seeded, pure random number generator (mulberry32).
 * The generator state is a plain uint32 so it can live inside an immutable game state
 * and be replayed from a seed plus a move log.
 */
export type RngState = number;

export function seedRng(seed: number): RngState {
  // Mix the seed so that consecutive seeds give unrelated streams.
  let h = (seed ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/** Returns a float in [0, 1) and the next generator state. */
export function nextFloat(state: RngState): [number, RngState] {
  const next = (state + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, next];
}

/** Returns an integer in [0, n) and the next generator state. */
export function nextInt(state: RngState, n: number): [number, RngState] {
  const [f, s] = nextFloat(state);
  return [Math.floor(f * n), s];
}

/** A fresh random seed for a new level instance (uint32). */
export function randomSeed(): number {
  return (Math.random() * 4294967296) >>> 0;
}
