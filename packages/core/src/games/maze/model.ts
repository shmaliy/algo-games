import type { Game } from '../../engine/game.ts';
import { seedRng, type RngState } from '../../engine/rng.ts';

/**
 * Maze: shortest paths on a grid. Grass costs 1 to enter, swamp 5, walls block;
 * a teleport takes you to its twin for free.
 *
 * Tasks
 * - walk:     lead the hare to the carrot, one cell at a time.
 * - wave:     paint cells layer by layer: 1 step away, 2 steps away… (breadth-first search).
 * - bfs:      the map is under fog; open cells next to opened ones until the opened part
 *             holds a shortest path to the carrot. Fewer openings is better (BFS vs DFS).
 * - dijkstra: take the next cell from the queue — always the nearest one (Dijkstra).
 * - zeroOne:  the same with free teleports (0-1 BFS on a deque).
 * - astar:    pick a heuristic, then take the cell with the least g + h, within K openings (A*).
 *
 * Maps are fixed per level, written as rows: '.' grass, '~' swamp, '#' wall, 'S' start,
 * 'G' goal, lowercase letters are teleport pairs (grass cells).
 */

export type MazeTask = 'walk' | 'wave' | 'bfs' | 'dijkstra' | 'zeroOne' | 'astar';
export type Heuristic = 'zero' | 'euclid' | 'manhattan' | 'greedy';
export const HEURISTICS: readonly Heuristic[] = ['zero', 'euclid', 'manhattan', 'greedy'];

export interface MazeParams {
  task: MazeTask;
  map: string[];
}

export const GRASS = 0;
export const SWAMP = 1;
export const WALL = 2;

export interface MazeResult {
  ok: boolean;
  /** Cost of the path found (steps or weight). */
  cost: number;
  /** Cost of a shortest path. */
  best: number;
}

export interface MazeState {
  readonly task: MazeTask;
  readonly w: number;
  readonly h: number;
  readonly cells: readonly number[];
  /** Twin of a teleport cell, or -1. */
  readonly tp: readonly number[];
  /** Teleport letter for drawing, '' for none. */
  readonly tpName: readonly string[];
  readonly start: number;
  readonly goal: number;
  /** walk: where the hare is and where it has been. */
  readonly pos: number;
  readonly path: readonly number[];
  /** wave: painted distance of each cell, -1 if not painted. */
  readonly mark: readonly number[];
  readonly mistakes: number;
  /** wave: the last wrongly painted cell, -1 if the last move was right. */
  readonly miss: number;
  /** bfs: opened cells; dijkstra/zeroOne/astar: cells taken from the queue. */
  readonly open: readonly boolean[];
  /** bfs: cells whose type the player can see. */
  readonly seen: readonly boolean[];
  /** Tentative distance from the start (Infinity when not reached). */
  readonly g: readonly number[];
  readonly parent: readonly number[];
  readonly heur: Heuristic | null;
  readonly rng: RngState;
  readonly result: MazeResult | null;
}

export type MazeMove =
  | { t: 'step'; cell: number }
  | { t: 'paint'; cell: number }
  | { t: 'open'; cell: number }
  | { t: 'take'; cell: number }
  | { t: 'heur'; h: Heuristic };

// ---------------------------------------------------------------- map and graph

interface Parsed {
  w: number;
  h: number;
  cells: number[];
  tp: number[];
  tpName: string[];
  start: number;
  goal: number;
}

const parsed = new Map<string, Parsed>();

export function parseMap(map: string[]): Parsed {
  const key = map.join('\n');
  const hit = parsed.get(key);
  if (hit) return hit;
  const h = map.length;
  const w = map[0].length;
  const cells: number[] = [];
  const tpName: string[] = [];
  const pairs = new Map<string, number[]>();
  let start = -1;
  let goal = -1;
  map.forEach((row, y) => {
    if (row.length !== w) throw new Error(`maze row ${y} has length ${row.length}, expected ${w}`);
    [...row].forEach((ch, x) => {
      const i = y * w + x;
      cells.push(ch === '#' ? WALL : ch === '~' ? SWAMP : GRASS);
      tpName.push(/[a-z]/.test(ch) ? ch : '');
      if (ch === 'S') start = i;
      if (ch === 'G') goal = i;
      if (/[a-z]/.test(ch)) pairs.set(ch, [...(pairs.get(ch) ?? []), i]);
    });
  });
  const tp = Array(w * h).fill(-1);
  for (const [name, at] of pairs) {
    if (at.length !== 2) throw new Error(`teleport ${name} needs exactly two cells`);
    tp[at[0]] = at[1];
    tp[at[1]] = at[0];
  }
  if (start < 0 || goal < 0) throw new Error('maze needs S and G');
  const p = { w, h, cells, tp, tpName, start, goal };
  parsed.set(key, p);
  return p;
}

type Grid = { readonly w: number; readonly h: number; readonly cells: readonly number[]; readonly tp: readonly number[] };

/** Moves out of a cell: [neighbour, cost to enter]. */
export function edges(m: Grid, i: number, teleports = true): [number, number][] {
  const out: [number, number][] = [];
  const x = i % m.w;
  const y = (i / m.w) | 0;
  const add = (j: number) => {
    if (m.cells[j] !== WALL) out.push([j, m.cells[j] === SWAMP ? 5 : 1]);
  };
  if (y > 0) add(i - m.w);
  if (x < m.w - 1) add(i + 1);
  if (y < m.h - 1) add(i + m.w);
  if (x > 0) add(i - 1);
  if (teleports && m.tp[i] >= 0) out.push([m.tp[i], 0]);
  return out;
}

/** Exact distances from a cell (Dijkstra over the whole map). */
export function distancesFrom(m: Grid, src: number, teleports = true): number[] {
  const n = m.w * m.h;
  const d = Array(n).fill(Infinity);
  const done = Array(n).fill(false);
  d[src] = 0;
  for (;;) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!done[i] && d[i] < Infinity && (u < 0 || d[i] < d[u])) u = i;
    if (u < 0) break;
    done[u] = true;
    for (const [v, c] of edges(m, u, teleports)) if (d[u] + c < d[v]) d[v] = d[u] + c;
  }
  return d;
}

const distCache = new Map<string, number[]>();
/** Distances from the start of a level's map. */
export function trueDist(map: string[]): number[] {
  const key = map.join('\n');
  let d = distCache.get(key);
  if (!d) {
    const p = parseMap(map);
    d = distancesFrom(p, p.start);
    distCache.set(key, d);
  }
  return d;
}

export function heuristic(name: Heuristic, m: Pick<Parsed, 'w' | 'goal'>, i: number): number {
  const dx = Math.abs((i % m.w) - (m.goal % m.w));
  const dy = Math.abs(((i / m.w) | 0) - ((m.goal / m.w) | 0));
  switch (name) {
    case 'zero':
      return 0;
    case 'euclid':
      return Math.hypot(dx, dy);
    case 'manhattan':
      return dx + dy;
    case 'greedy':
      return 3 * (dx + dy);
  }
}

export const EPS = 1e-9;

/**
 * The level's optimum. walk: steps of a shortest path. wave and bfs: every cell strictly closer
 * than the carrot, then the carrot. Queue tasks: the reference algorithm with the luckiest tie
 * order (the carrot first, then the deepest cell); A* with the Manhattan heuristic.
 */
export function mazeOptimum(p: MazeParams): number {
  const m = parseMap(p.map);
  const d = trueDist(p.map);
  const best = d[m.goal];
  switch (p.task) {
    case 'walk':
      return best;
    case 'wave':
    case 'bfs':
      return d.filter((v, i) => v < best && i !== m.start).length + 1;
    default:
      return simulate(p, 'manhattan', true);
  }
}

/** Openings of the reference algorithm with the unluckiest tie order (the carrot last). */
export function mazeWorst(p: MazeParams, h: Heuristic = 'manhattan'): number {
  return simulate(p, h, false);
}

/** Runs the reference algorithm to the end; returns the number of costed moves. */
export function simulate(p: MazeParams, h: Heuristic, lucky: boolean): number {
  let s = maze.generate(p, 1);
  let k = 0;
  if (p.task === 'astar') s = maze.apply(s, { t: 'heur', h });
  while (!s.result) {
    const cells = maze.expected(s).map((x) => (x as { cell: number }).cell);
    const rank = (i: number) => (i === s.goal ? 1e9 : 0) + s.g[i];
    cells.sort((a, b) => (lucky ? rank(b) - rank(a) : rank(a) - rank(b)) || a - b);
    s = maze.apply(s, moveFor(s, cells[0])!);
    k++;
  }
  return k;
}

/** bfs: what plain breadth-first search may open in the worst case — the level's opening limit. */
export function bfsLimit(map: string[]): number {
  const m = parseMap(map);
  const d = trueDist(map);
  return d.filter((v, i) => v <= d[m.goal] && i !== m.start).length;
}

// ---------------------------------------------------------------- helpers on state

export const passable = (s: MazeState, i: number) => i >= 0 && i < s.cells.length && s.cells[i] !== WALL;

/** wave: the layer being painted — the least distance among unpainted reachable cells. */
export function waveLayer(s: MazeState, d: readonly number[]): number {
  let L = Infinity;
  for (let i = 0; i < d.length; i++) if (s.mark[i] < 0 && d[i] < L) L = d[i];
  return L;
}

/** Priority of a queued cell: distance, or distance plus heuristic for A*. */
export function priority(s: MazeState, i: number): number {
  return s.g[i] + (s.task === 'astar' && s.heur ? heuristic(s.heur, s, i) : 0);
}

/** Cells waiting in the queue (reached, not taken). */
export function queue(s: MazeState): number[] {
  const out: number[] = [];
  for (let i = 0; i < s.g.length; i++) if (!s.open[i] && s.g[i] < Infinity) out.push(i);
  return out;
}

/** bfs: shortest path inside the opened cells, or null. */
export function openedPath(s: MazeState): number[] | null {
  const n = s.cells.length;
  const prev = Array(n).fill(-1);
  const d = Array(n).fill(Infinity);
  d[s.start] = 0;
  const q = [s.start];
  for (let k = 0; k < q.length; k++) {
    const u = q[k];
    for (const [v] of edges(s, u)) {
      if (!s.open[v] || d[v] < Infinity) continue;
      d[v] = d[u] + 1;
      prev[v] = u;
      q.push(v);
    }
  }
  if (d[s.goal] === Infinity) return null;
  const path = [s.goal];
  while (path[0] !== s.start) path.unshift(prev[path[0]]);
  return path;
}

/** The path recorded by the queue tasks (parents from the goal back to the start). */
export function parentPath(s: MazeState, to = s.goal): number[] {
  if (s.g[to] === Infinity) return [];
  const path = [to];
  while (path[0] !== s.start && path.length <= s.cells.length) path.unshift(s.parent[path[0]]);
  return path;
}

function relax(s: { g: number[]; parent: number[]; open: boolean[] } & Grid, u: number) {
  for (const [v, c] of edges(s, u)) {
    if (s.open[v]) continue;
    if (s.g[u] + c < s.g[v]) {
      s.g[v] = s.g[u] + c;
      s.parent[v] = u;
    }
  }
}

function reveal(s: { seen: boolean[] } & Grid, u: number) {
  s.seen[u] = true;
  for (const [v] of edges(s, u, false)) s.seen[v] = true;
  // walls next to the cell become visible too
  const x = u % s.w;
  const y = (u / s.w) | 0;
  if (y > 0) s.seen[u - s.w] = true;
  if (x < s.w - 1) s.seen[u + 1] = true;
  if (y < s.h - 1) s.seen[u + s.w] = true;
  if (x > 0) s.seen[u - 1] = true;
}

const isQueueTask = (t: MazeTask) => t === 'dijkstra' || t === 'zeroOne' || t === 'astar';

// ---------------------------------------------------------------- the game

const mapOf = new WeakMap<MazeState, string[]>();
/** States keep a reference to their map so distances can be looked up. */
function distOf(s: MazeState): number[] {
  return trueDist(mapOf.get(s)!);
}
function withMap(s: MazeState, map: string[]): MazeState {
  mapOf.set(s, map);
  return s;
}

export const maze: Game<MazeState, MazeMove, MazeParams> = {
  id: 'maze',

  generate(p, seed) {
    const m = parseMap(p.map);
    const n = m.w * m.h;
    const g = Array(n).fill(Infinity);
    const parent = Array(n).fill(-1);
    const open = Array(n).fill(false);
    const seen = Array(n).fill(p.task !== 'bfs');
    seen[m.goal] = true;
    const mark = Array(n).fill(-1);
    g[m.start] = 0;
    open[m.start] = p.task === 'bfs' || isQueueTask(p.task);
    mark[m.start] = 0;
    const base = { ...m, g, parent, open, seen };
    if (isQueueTask(p.task)) relax(base, m.start);
    if (p.task === 'bfs') reveal(base, m.start);
    return withMap(
      {
        task: p.task,
        w: m.w,
        h: m.h,
        cells: m.cells,
        tp: m.tp,
        tpName: m.tpName,
        start: m.start,
        goal: m.goal,
        pos: m.start,
        path: [m.start],
        mark,
        mistakes: 0,
        miss: -1,
        open,
        seen,
        g,
        parent,
        heur: null,
        rng: seedRng(seed),
        result: null,
      },
      p.map,
    );
  },

  legalMoves(s) {
    if (s.result) return [];
    if (s.task === 'astar' && !s.heur) return HEURISTICS.map((h) => ({ t: 'heur', h }));
    const out: MazeMove[] = [];
    for (let i = 0; i < s.cells.length; i++) {
      const m = moveFor(s, i);
      if (m && maze.isLegal!(s, m)) out.push(m);
    }
    return out;
  },

  isLegal(s, m) {
    if (s.result) return false;
    if (m.t === 'heur') return s.task === 'astar' && s.heur === null && HEURISTICS.includes(m.h);
    if (s.task === 'astar' && !s.heur) return false;
    const i = m.cell;
    if (!Number.isInteger(i) || !passable(s, i)) return false;
    switch (m.t) {
      case 'step':
        return s.task === 'walk' && edges(s, s.pos, false).some(([j]) => j === i);
      case 'paint':
        return s.task === 'wave' && s.mark[i] < 0;
      case 'open':
        return s.task === 'bfs' && !s.open[i] && s.seen[i] && edges(s, i).some(([j]) => s.open[j]);
      case 'take':
        return isQueueTask(s.task) && !s.open[i] && s.g[i] < Infinity;
    }
    return false;
  },

  expected(s) {
    if (s.result) return [];
    // any heuristic may be chosen; the reference then follows the chosen one
    if (s.task === 'astar' && !s.heur) return HEURISTICS.map((h) => ({ t: 'heur', h }));
    const d = distOf(s);
    if (s.task === 'walk') {
      const toGoal = distancesFrom(s, s.goal);
      return edges(s, s.pos, false)
        .filter(([j]) => toGoal[j] < toGoal[s.pos])
        .map(([j]) => ({ t: 'step', cell: j }));
    }
    if (s.task === 'wave') {
      const L = waveLayer(s, d);
      return d.flatMap((v, i) => (v === L && s.mark[i] < 0 ? [{ t: 'paint' as const, cell: i }] : []));
    }
    if (s.task === 'bfs') {
      const cand = maze.legalMoves(s);
      const best = Math.min(...cand.map((m) => d[(m as { cell: number }).cell]));
      return cand.filter((m) => d[(m as { cell: number }).cell] === best);
    }
    const q = queue(s);
    const min = Math.min(...q.map((i) => priority(s, i)));
    return q.filter((i) => priority(s, i) <= min + EPS).map((i) => ({ t: 'take', cell: i }));
  },

  apply(s, m) {
    const map = mapOf.get(s)!;
    const d = trueDist(map);
    if (m.t === 'heur') return withMap({ ...s, heur: m.h }, map);
    const i = m.cell;
    const best = d[s.goal];
    if (m.t === 'step') {
      const path = [...s.path, i];
      const result = i === s.goal ? { ok: true, cost: path.length - 1, best } : null;
      return withMap({ ...s, pos: i, path, result }, map);
    }
    if (m.t === 'paint') {
      if (d[i] !== waveLayer(s, d)) return withMap({ ...s, mistakes: s.mistakes + 1, miss: i }, map);
      const mark = [...s.mark];
      mark[i] = d[i];
      const result = i === s.goal ? { ok: true, cost: d[i], best } : null;
      return withMap({ ...s, mark, miss: -1, result }, map);
    }
    if (m.t === 'open') {
      const open = [...s.open];
      const seen = [...s.seen];
      open[i] = true;
      reveal({ ...s, seen }, i);
      const next = { ...s, open, seen };
      let result: MazeResult | null = null;
      if (open[s.goal]) {
        const p = openedPath(next);
        if (p && p.length - 1 === best) result = { ok: true, cost: best, best };
      }
      return withMap({ ...next, result }, map);
    }
    // take
    const open = [...s.open];
    const g = [...s.g];
    const parent = [...s.parent];
    open[i] = true;
    relax({ ...s, open, g, parent }, i);
    const result = i === s.goal ? { ok: Math.abs(g[i] - best) < EPS, cost: g[i], best } : null;
    return withMap({ ...s, open, g, parent, result }, map);
  },

  isSolved: (s) => s.result?.ok ?? false,
  isOver: (s) => s.result !== null,
  optimum: mazeOptimum,
  key: (m) => (m.t === 'heur' ? `h:${m.h}` : `${m.t}:${m.cell}`),
  cost: (_s, m) => (m.t === 'heur' ? 0 : 1),
};

function moveFor(s: MazeState, i: number): MazeMove | null {
  switch (s.task) {
    case 'walk':
      return { t: 'step', cell: i };
    case 'wave':
      return { t: 'paint', cell: i };
    case 'bfs':
      return { t: 'open', cell: i };
    default:
      return { t: 'take', cell: i };
  }
}

/** The move a tap on a cell makes in this task. */
export const tapMove = moveFor;
