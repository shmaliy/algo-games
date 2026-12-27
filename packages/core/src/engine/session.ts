import { isMove, type Game, type LevelDef } from './game.ts';
import { starsFor } from './stars.ts';

/**
 * How strictly a track enforces the move limit (see the track table):
 * none — no limit; soft — limit only affects stars; hard — exceeding `limit` ends the attempt;
 * optimum — the hard limit equals the optimum.
 */
export type LimitPolicy = 'none' | 'soft' | 'hard' | 'optimum';

export type PlayResult<M> =
  | { kind: 'applied' }
  | { kind: 'illegal' }
  | { kind: 'over' }
  | { kind: 'off-algorithm'; expected: M[] };

/**
 * One attempt at a level: state history for undo, the move log for replay, the mistake count.
 * Mutable by design (the UI holds one per screen); every state inside it is immutable.
 */
export class Session<S, M, P> {
  readonly game: Game<S, M, P>;
  readonly level: LevelDef<P>;
  readonly seed: number;
  readonly policy: LimitPolicy;
  readonly optimum: number;
  private states: S[];
  private moves: M[] = [];
  private costs: number[] = [];
  mistakes = 0;

  constructor(game: Game<S, M, P>, level: LevelDef<P>, seed: number, policy: LimitPolicy = 'soft') {
    this.game = game;
    this.level = level;
    this.seed = seed;
    this.policy = policy;
    this.optimum = game.optimum(level.params);
    this.states = [game.generate(level.params, seed)];
  }

  get state(): S {
    return this.states[this.states.length - 1];
  }
  get log(): readonly M[] {
    return this.moves;
  }
  /** Sum of move costs so far (weighings, opened cells, questions...). */
  get count(): number {
    return this.costs.reduce((a, b) => a + b, 0);
  }
  get solved(): boolean {
    return this.game.isSolved(this.state);
  }
  get over(): boolean {
    return this.solved || (this.game.isOver?.(this.state) ?? false);
  }
  /** Costed moves are blocked once the hard limit is reached; a free final answer is still allowed. */
  /** The hard limit for this attempt, or null when the track does not enforce one. */
  get hardLimit(): number | null {
    if (this.policy === 'optimum') return this.optimum;
    if (this.policy === 'hard') return this.level.limit ?? Math.floor(this.optimum * 1.2);
    return null;
  }
  get outOfMoves(): boolean {
    const h = this.hardLimit;
    return h !== null && this.count >= h;
  }
  get stars(): 0 | 1 | 2 | 3 {
    return starsFor(this.count, this.optimum, this.solved, this.game.starCap?.(this.state) ?? 3);
  }

  /** Checks a move and applies it if allowed. */
  play(m: M): PlayResult<M> {
    const s = this.state;
    if (this.solved || (this.game.isOver?.(s) ?? false)) return { kind: 'over' };
    const legal = this.game.isLegal ? this.game.isLegal(s, m) : isMove(this.game, this.game.legalMoves(s), m);
    if (!legal) return { kind: 'illegal' };
    const cost = this.game.cost?.(s, m) ?? 1;
    const h = this.hardLimit;
    if (h !== null && cost > 0 && this.count + cost > h) return { kind: 'over' };
    if (this.level.check === 'follow') {
      const expected = this.game.expected(s);
      if (!isMove(this.game, expected, m)) {
        this.mistakes++;
        return { kind: 'off-algorithm', expected };
      }
    }
    this.states.push(this.game.apply(s, m));
    this.moves.push(m);
    this.costs.push(cost);
    return { kind: 'applied' };
  }

  /** F6: take back the last move. */
  undo(): boolean {
    if (this.moves.length === 0) return false;
    this.states.pop();
    this.moves.pop();
    this.costs.pop();
    return true;
  }

  /** F6: start the same instance again. */
  restart(): void {
    this.states.length = 1;
    this.moves.length = 0;
    this.costs.length = 0;
    this.mistakes = 0;
  }
}

/** Seed plus move log fully restores a game (so a result can be replayed and checked). */
export function replay<S, M, P>(game: Game<S, M, P>, params: P, seed: number, log: readonly M[]): S {
  let s = game.generate(params, seed);
  for (const m of log) s = game.apply(s, m);
  return s;
}
