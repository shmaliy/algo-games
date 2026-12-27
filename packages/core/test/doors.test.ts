declare const performance: { now(): number };
import { describe, expect, it } from 'vitest';
import { Session, replay } from '../src/engine/session.ts';
import { nextInt, seedRng, type RngState } from '../src/engine/rng.ts';
import {
  cardsFor,
  daysNeeded,
  doors,
  doorsLevels,
  leastCapacity,
  liarCandidates,
  liarQuestions,
  liarVolume,
  type DoorsMove,
  type DoorsParams,
  type DoorsState,
} from '../src/games/doors/index.ts';

const level = (id: string) => doorsLevels.find((l) => l.id === id)!;

/** Plays until solved or over; returns the final state and the number of costed moves. */
function playOut(params: DoorsParams, seed: number, choose: (s: DoorsState) => DoorsMove): { s: DoorsState; k: number } {
  let s = doors.generate(params, seed);
  let k = 0;
  while (!doors.isOver!(s)) {
    const m = choose(s);
    expect(doors.isLegal!(s, m)).toBe(true);
    k += doors.cost!(s, m);
    s = doors.apply(s, m);
    if (k > 200) throw new Error('runaway');
  }
  return { s, k };
}

/** Binary search: probe the middle of the candidates, answer once one is left. */
function binary(s: DoorsState): DoorsMove {
  if (s.task !== 'toy' && s.task !== 'number' && s.lo === s.hi) return { t: 'answer', at: s.lo };
  return { t: 'probe', at: (s.lo + s.hi) >> 1 };
}

/** A player who probes anywhere useful, at random. */
function randomPlayer(seed: number) {
  let rng: RngState = seedRng(seed);
  return (s: DoorsState): DoorsMove => {
    if (s.task !== 'toy' && s.task !== 'number' && s.lo === s.hi) return { t: 'answer', at: s.lo };
    // useful probes: inside the candidates (for boundary tasks, lo..hi-1)
    const hi = s.task === 'toy' || s.task === 'number' ? s.hi : s.hi - 1;
    let r: number;
    [r, rng] = nextInt(rng, hi - s.lo + 1);
    return { t: 'probe', at: s.lo + r };
  };
}

/** Balances Berlekamp volumes: the classic strategy for Ulam's game. */
function liarPlayer(s: DoorsState): DoorsMove {
  const c = liarCandidates(s);
  if (c.length === 1) return { t: 'answer', at: c[0] };
  const q = Math.max(0, s.budget - s.log.length - 1);
  // start with nothing in the set: yes = every c0 number turns into c1, no = volume unchanged
  let yes = s.lies.filter((x) => x === 0).length;
  let no = liarVolume(s.lies, q);
  const set: number[] = [];
  const order = [...c].sort((a, b) => s.lies[a] - s.lies[b]);
  for (const v of order) {
    const c0 = s.lies[v] === 0;
    // moving v into the set: yes gains its full weight minus the out-weight, no loses the same way
    const dy = (c0 ? q + 1 : 1) - (c0 ? 1 : 0);
    const dn = (c0 ? 1 : 0) - (c0 ? q + 1 : 1);
    if (Math.abs(yes + dy - (no + dn)) < Math.abs(yes - no)) {
      set.push(v);
      yes += dy;
      no += dn;
    }
  }
  if (set.length === 0) set.push(order[0]);
  return { t: 'ask', set };
}

describe('Doors: optimum values', () => {
  it('matches the limits in the level table', () => {
    const opt = Object.fromEntries(doorsLevels.map((l) => [l.id, doors.optimum(l.params)]));
    expect(opt).toEqual({ toy8: 4, number100: 7, first15: 4, ship10: 6, peak12: 4, liar100: 11 });
  });
  it('Berlekamp bound for one lie: 100 numbers need 11 questions', () => {
    expect(liarQuestions(100)).toBe(11);
    expect(100 * 11).toBeGreaterThan(2 ** 10);
  });
  it('least capacity is the first one that fits', () => {
    const p = level('ship10').params;
    const c = leastCapacity(p.weights!, p.days!);
    expect(c).toBe(17);
    expect(daysNeeded(p.weights!, c)).toBeLessThanOrEqual(p.days!);
    expect(daysNeeded(p.weights!, c - 1)).toBeGreaterThan(p.days!);
  });
});

describe('Doors: binary search reaches the optimum', () => {
  for (const l of doorsLevels.filter((x) => x.params.task !== 'liar')) {
    it(`${l.id}: solves within the optimum on every seed`, () => {
      for (let seed = 1; seed <= 300; seed++) {
        const { s, k } = playOut(l.params, seed, binary);
        expect(doors.isSolved(s)).toBe(true);
        expect(k).toBeLessThanOrEqual(doors.optimum(l.params));
      }
    });
  }
});

describe('Doors: the adversary cannot be beaten', () => {
  for (const id of ['number100', 'first15', 'peak12']) {
    it(`${id}: binary search needs exactly the optimum, random play never less`, () => {
      const l = level(id);
      const opt = doors.optimum(l.params);
      for (let seed = 1; seed <= 300; seed++) {
        expect(playOut(l.params, seed, binary).k).toBe(opt);
        expect(playOut(l.params, seed, randomPlayer(seed * 7)).k).toBeGreaterThanOrEqual(opt);
      }
    });
  }
  it('number100: a guess is never «yes» while other numbers remain', () => {
    let s = doors.generate(level('number100').params, 5);
    s = doors.apply(s, { t: 'probe', at: 49 });
    expect(s.log[0].t === 'probe' && s.log[0].reply).not.toBe('hit');
  });
});

describe('Doors: answers must be proven', () => {
  it('first15: an early answer is rejected with a consistent counterexample', () => {
    let s = doors.generate(level('first15').params, 3);
    s = doors.apply(s, { t: 'probe', at: 7 });
    s = doors.apply(s, { t: 'answer', at: s.lo });
    expect(s.answer!.ok).toBe(false);
    const truth = s.answer!.truth;
    expect(truth).toBeGreaterThanOrEqual(0);
    // the counterexample agrees with the card that was turned
    const e = s.log[0];
    const cards = cardsFor(s, truth);
    if (e.t === 'probe') expect(cards[e.at]).toBe(e.value);
    // and its first card ≥ x is where it says
    const first = cards.findIndex((v) => v >= s.x);
    expect(first === -1 ? s.n : first).toBe(truth);
  });
  it('first15: cards are sorted for every possible boundary', () => {
    const s = doors.generate(level('first15').params, 11);
    for (let p = 0; p <= s.n; p++) {
      const c = cardsFor(s, p);
      for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThanOrEqual(c[i - 1]);
    }
  });
  it('ship10: a lucky right answer without proof gets one star at most', () => {
    const l = level('ship10');
    const ses = new Session(doors, l, 1, 'soft');
    ses.play({ t: 'answer', at: 17 });
    expect(ses.solved).toBe(true);
    expect(ses.stars).toBe(1);
  });
});

describe('Doors: Ulam game with one lie', () => {
  it('volume balancing solves 100 numbers in 11 questions on every seed', () => {
    const l = level('liar100');
    for (let seed = 1; seed <= 120; seed++) {
      const { s, k } = playOut(l.params, seed, liarPlayer);
      expect(doors.isSolved(s)).toBe(true);
      expect(k).toBeLessThanOrEqual(11);
    }
  });
  it('an answer with two numbers left is rejected', () => {
    let s = doors.generate(level('liar100').params, 2);
    s = doors.apply(s, { t: 'ask', set: Array.from({ length: 50 }, (_, i) => i) });
    s = doors.apply(s, { t: 'answer', at: 0 });
    expect(s.answer!.ok).toBe(false);
    expect(s.answer!.truth).not.toBe(0);
  });
  it('a question is checked well under 100 ms', () => {
    const s = doors.generate(level('liar100').params, 9);
    const t = performance.now();
    doors.apply(s, liarPlayer(s));
    expect(performance.now() - t).toBeLessThan(100);
  });
});

describe('Doors: sessions and replay', () => {
  it('seed and log restore the game exactly', () => {
    const l = level('peak12');
    const ses = new Session(doors, l, 42, 'soft');
    for (let i = 0; i < 3; i++) ses.play(binary(ses.state));
    expect(replay(doors, l.params, 42, ses.log)).toEqual(ses.state);
  });
  it('hard limit blocks the eighth question in number100', () => {
    const ses = new Session(doors, level('number100'), 1, 'hard');
    for (let i = 0; i < 7; i++) ses.play({ t: 'probe', at: i });
    expect(ses.play({ t: 'probe', at: 50 }).kind).toBe('over');
  });
  it('probes outside the board are illegal', () => {
    const s = doors.generate(level('peak12').params, 1);
    expect(doors.isLegal!(s, { t: 'probe', at: 11 })).toBe(false);
    expect(doors.isLegal!(s, { t: 'ask', set: [1] })).toBe(false);
  });
});
