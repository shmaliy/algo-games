import { pickOutcome } from '../../engine/adversary.ts';
import type { Game } from '../../engine/game.ts';
import { nextInt, seedRng, type RngState } from '../../engine/rng.ts';

/**
 * Doors: binary search in six costumes. Something is hidden among ordered places; every probe
 * gets a one-word reply that tells on which side it is.
 *
 * Except for the toddler level and the shipping level (whose data is on screen), nothing is
 * fixed in advance: the engine keeps every answer still consistent with the replies and replies
 * so that as many remain as possible. An answer is accepted only when the replies prove it.
 *
 * Tasks
 * - toy:        n doors, a toy behind one; reply «hit» / «left» / «right».
 * - number:     a number 1..n; reply «yes» / «less» / «more».
 * - lowerBound: n face-down sorted cards with repeats; find the first card ≥ x (or «none»).
 * - capacity:   the least truck capacity that ships the parcels, in order, within D days.
 * - peak:       a mountain path of n doors; find the summit by checking slopes between doors.
 * - liar:       a number 1..n, any yes/no question about a set; one reply may be a lie (Ulam).
 */

export type DoorsTask = 'toy' | 'number' | 'lowerBound' | 'capacity' | 'peak' | 'liar';

export interface DoorsParams {
  task: DoorsTask;
  n: number;
  adversary: boolean;
  /** capacity: parcel weights in loading order. */
  weights?: number[];
  /** capacity: days available. */
  days?: number;
}

export type Reply =
  | 'hit'
  | 'less' // target is to the left / smaller
  | 'more' // target is to the right / bigger
  | 'below' // lowerBound: card < x
  | 'above' // lowerBound: card ≥ x
  | 'fits' // capacity: ships within the days
  | 'late' // capacity: needs more days
  | 'up' // peak: the path rises after this door
  | 'down' // peak: the path falls after this door
  | 'yes'
  | 'no';

export type LogEntry =
  | { t: 'probe'; at: number; reply: Reply; value?: number; daysUsed?: number }
  | { t: 'ask'; set: number[]; reply: 'yes' | 'no' };

export interface DoorsAnswer {
  at: number;
  ok: boolean;
  /** Whether the replies so far prove the answer. */
  proven: boolean;
  /** The hidden answer shown afterwards: the truth, or a counterexample consistent with all replies. */
  truth: number;
}

export interface DoorsState {
  readonly task: DoorsTask;
  readonly n: number;
  readonly adversary: boolean;
  /** Candidate answers still possible: lo..hi inclusive (all tasks except liar). */
  readonly lo: number;
  readonly hi: number;
  /** Fixed hidden answer when there is no adversary, otherwise -1. */
  readonly secret: number;
  /** lowerBound: the value searched for and the card values left and right of the boundary. */
  readonly x: number;
  readonly low: readonly number[];
  readonly high: readonly number[];
  /** capacity */
  readonly weights: readonly number[];
  readonly days: number;
  /** liar: how many replies each number contradicts (2 means ruled out). */
  readonly lies: readonly number[];
  /** liar: questions the volume adversary assumes the player has (the optimum). */
  readonly budget: number;
  readonly rng: RngState;
  readonly log: readonly LogEntry[];
  readonly found: boolean;
  readonly answer: DoorsAnswer | null;
}

export type DoorsMove = { t: 'probe'; at: number } | { t: 'ask'; set: number[] } | { t: 'answer'; at: number };

const log2ceil = (v: number) => Math.ceil(Math.log2(v) - 1e-9);

/** Days needed to ship the parcels in order with this capacity (Infinity if one parcel is heavier). */
export function daysNeeded(weights: readonly number[], cap: number): number {
  let days = 1;
  let load = 0;
  for (const w of weights) {
    if (w > cap) return Infinity;
    if (load + w > cap) {
      days++;
      load = 0;
    }
    load += w;
  }
  return days;
}

/** Loads per day for a capacity, for drawing the trucks. */
export function loads(weights: readonly number[], cap: number): number[][] {
  const out: number[][] = [[]];
  let load = 0;
  weights.forEach((w, i) => {
    if (load + w > cap && out[out.length - 1].length > 0) {
      out.push([]);
      load = 0;
    }
    out[out.length - 1].push(i);
    load += w;
  });
  return out;
}

export function capacityRange(weights: readonly number[]): [number, number] {
  return [Math.max(...weights), weights.reduce((a, b) => a + b, 0)];
}

export function leastCapacity(weights: readonly number[], days: number): number {
  let [lo, hi] = capacityRange(weights);
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (daysNeeded(weights, mid) <= days) hi = mid;
    else lo = mid + 1;
  }
  return lo;
}

/** Ulam's game with one lie: the least q with n(q + 1) ≤ 2^q (Berlekamp's volume bound). */
export function liarQuestions(n: number): number {
  let q = 0;
  while (n * (q + 1) > 2 ** q) q++;
  return q;
}

export function doorsOptimum(p: DoorsParams): number {
  switch (p.task) {
    case 'toy':
    case 'number':
      return Math.floor(Math.log2(p.n)) + 1;
    case 'lowerBound':
      return log2ceil(p.n + 1);
    case 'peak':
      return log2ceil(p.n);
    case 'capacity': {
      const [lo, hi] = capacityRange(p.weights!);
      return log2ceil(hi - lo + 1);
    }
    case 'liar':
      return liarQuestions(p.n);
  }
}

/** Candidate answers for each task before any reply. */
function initialRange(p: DoorsParams): [number, number] {
  switch (p.task) {
    case 'lowerBound':
      return [0, p.n];
    case 'capacity':
      return capacityRange(p.weights!);
    default:
      return [0, p.n - 1];
  }
}

/** Liar candidates: numbers contradicted by at most one reply. */
export function liarCandidates(s: DoorsState): number[] {
  return s.lies.flatMap((c, v) => (c <= 1 ? [v] : []));
}

/** Berlekamp volume with q questions left: q + 1 for a number with no lie used, 1 with one. */
export function liarVolume(lies: readonly number[], q: number): number {
  let v = 0;
  for (const c of lies) v += c === 0 ? q + 1 : c === 1 ? 1 : 0;
  return v;
}

/** The two halves a probe splits the candidates into: [lo, k] and [k + 1, hi]. */
function split(lo: number, hi: number, k: number): { a: [number, number]; b: [number, number] } {
  return { a: [lo, Math.min(hi, k)], b: [Math.max(lo, k + 1), hi] };
}
const size = ([l, h]: [number, number]) => Math.max(0, h - l + 1);

function sortedRandom(rng: RngState, count: number, pick: (r: RngState) => [number, RngState]): [number[], RngState] {
  const out: number[] = [];
  let r = rng;
  for (let i = 0; i < count; i++) {
    let v: number;
    [v, r] = pick(r);
    out.push(v);
  }
  return [out.sort((a, b) => a - b), r];
}

export const doors: Game<DoorsState, DoorsMove, DoorsParams> = {
  id: 'doors',

  generate(p, seed) {
    let rng = seedRng(seed);
    const [lo, hi] = initialRange(p);
    let secret = -1;
    let x = 0;
    let low: number[] = [];
    let high: number[] = [];
    if (p.task === 'toy' || (p.task === 'number' && !p.adversary)) [secret, rng] = nextInt(rng, p.n);
    if (p.task === 'capacity') secret = leastCapacity(p.weights!, p.days!);
    if (p.task === 'lowerBound') {
      let r: number;
      [r, rng] = nextInt(rng, 40);
      x = 20 + r;
      [low, rng] = sortedRandom(rng, p.n, (g) => {
        const [v, g2] = nextInt(g, 12);
        return [x - 12 + v, g2];
      });
      // values ≥ x, with x itself repeated often: the first card equal to x is not always the answer's look
      [high, rng] = sortedRandom(rng, p.n, (g) => {
        const [c, g2] = nextInt(g, 3);
        if (c === 0) return [x, g2];
        const [v, g3] = nextInt(g2, 12);
        return [x + v, g3];
      });
    }
    return {
      task: p.task,
      n: p.n,
      adversary: p.adversary,
      lo,
      hi,
      secret,
      x,
      low,
      high,
      weights: p.weights ?? [],
      days: p.days ?? 0,
      lies: p.task === 'liar' ? Array(p.n).fill(0) : [],
      budget: p.task === 'liar' ? liarQuestions(p.n) : 0,
      rng,
      log: [],
      found: false,
      answer: null,
    };
  },

  legalMoves(s) {
    if (s.found || s.answer) return [];
    const out: DoorsMove[] = [];
    if (s.task !== 'liar') {
      const [a, b] = probeDomain(s);
      for (let i = a; i <= b; i++) out.push({ t: 'probe', at: i });
    }
    if (hasAnswer(s.task)) {
      const [a, b] = answerDomain(s);
      for (let i = a; i <= b; i++) out.push({ t: 'answer', at: i });
    }
    return out;
  },

  isLegal(s, m) {
    if (s.found || s.answer) return false;
    if (m.t === 'probe') {
      if (s.task === 'liar') return false;
      const [a, b] = probeDomain(s);
      return Number.isInteger(m.at) && m.at >= a && m.at <= b;
    }
    if (m.t === 'ask') {
      if (s.task !== 'liar') return false;
      const set = new Set(m.set);
      return set.size === m.set.length && set.size > 0 && set.size < s.n && m.set.every((v) => Number.isInteger(v) && v >= 0 && v < s.n);
    }
    if (!hasAnswer(s.task)) return false;
    const [a, b] = answerDomain(s);
    return Number.isInteger(m.at) && m.at >= a && m.at <= b;
  },

  expected(s) {
    if (s.found || s.answer) return [];
    if (s.task === 'liar') {
      const c = liarCandidates(s);
      return c.length === 1 ? [{ t: 'answer', at: c[0] }] : [];
    }
    if (s.lo === s.hi && hasAnswer(s.task)) return [{ t: 'answer', at: s.lo }];
    // the probe that halves the candidates
    return [{ t: 'probe', at: (s.lo + s.hi) >> 1 }];
  },

  apply(s, m) {
    if (m.t === 'answer') return answer(s, m.at);
    if (m.t === 'ask') return ask(s, m.set);
    return probe(s, m.at);
  },

  isSolved: (s) => s.found || (s.answer?.ok ?? false),
  isOver: (s) => s.found || s.answer !== null,
  optimum: doorsOptimum,
  key: (m) => (m.t === 'ask' ? `q${[...m.set].sort((a, b) => a - b).join(',')}` : `${m.t[0]}${m.at}`),
  cost: (_s, m) => (m.t === 'answer' ? 0 : 1),
  starCap: (s) => (s.answer && s.answer.ok && !s.answer.proven ? 1 : 3),
};

export const hasAnswer = (t: DoorsTask) => t === 'lowerBound' || t === 'capacity' || t === 'peak' || t === 'liar';

/** Where a probe can be made: doors, numbers, cards, capacities or gaps between doors. */
export function probeDomain(s: DoorsState): [number, number] {
  if (s.task === 'capacity') return [1, capacityRange(s.weights)[1]];
  if (s.task === 'peak') return [0, s.n - 2];
  return [0, s.n - 1];
}

function answerDomain(s: DoorsState): [number, number] {
  if (s.task === 'capacity') return [1, capacityRange(s.weights)[1]];
  if (s.task === 'lowerBound') return [0, s.n];
  return [0, s.n - 1];
}

function probe(s: DoorsState, at: number): DoorsState {
  let rng = s.rng;
  let lo = s.lo;
  let hi = s.hi;
  let reply: Reply;
  let found = false;
  const entry: { at: number; value?: number; daysUsed?: number } = { at };

  if (s.task === 'toy' || s.task === 'number') {
    const left = split(lo, hi, at - 1).a;
    const right = split(lo, hi, at).b;
    const inside = at >= lo && at <= hi;
    let o: number;
    if (s.secret >= 0) o = s.secret === at ? 0 : s.secret < at ? 1 : 2;
    else [o, rng] = pickOutcome([inside ? [0] : null, size(left) ? [size(left)] : null, size(right) ? [size(right)] : null], rng);
    if (o === 0) {
      reply = 'hit';
      found = true;
      lo = hi = at;
    } else if (o === 1) {
      reply = 'less';
      [lo, hi] = left;
    } else {
      reply = 'more';
      [lo, hi] = right;
    }
  } else {
    // a = target ≤ k, b = target > k
    const k = at;
    const { a, b } = split(lo, hi, k);
    let takeB: boolean;
    if (s.secret >= 0) takeB = s.secret > k;
    else {
      const [o, r2] = pickOutcome([size(a) ? [size(a)] : null, size(b) ? [size(b)] : null], rng);
      takeB = o === 1;
      rng = r2;
    }
    [lo, hi] = takeB ? b : a;
    if (s.task === 'lowerBound') {
      // boundary p > card i means card i < x
      reply = takeB ? 'below' : 'above';
      entry.value = takeB ? s.low[at] : s.high[at];
    } else if (s.task === 'peak') {
      reply = takeB ? 'up' : 'down';
    } else {
      // capacity: least capacity ≤ c means c is enough
      reply = takeB ? 'late' : 'fits';
      entry.daysUsed = daysNeeded(s.weights, at);
    }
  }
  return { ...s, lo, hi, rng, found, log: [...s.log, { t: 'probe', ...entry, reply }] };
}

function ask(s: DoorsState, set: number[]): DoorsState {
  const inSet = new Set(set);
  const q = Math.max(0, s.budget - s.log.length - 1);
  const yes = s.lies.map((c, v) => (inSet.has(v) ? c : c + 1));
  const no = s.lies.map((c, v) => (inSet.has(v) ? c + 1 : c));
  const score = (l: number[]) => {
    const vol = liarVolume(l, q);
    return vol > 0 ? [vol, l.filter((c) => c === 0).length] : null;
  };
  const [o, rng] = pickOutcome([score(yes), score(no)], s.rng);
  const reply = o === 0 ? 'yes' : 'no';
  return { ...s, rng, lies: (o === 0 ? yes : no).map((c) => Math.min(c, 2)), log: [...s.log, { t: 'ask', set: [...set].sort((a, b) => a - b), reply }] };
}

function answer(s: DoorsState, at: number): DoorsState {
  let rng = s.rng;
  let ok: boolean;
  let proven: boolean;
  let truth: number;
  if (s.task === 'liar') {
    const c = liarCandidates(s);
    proven = c.length === 1;
    ok = proven && c[0] === at;
    truth = at;
    if (!ok) {
      const other = c.filter((v) => v !== at);
      let r: number;
      [r, rng] = nextInt(rng, other.length);
      truth = other[r];
    }
  } else {
    proven = s.lo === s.hi;
    if (s.secret >= 0) {
      truth = s.secret;
      ok = at === s.secret;
    } else {
      ok = proven && s.lo === at;
      truth = at;
      if (!ok) {
        const others = [];
        for (let v = s.lo; v <= s.hi; v++) if (v !== at) others.push(v);
        let r: number;
        [r, rng] = nextInt(rng, others.length);
        truth = others[r];
      }
    }
  }
  return { ...s, rng, answer: { at, ok, proven: proven && ok, truth } };
}

/** lowerBound: the card values for a given boundary p (cards before it are < x). */
export function cardsFor(s: DoorsState, p: number): number[] {
  return Array.from({ length: s.n }, (_, i) => (i < p ? s.low[i] : s.high[i]));
}
