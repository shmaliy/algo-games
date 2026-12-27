declare const performance: { now(): number };
import { describe, expect, it } from 'vitest';
import { fullBits, members } from '../src/engine/bitset.ts';
import { Session, replay } from '../src/engine/session.ts';
import { nextInt, seedRng } from '../src/engine/rng.ts';
import {
  answerSize,
  determined,
  gameValue,
  scales,
  scalesLevels,
  table,
  truth,
  type ScalesMove,
  type ScalesParams,
  type ScalesState,
} from '../src/games/scales/index.ts';

const level = (id: string) => scalesLevels.find((l) => l.id === id)!;
const weigh = (a: number, b: number): ScalesMove => ({ t: 'weigh', a, b });

/** Plays a strategy until the answer is determined, then answers it. Returns the number of weighings. */
function playOut(params: ScalesParams, seed: number, choose: (s: ScalesState, step: number) => ScalesMove): { s: ScalesState; k: number } {
  let s = scales.generate(params, seed);
  let k = 0;
  for (;;) {
    const known = determined(s.task, s.n, s.mask);
    if (known) {
      s = scales.apply(s, { t: 'answer', items: known });
      return { s, k };
    }
    s = scales.apply(s, choose(s, k));
    k++;
    if (k > 40) throw new Error('strategy does not terminate');
  }
}

/** A random strategy that never repeats a comparison whose result is already implied. */
function randomInformative(seed: number) {
  let rng = seedRng(seed);
  return (s: ScalesState) => {
    const pairs = scales.legalMoves(s).filter((m) => {
      if (m.t !== 'weigh') return false;
      const { ranks } = table(s.n);
      let x = false;
      let y = false;
      for (const p of members(s.mask)) {
        if (ranks[p * s.n + m.a] > ranks[p * s.n + m.b]) x = true;
        else y = true;
        if (x && y) return true;
      }
      return false;
    });
    let i: number;
    [i, rng] = nextInt(rng, pairs.length);
    return pairs[i];
  };
}

describe('scales: the optimum in the level table is the exact game value', () => {
  for (const id of ['sort3', 'max5', 'sort4', 'sort5', 'median5']) {
    it(id, () => {
      const { n, task } = level(id).params;
      const v = gameValue(task, n, fullBits(table(n).count));
      expect(v).toBe(scales.optimum(level(id).params));
      expect(v).toBe(level(id).limit ?? v);
    });
  }
});

describe('scales: the adversary cannot be beaten below the optimum', () => {
  for (const l of scalesLevels.filter((l) => l.params.adversary)) {
    it(`${l.id}: 40 random informative strategies need ≥ ${scales.optimum(l.params)} weighings`, () => {
      const opt = scales.optimum(l.params);
      for (let seed = 1; seed <= 40; seed++) {
        const { s, k } = playOut(l.params, seed, randomInformative(seed * 7919));
        expect(s.answer?.ok).toBe(true);
        expect(k).toBeGreaterThanOrEqual(opt);
      }
    });
  }

  it('sort4, sort5, median5: the hint strategy (expected) reaches the optimum exactly', () => {
    for (const id of ['sort4', 'sort5', 'median5']) {
      const l = level(id);
      for (let seed = 1; seed <= 5; seed++) {
        const { s, k } = playOut(l.params, seed, (st) => scales.expected(st)[0]);
        expect(s.answer?.ok).toBe(true);
        expect(k).toBe(scales.optimum(l.params));
      }
    }
  });

  it('maxmin6: pairing strategy needs exactly ⌈3n/2⌉−2 = 7', () => {
    const l = level('maxmin6');
    for (let seed = 1; seed <= 10; seed++) {
      let s = scales.generate(l.params, seed);
      for (const [a, b] of [[0, 1], [2, 3], [4, 5]]) s = scales.apply(s, weigh(a, b));
      const winners = s.log.map((w) => w.heavy);
      const losers = s.log.map((w) => w.light);
      const champ = (xs: number[], heavy: boolean) =>
        xs.reduce((x, y) => {
          s = scales.apply(s, weigh(x, y));
          const w = s.log[s.log.length - 1];
          return heavy ? w.heavy : w.light;
        });
      const max = champ(winners, true);
      const min = champ(losers, false);
      expect(s.log.length).toBe(7);
      s = scales.apply(s, { t: 'answer', items: [max, min] });
      expect(s.answer?.ok).toBe(true);
    }
  });

  it('second8: knockout tournament plus final among the champion’s victims needs exactly 9', () => {
    const l = level('second8');
    for (let seed = 1; seed <= 10; seed++) {
      let s = scales.generate(l.params, seed);
      const beat = new Map<number, number[]>();
      const fight = (a: number, b: number) => {
        s = scales.apply(s, weigh(a, b));
        const w = s.log[s.log.length - 1];
        beat.set(w.heavy, [...(beat.get(w.heavy) ?? []), w.light]);
        return w.heavy;
      };
      let round = [0, 1, 2, 3, 4, 5, 6, 7];
      while (round.length > 1) {
        const next: number[] = [];
        for (let i = 0; i < round.length; i += 2) next.push(fight(round[i], round[i + 1]));
        round = next;
      }
      const victims = beat.get(round[0])!;
      expect(victims.length).toBe(3); // the adversary forces ⌈log₂ 8⌉ direct wins
      const second = victims.reduce((a, b) => fight(a, b));
      expect(s.log.length).toBe(9);
      s = scales.apply(s, { t: 'answer', items: [second] });
      expect(s.answer?.ok).toBe(true);
    }
  });
});

describe('scales: answers', () => {
  it('rejects an unproven answer with a counterexample consistent with every weighing', () => {
    const l = level('sort4');
    let s = scales.generate(l.params, 3);
    s = scales.apply(s, weigh(0, 1));
    s = scales.apply(s, weigh(2, 3));
    const guess = [0, 1, 2, 3];
    s = scales.apply(s, { t: 'answer', items: guess });
    const a = s.answer!;
    expect(a.ok).toBe(false);
    for (const w of s.log) expect(a.reveal[w.heavy]).toBeGreaterThan(a.reveal[w.light]);
    const byRank = [...a.reveal.keys()].sort((x, y) => a.reveal[x] - a.reveal[y]);
    expect(byRank).not.toEqual(guess);
  });

  it('caps a lucky unproven answer at one star on levels without an adversary', () => {
    const l = level('sort3');
    const s0 = scales.generate(l.params, 11);
    const p = s0.secret;
    const session = new Session(scales, l, 11);
    session.play({ t: 'answer', items: truth('sort', 3, p) });
    expect(session.solved).toBe(true);
    expect(session.stars).toBe(1);
  });

  it('validates answer shape', () => {
    const s = scales.generate(level('maxmin6').params, 1);
    expect(scales.isLegal!(s, { t: 'answer', items: [1] })).toBe(false);
    expect(scales.isLegal!(s, { t: 'answer', items: [1, 1] })).toBe(false);
    expect(scales.isLegal!(s, { t: 'answer', items: [1, 2] })).toBe(true);
    expect(scales.isLegal!(s, weigh(2, 2))).toBe(false);
    expect(answerSize('sort', 5)).toBe(5);
  });
});

describe('scales: reproducibility and speed', () => {
  it('seed + move log restores the same game, including adversary choices', () => {
    for (const l of scalesLevels) {
      const log: ScalesMove[] = [];
      const strat = randomInformative(5);
      let s = scales.generate(l.params, 77);
      for (let i = 0; i < 4 && !determined(s.task, s.n, s.mask); i++) {
        const m = strat(s);
        log.push(m);
        s = scales.apply(s, m);
      }
      const r = replay(scales, l.params, 77, log);
      expect(r.log).toEqual(s.log);
      expect(Array.from(r.mask)).toEqual(Array.from(s.mask));
    }
  });

  it('answers a weighing in < 100 ms even for 8! permutations', () => {
    const l = level('second8');
    let s = scales.generate(l.params, 1);
    let worst = 0;
    for (const [a, b] of [[0, 1], [2, 3], [0, 2], [4, 5]]) {
      const t = performance.now();
      s = scales.apply(s, weigh(a, b));
      worst = Math.max(worst, performance.now() - t);
    }
    expect(worst).toBeLessThan(100);
  });

  it('first move on exact levels (cold minimax cache) is < 100 ms', () => {
    const l = level('median5');
    const t = performance.now();
    const s = scales.generate({ ...l.params }, 99);
    scales.apply(s, weigh(0, 1));
    expect(performance.now() - t).toBeLessThan(100);
  });
});
