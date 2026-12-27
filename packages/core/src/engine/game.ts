/**
 * The contract every game implements. One description of an algorithm serves move checking,
 * hints, the watch mode and the optimum. Pure TypeScript: no DOM, so a server can replay logs.
 */
export interface Game<State, Move, Params> {
  readonly id: string;
  generate(params: Params, seed: number): State;
  /** Moves allowed by the rules. */
  legalMoves(s: State): Move[];
  /** Moves the reference algorithm would make (all of them when several are equally right). */
  expected(s: State): Move[];
  apply(s: State, m: Move): State;
  isSolved(s: State): boolean;
  /** Provable optimum (moves) for levels with these parameters. */
  optimum(params: Params): number;

  /** Stable identity of a move, used for comparison and logs. */
  key(m: Move): string;
  /** Faster legality check than scanning legalMoves; defaults to membership in legalMoves. */
  isLegal?(s: State, m: Move): boolean;
  /** How much a move counts towards the score; defaults to 1. */
  cost?(s: State, m: Move): number;
  /** True when no more moves are possible (solved, or a wrong final answer). */
  isOver?(s: State): boolean;
  /** Upper bound on stars regardless of move count, e.g. 1 for a lucky unproven answer. */
  starCap?(s: State): number;
}

/** "follow": every move must be one the algorithm would make. "result": any path, answer and count are checked. */
export type CheckMode = 'follow' | 'result';

/** Age bands used for level labels, from toddlers to seniors. */
export type Band = '3-6' | '7-10' | '10-14' | 'student' | 'interview' | 'senior';
export const BANDS: readonly Band[] = ['3-6', '7-10', '10-14', 'student', 'interview', 'senior'];

export interface LevelDef<Params> {
  /** Stable id, also the key of the level's strings in content files. */
  id: string;
  band: Band;
  check: CheckMode;
  /** Move limit shown to the player; null means the level has no limit. */
  limit: number | null;
  params: Params;
}

export function isMove<M>(game: Game<unknown, M, unknown>, list: readonly M[], m: M): boolean {
  const k = game.key(m);
  return list.some((x) => game.key(x) === k);
}
