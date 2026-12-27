import { nextInt, type RngState } from './rng.ts';

/**
 * An adversary answers so as to keep the player as uncertain as possible.
 * Each possible outcome gets a score tuple (compared lexicographically, larger is better for
 * the adversary); impossible outcomes are passed as null. Remaining ties are broken by the
 * seeded generator, so a game replays exactly from its seed and move log.
 */
export function pickOutcome(scores: ReadonlyArray<readonly number[] | null>, rng: RngState): [number, RngState] {
  let best: number[] = [];
  let bestScore: readonly number[] | null = null;
  scores.forEach((s, i) => {
    if (!s) return;
    const c = bestScore ? compare(s, bestScore) : 1;
    if (c > 0) {
      bestScore = s;
      best = [i];
    } else if (c === 0) best.push(i);
  });
  if (best.length === 0) throw new Error('pickOutcome: no possible outcome');
  if (best.length === 1) return [best[0], rng];
  const [r, next] = nextInt(rng, best.length);
  return [best[r], next];
}

function compare(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}
