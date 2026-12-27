import { describe, expect, it } from 'vitest';
import { nextFloat, seedRng } from '../src/engine/rng.ts';
import { starsFor } from '../src/engine/stars.ts';
import { filter, fullBits, members, popcount } from '../src/engine/bitset.ts';
import { pickOutcome } from '../src/engine/adversary.ts';
import { Session, replay } from '../src/engine/session.ts';
import type { Game, LevelDef } from '../src/engine/game.ts';

describe('rng', () => {
  it('is deterministic per seed and differs across seeds', () => {
    const run = (seed: number) => {
      let s = seedRng(seed);
      const out: number[] = [];
      for (let i = 0; i < 5; i++) {
        let f: number;
        [f, s] = nextFloat(s);
        out.push(f);
      }
      return out;
    };
    expect(run(42)).toEqual(run(42));
    expect(run(42)).not.toEqual(run(43));
    for (const f of run(7)) expect(f >= 0 && f < 1).toBe(true);
  });
});

describe('stars', () => {
  it('3 at optimum, 2 within 20 %, 1 for a solution, 0 unsolved', () => {
    expect(starsFor(7, 7, true)).toBe(3);
    expect(starsFor(6, 7, true)).toBe(3);
    expect(starsFor(8, 7, true)).toBe(2); // +1 ≤ 1.4
    expect(starsFor(9, 7, true)).toBe(1); // +2 > 1.4
    expect(starsFor(12, 10, true)).toBe(2);
    expect(starsFor(13, 10, true)).toBe(1);
    expect(starsFor(3, 3, false)).toBe(0);
    expect(starsFor(3, 3, true, 1)).toBe(1);
  });
});

describe('bitset', () => {
  it('filters and counts members', () => {
    const b = fullBits(70);
    expect(popcount(b)).toBe(70);
    const even = filter(b, (i) => i % 2 === 0);
    expect(popcount(even)).toBe(35);
    expect([...members(even)].slice(0, 3)).toEqual([0, 2, 4]);
  });
});

describe('adversary tie-break', () => {
  it('prefers the larger score and breaks ties deterministically', () => {
    expect(pickOutcome([[1, 5], [2, 0]], seedRng(1))[0]).toBe(1);
    expect(pickOutcome([null, [0]], seedRng(1))[0]).toBe(1);
    const a = pickOutcome([[3], [3]], seedRng(9));
    expect(pickOutcome([[3], [3]], seedRng(9))).toEqual(a);
  });
});

// A tiny counting game to test the session in both check modes.
type CState = { n: number; target: number };
const counter: Game<CState, number, { target: number }> = {
  id: 'counter',
  generate: (p) => ({ n: 0, target: p.target }),
  legalMoves: () => [1, 2],
  expected: (s) => (s.target - s.n >= 2 ? [2] : [1]),
  apply: (s, m) => ({ ...s, n: s.n + m }),
  isSolved: (s) => s.n === s.target,
  isOver: (s) => s.n >= s.target,
  optimum: (p) => Math.ceil(p.target / 2),
  key: (m) => String(m),
};
const lvl = (check: 'follow' | 'result', limit: number | null = null): LevelDef<{ target: number }> => ({
  id: 't',
  band: '7-10',
  check,
  limit,
  params: { target: 5 },
});

describe('session', () => {
  it('rejects off-algorithm moves in follow mode and reports the expected move', () => {
    const s = new Session(counter, lvl('follow'), 1);
    expect(s.play(1)).toEqual({ kind: 'off-algorithm', expected: [2] });
    expect(s.mistakes).toBe(1);
    expect(s.play(2).kind).toBe('applied');
    expect(s.play(3).kind).toBe('illegal');
  });

  it('accepts any legal path in result mode and grades by count', () => {
    const s = new Session(counter, lvl('result'), 1);
    for (const m of [1, 1, 1, 2]) s.play(m);
    expect(s.solved).toBe(true);
    expect(s.count).toBe(4);
    expect(s.stars).toBe(1); // optimum 3, 4 > 3.6
    expect(s.play(1).kind).toBe('over');
  });

  it('undoes and restarts', () => {
    const s = new Session(counter, lvl('result'), 1);
    s.play(2);
    s.play(2);
    expect(s.undo()).toBe(true);
    expect(s.state.n).toBe(2);
    s.restart();
    expect(s.state.n).toBe(0);
    expect(s.log.length).toBe(0);
    expect(s.undo()).toBe(false);
  });

  it('enforces the hard limit on the optimum policy', () => {
    const s = new Session(counter, lvl('result', 3), 1, 'optimum');
    s.play(1);
    s.play(1);
    s.play(1);
    expect(s.outOfMoves).toBe(true);
    expect(s.play(2).kind).toBe('over');
  });

  it('replays a log to the same state', () => {
    expect(replay(counter, { target: 5 }, 1, [2, 2, 1])).toEqual({ n: 5, target: 5 });
  });
});
