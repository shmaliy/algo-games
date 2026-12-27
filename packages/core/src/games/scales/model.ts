import { pickOutcome } from '../../engine/adversary.ts';
import { filter, first, fullBits, isEmpty, members, popcount, singleBit, bitsKey, type Bits } from '../../engine/bitset.ts';
import type { Game } from '../../engine/game.ts';
import { nextInt, seedRng, type RngState } from '../../engine/rng.ts';

/**
 * Scales. Items of unknown weight can only be compared in pairs, so the number of weighings
 * equals the number of comparisons an algorithm makes.
 *
 * Hidden data is a permutation: rank[i] is the weight rank of item i (0 = lightest).
 * With an adversary nothing is fixed in advance: the engine keeps every permutation consistent
 * with past weighings and answers so that the player needs as many weighings as possible.
 * An answer is accepted only if it holds for every permutation still consistent.
 */

export type ScalesTask = 'sort' | 'max' | 'maxmin' | 'second' | 'median';

export interface ScalesParams {
  n: number;
  task: ScalesTask;
  adversary: boolean;
}

export interface Weighing {
  heavy: number;
  light: number;
}

export interface ScalesAnswer {
  items: number[];
  ok: boolean;
  /** Whether the weighings so far prove the answer (always true when ok and adversary is on). */
  proven: boolean;
  /** Weight ranks shown after the answer: the truth, or a counterexample consistent with all weighings. */
  reveal: number[];
}

export interface ScalesState {
  readonly n: number;
  readonly task: ScalesTask;
  readonly adversary: boolean;
  /** Permutations consistent with every weighing so far. */
  readonly mask: Bits;
  /** Index of the fixed permutation when there is no adversary, otherwise -1. */
  readonly secret: number;
  /** Tournament weights for the second-largest adversary (Kislitsyn). */
  readonly weights: readonly number[];
  readonly rng: RngState;
  readonly log: readonly Weighing[];
  readonly answer: ScalesAnswer | null;
}

export type ScalesMove = { t: 'weigh'; a: number; b: number } | { t: 'answer'; items: number[] };

/** Items an answer must name for each task. */
export function answerSize(task: ScalesTask, n: number): number {
  return task === 'sort' ? n : task === 'maxmin' ? 2 : 1;
}

// ---------------------------------------------------------------- permutation tables

interface Table {
  n: number;
  count: number;
  /** rank of item i in permutation p: ranks[p * n + i] */
  ranks: Uint8Array;
  /** item with rank r in permutation p: items[p * n + r] */
  items: Uint8Array;
}
const tables = new Map<number, Table>();

export function table(n: number): Table {
  let t = tables.get(n);
  if (t) return t;
  let count = 1;
  for (let i = 2; i <= n; i++) count *= i;
  const ranks = new Uint8Array(count * n);
  const items = new Uint8Array(count * n);
  const a = Array.from({ length: n }, (_, i) => i);
  let p = 0;
  const rec = (k: number) => {
    if (k === n) {
      for (let i = 0; i < n; i++) {
        ranks[p * n + i] = a[i];
        items[p * n + a[i]] = i;
      }
      p++;
      return;
    }
    for (let i = k; i < n; i++) {
      [a[k], a[i]] = [a[i], a[k]];
      rec(k + 1);
      [a[k], a[i]] = [a[i], a[k]];
    }
  };
  rec(0);
  t = { n, count, ranks, items };
  tables.set(n, t);
  return t;
}

/** The correct answer (as item list) for permutation p. */
export function truth(task: ScalesTask, n: number, p: number): number[] {
  const { items } = table(n);
  const by = Array.from(items.subarray(p * n, p * n + n));
  switch (task) {
    case 'sort':
      return by;
    case 'max':
      return [by[n - 1]];
    case 'maxmin':
      return [by[n - 1], by[0]];
    case 'second':
      return [by[n - 2]];
    case 'median':
      return [by[(n - 1) >> 1]];
  }
}

/** Compact numeric code of the correct answer, for "is the answer determined" checks. */
function truthCode(task: ScalesTask, n: number, p: number): number {
  const { items } = table(n);
  const o = p * n;
  switch (task) {
    case 'sort':
      return p;
    case 'max':
      return items[o + n - 1];
    case 'maxmin':
      return items[o + n - 1] * n + items[o];
    case 'second':
      return items[o + n - 2];
    case 'median':
      return items[o + ((n - 1) >> 1)];
  }
}

export function distinctAnswers(task: ScalesTask, n: number, mask: Bits): number {
  if (task === 'sort') return popcount(mask);
  const seen = new Set<number>();
  for (const p of members(mask)) seen.add(truthCode(task, n, p));
  return seen.size;
}

/** The answer if every consistent permutation agrees on it, otherwise null. */
export function determined(task: ScalesTask, n: number, mask: Bits): number[] | null {
  let code = -1;
  let any = -1;
  for (const p of members(mask)) {
    const c = truthCode(task, n, p);
    if (any < 0) {
      any = p;
      code = c;
    } else if (c !== code) return null;
  }
  return any < 0 ? null : truth(task, n, any);
}

function split(n: number, mask: Bits, a: number, b: number): [Bits, Bits] {
  const { ranks } = table(n);
  const aHeavy = filter(mask, (p) => ranks[p * n + a] > ranks[p * n + b]);
  const bHeavy = new Uint32Array(mask.length);
  for (let i = 0; i < mask.length; i++) bHeavy[i] = mask[i] & ~aHeavy[i];
  return [aHeavy, bHeavy];
}

// ---------------------------------------------------------------- exact minimax for n ≤ 5

/** Largest n for which the exact game value is computed (5! = 120 permutations). */
export const EXACT_MAX_N = 5;
const memo = new Map<string, Map<string, number>>();

/**
 * Worst-case number of weighings still needed with best play from this set of consistent
 * permutations (exact minimax over all posets reachable by comparisons).
 */
export function gameValue(task: ScalesTask, n: number, mask: Bits): number {
  let m = memo.get(task + n);
  if (!m) memo.set(task + n, (m = new Map()));
  const go = (mk: Bits): number => {
    if (determined(task, n, mk)) return 0;
    const key = bitsKey(mk);
    const hit = m!.get(key);
    if (hit !== undefined) return hit;
    let best = Infinity;
    for (let a = 0; a < n; a++)
      for (let b = a + 1; b < n; b++) {
        const [x, y] = split(n, mk, a, b);
        if (isEmpty(x) || isEmpty(y)) continue;
        const vx = go(x);
        if (1 + vx >= best) continue;
        const v = 1 + Math.max(vx, go(y));
        if (v < best) best = v;
      }
    m!.set(key, best);
    return best;
  };
  return go(mask);
}

// ---------------------------------------------------------------- adversary

/** Score of an outcome for the adversary (larger = harder for the player). */
function outcomeScore(s: ScalesState, mask: Bits): number[] {
  const { task, n } = s;
  const exact = n <= EXACT_MAX_N ? [gameValue(task, n, mask)] : [];
  return [...exact, distinctAnswers(task, n, mask), popcount(mask)];
}

/** Which item wins the weighing a–b: returns [heavy, light, nextRng]. */
function respond(s: ScalesState, a: number, b: number): [number, number, RngState] {
  const [aHeavy, bHeavy] = split(s.n, s.mask, a, b);
  if (!s.adversary) {
    const { ranks } = table(s.n);
    const o = s.secret * s.n;
    return ranks[o + a] > ranks[o + b] ? [a, b, s.rng] : [b, a, s.rng];
  }
  if (isEmpty(bHeavy)) return [a, b, s.rng];
  if (isEmpty(aHeavy)) return [b, a, s.rng];
  // Second largest, n > 5: the heavier tournament weight wins (gives n + ⌈log₂ n⌉ − 2).
  if (s.task === 'second' && s.n > EXACT_MAX_N && s.weights[a] !== s.weights[b]) {
    return s.weights[a] > s.weights[b] ? [a, b, s.rng] : [b, a, s.rng];
  }
  const [i, rng] = pickOutcome([outcomeScore(s, aHeavy), outcomeScore(s, bHeavy)], s.rng);
  return i === 0 ? [a, b, rng] : [b, a, rng];
}

// ---------------------------------------------------------------- the game

const OPTIMUM: Record<string, number> = {
  'sort3': 3,
  'sort4': 5,
  'sort5': 7,
  'max5': 4,
  'maxmin6': 7,
  'second8': 9,
  'median5': 6,
};

/** Known optimum for general n (worst case, comparisons). */
export function scalesOptimum(task: ScalesTask, n: number): number {
  const known = OPTIMUM[task + n];
  if (known !== undefined) return known;
  const log2 = (x: number) => Math.ceil(Math.log2(x));
  switch (task) {
    case 'max':
      return n - 1;
    case 'maxmin':
      return Math.ceil((3 * n) / 2) - 2;
    case 'second':
      return n + log2(n) - 2;
    case 'sort': {
      let f = 1;
      for (let i = 2; i <= n; i++) f *= i;
      return log2(f);
    }
    case 'median':
      return gameValue('median', n, fullBits(table(n).count));
  }
}

export const scales: Game<ScalesState, ScalesMove, ScalesParams> = {
  id: 'scales',

  generate({ n, task, adversary }, seed) {
    const t = table(n);
    let rng = seedRng(seed);
    let secret = -1;
    if (!adversary) [secret, rng] = nextInt(rng, t.count);
    return {
      n,
      task,
      adversary,
      mask: fullBits(t.count),
      secret,
      weights: Array(n).fill(1),
      rng,
      log: [],
      answer: null,
    };
  },

  legalMoves(s) {
    if (s.answer) return [];
    const out: ScalesMove[] = [];
    for (let a = 0; a < s.n; a++) for (let b = a + 1; b < s.n; b++) out.push({ t: 'weigh', a, b });
    return out;
  },

  isLegal(s, m) {
    if (s.answer) return false;
    const ok = (i: number) => Number.isInteger(i) && i >= 0 && i < s.n;
    if (m.t === 'weigh') return ok(m.a) && ok(m.b) && m.a !== m.b;
    return m.items.length === answerSize(s.task, s.n) && m.items.every(ok) && new Set(m.items).size === m.items.length;
  },

  expected(s) {
    if (s.answer) return [];
    const known = determined(s.task, s.n, s.mask);
    if (known) return [{ t: 'answer', items: known }];
    let best = Infinity;
    let out: ScalesMove[] = [];
    for (let a = 0; a < s.n; a++)
      for (let b = a + 1; b < s.n; b++) {
        const [x, y] = split(s.n, s.mask, a, b);
        if (isEmpty(x) || isEmpty(y)) continue;
        let v: number;
        if (s.n <= EXACT_MAX_N) v = Math.max(gameValue(s.task, s.n, x), gameValue(s.task, s.n, y));
        else {
          // One-ply lookahead for large n: minimise what the adversary keeps.
          const sx = outcomeScore(s, x);
          const sy = outcomeScore(s, y);
          v = Math.max(sx[0] * 1e6 + sx[1], sy[0] * 1e6 + sy[1]);
        }
        if (v < best) {
          best = v;
          out = [];
        }
        if (v === best) out.push({ t: 'weigh', a, b });
      }
    return out;
  },

  apply(s, m) {
    if (m.t === 'weigh') {
      const [heavy, light, rng] = respond(s, m.a, m.b);
      const [aHeavy, bHeavy] = split(s.n, s.mask, m.a, m.b);
      const weights = s.weights.slice();
      weights[heavy] += weights[light];
      weights[light] = 0;
      return {
        ...s,
        rng,
        weights,
        mask: heavy === m.a ? aHeavy : bHeavy,
        log: [...s.log, { heavy, light }],
      };
    }
    const want = m.items.join();
    const proven = determined(s.task, s.n, s.mask)?.join() === want;
    let reveal: number;
    let ok: boolean;
    let rng = s.rng;
    if (s.adversary) {
      ok = proven;
      if (ok) {
        // Any consistent permutation is a valid "real" weight set; pick one at random.
        const all = [...members(s.mask)];
        let r: number;
        [r, rng] = nextInt(rng, all.length);
        reveal = all[r];
      } else {
        // Counterexample: weights consistent with every weighing under which the answer is wrong.
        reveal = first(filter(s.mask, (p) => truth(s.task, s.n, p).join() !== want));
      }
    } else {
      ok = truth(s.task, s.n, s.secret).join() === want;
      reveal = s.secret;
    }
    const { ranks } = table(s.n);
    return {
      ...s,
      rng,
      answer: { items: m.items.slice(), ok, proven, reveal: Array.from(ranks.subarray(reveal * s.n, reveal * s.n + s.n)) },
    };
  },

  isSolved: (s) => s.answer?.ok === true,
  isOver: (s) => s.answer !== null,
  optimum: (p) => scalesOptimum(p.task, p.n),
  key: (m) => (m.t === 'weigh' ? `w:${Math.min(m.a, m.b)},${Math.max(m.a, m.b)}` : `a:${m.items.join(',')}`),
  cost: (_s, m) => (m.t === 'weigh' ? 1 : 0),
  // A correct answer that the weighings do not prove was a lucky guess: one star at most.
  starCap: (s) => (s.answer && !s.answer.proven ? 1 : 3),
};

/** Single-permutation mask, exported for tests. */
export const onlyPerm = (n: number, p: number) => singleBit(table(n).count, p);

/** Known relations from the log, transitively closed: heavier[a][b] means a is known to be heavier than b. */
export function knownHeavier(s: ScalesState): boolean[][] {
  const k = Array.from({ length: s.n }, () => Array<boolean>(s.n).fill(false));
  for (const w of s.log) k[w.heavy][w.light] = true;
  for (let m = 0; m < s.n; m++)
    for (let a = 0; a < s.n; a++)
      if (k[a][m]) for (let b = 0; b < s.n; b++) if (k[m][b]) k[a][b] = true;
  return k;
}

/** How much is still unknown: consistent permutations and distinct possible answers. */
export function uncertainty(s: ScalesState): { perms: number; answers: number } {
  return { perms: popcount(s.mask), answers: distinctAnswers(s.task, s.n, s.mask) };
}
