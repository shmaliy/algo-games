import { describe, expect, it } from 'vitest';
import { Session, replay } from '../src/engine/session.ts';
import { nextInt, seedRng, type RngState } from '../src/engine/rng.ts';
import {
  HEURISTICS,
  bfsLimit,
  distancesFrom,
  heuristic,
  maze,
  mazeLevels,
  mazeWorst,
  openedPath,
  parentPath,
  parseMap,
  simulate,
  tapMove,
  trueDist,
  type MazeMove,
  type MazeState,
} from '../src/games/maze/index.ts';

const level = (id: string) => mazeLevels.find((l) => l.id === id)!;
const cellOf = (m: MazeMove) => (m.t === 'heur' ? -1 : m.cell);

/** Plays a level with a chooser; returns the final state and the costed move count. */
function playOut(id: string, choose: (s: MazeState) => MazeMove) {
  const p = level(id).params;
  let s = maze.generate(p, 1);
  let k = 0;
  while (!s.result) {
    const m = choose(s);
    expect(maze.isLegal!(s, m)).toBe(true);
    k += maze.cost!(s, m);
    s = maze.apply(s, m);
    if (k > 500) throw new Error('runaway');
  }
  return { s, k };
}

/** Picks uniformly among the reference moves. */
function follower(seed: number) {
  let rng: RngState = seedRng(seed);
  return (s: MazeState): MazeMove => {
    const e = maze.expected(s);
    let r: number;
    [r, rng] = nextInt(rng, e.length);
    return e[r];
  };
}

describe('Maze: maps and limits', () => {
  it('every map parses, the carrot is reachable', () => {
    for (const l of mazeLevels) {
      const m = parseMap(l.params.map);
      expect(trueDist(l.params.map)[m.goal]).toBeLessThan(Infinity);
    }
  });
  it('optimum and limits match the level table', () => {
    const opt = Object.fromEntries(mazeLevels.map((l) => [l.id, maze.optimum(l.params)]));
    expect(opt).toEqual({ carrot: 9, wave: 15, fog: 23, swamp: 23, portals: 28, astar: 16 });
    expect(level('wave').limit).toBe(opt.wave);
    expect(level('fog').limit).toBe(bfsLimit(level('fog').params.map));
    for (const id of ['swamp', 'portals', 'astar']) expect(level(id).limit).toBe(mazeWorst(level(id).params));
  });
  it('teleports are free and used by the shortest route', () => {
    const p = level('portals').params;
    const m = parseMap(p.map);
    expect(trueDist(p.map)[m.goal]).toBeLessThan(distancesFrom(m, m.start, false)[m.goal]);
  });
});

describe('Maze: young bands are checked by the result', () => {
  it('carrot: any walk reaches the carrot, a shortest one in 9 steps', () => {
    const toGoal = (s: MazeState) => distancesFrom(s, s.goal);
    const { s, k } = playOut('carrot', (st) => {
      const d = toGoal(st);
      return maze.legalMoves(st).find((m) => d[cellOf(m)] < d[st.pos])!;
    });
    expect(s.result!.ok).toBe(true);
    expect(k).toBe(9);
  });
  it('carrot: walls cannot be entered and steps are one cell', () => {
    const s = maze.generate(level('carrot').params, 1);
    expect(maze.isLegal!(s, { t: 'step', cell: 7 })).toBe(false); // wall below-right
    expect(maze.isLegal!(s, { t: 'step', cell: 2 })).toBe(false); // two cells away
    expect(maze.isLegal!(s, { t: 'step', cell: 1 })).toBe(true);
  });
  it('wave: painting layer by layer reaches the optimum; a wrong cell is a mistake', () => {
    const ses = new Session(maze, level('wave'), 1, 'soft');
    const d = trueDist(level('wave').params.map);
    const wrong = d.findIndex((v) => v === 3);
    ses.play({ t: 'paint', cell: wrong });
    expect(ses.state.mistakes).toBe(1);
    expect(ses.state.mark[wrong]).toBe(-1);
    ses.restart();
    const goalFirst = (st: MazeState) => (a: MazeMove, b: MazeMove) => +(cellOf(b) === st.goal) - +(cellOf(a) === st.goal);
    while (!ses.over) ses.play(maze.expected(ses.state).sort(goalFirst(ses.state))[0]);
    expect(ses.solved).toBe(true);
    expect(ses.stars).toBe(3);
  });
  it('fog: breadth-first opening finds the shortest path within the limit on every tie order', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const { s, k } = playOut('fog', follower(seed));
      expect(s.result!.ok).toBe(true);
      expect(k).toBeLessThanOrEqual(level('fog').limit!);
      expect(openedPath(s)!.length - 1).toBe(s.result!.best);
    }
  });
  it('fog: a long way round does not count until a shortest path is opened', () => {
    let s = maze.generate(level('fog').params, 1);
    const p = parseMap(level('fog').params.map);
    // walk the outer ring: up the left column, along the top, down the right, along the bottom
    const ring: number[] = [];
    for (let y = 3; y >= 0; y--) ring.push(y * p.w);
    for (let x = 1; x < p.w; x++) ring.push(x);
    for (let y = 1; y < p.h; y++) ring.push(y * p.w + p.w - 1);
    for (let x = p.w - 2; x >= 4; x--) ring.push(6 * p.w + x);
    for (const c of [...ring.filter((c) => c !== p.start && p.cells[c] !== 2), 5 * p.w + 4, p.goal]) {
      if (maze.isLegal!(s, { t: 'open', cell: c })) s = maze.apply(s, { t: 'open', cell: c });
    }
    expect(s.open[p.goal]).toBe(true);
    expect(s.result).toBeNull();
  });
  it('fog: unseen cells cannot be opened', () => {
    const s = maze.generate(level('fog').params, 1);
    expect(s.seen[s.goal]).toBe(true);
    expect(maze.isLegal!(s, { t: 'open', cell: s.goal })).toBe(false);
    expect(maze.isLegal!(s, { t: 'open', cell: s.start + 1 })).toBe(true);
  });
});

describe('Maze: Dijkstra and 0-1 BFS follow the reference', () => {
  for (const id of ['swamp', 'portals']) {
    it(`${id}: any order among the nearest cells finds the shortest path`, () => {
      for (let seed = 1; seed <= 60; seed++) {
        const { s, k } = playOut(id, follower(seed));
        expect(s.result!.ok).toBe(true);
        expect(k).toBeLessThanOrEqual(level(id).limit!);
        expect(k).toBeGreaterThanOrEqual(maze.optimum(level(id).params));
        const path = parentPath(s);
        expect(path[0]).toBe(s.start);
        expect(path.at(-1)).toBe(s.goal);
      }
    });
  }
  it('swamp: taking a farther cell is an off-algorithm move and is not applied', () => {
    const ses = new Session(maze, level('swamp'), 1, 'soft');
    for (let i = 0; i < 3; i++) ses.play(maze.expected(ses.state)[0]);
    const s = ses.state;
    const far = s.g.findIndex((v, i) => v >= 5 && v < Infinity && !s.open[i]);
    expect(far).toBeGreaterThanOrEqual(0);
    expect(ses.play({ t: 'take', cell: far }).kind).toBe('off-algorithm');
    expect(ses.mistakes).toBe(1);
    expect(ses.log.length).toBe(3);
  });
  it('portals: a teleport twin joins the queue at the same distance', () => {
    let s = maze.generate(level('portals').params, 1);
    const p = parseMap(level('portals').params.map);
    const a = p.tpName.indexOf('a');
    while (!s.open[a]) s = maze.apply(s, maze.expected(s)[0]);
    expect(s.g[p.tp[a]]).toBe(s.g[a]);
  });
});

describe('Maze: A* and its heuristics', () => {
  const p = level('astar').params;
  it('Manhattan and Euclid never overestimate; triple Manhattan does', () => {
    const m = parseMap(p.map);
    const toGoal = distancesFrom(m, m.goal);
    const over = (h: (typeof HEURISTICS)[number]) => toGoal.some((v, i) => v < Infinity && heuristic(h, m, i) > v + 1e-9);
    expect(over('zero')).toBe(false);
    expect(over('euclid')).toBe(false);
    expect(over('manhattan')).toBe(false);
    expect(over('greedy')).toBe(true);
  });
  it('the heuristic decides how many cells are opened and whether the path is shortest', () => {
    const run = (h: (typeof HEURISTICS)[number]) => {
      let s = maze.apply(maze.generate(p, 1), { t: 'heur', h });
      while (!s.result) s = maze.apply(s, maze.expected(s)[0]);
      return s.result;
    };
    expect(run('manhattan').ok).toBe(true);
    expect(run('euclid').ok).toBe(true);
    expect(run('zero').ok).toBe(true);
    expect(run('greedy').ok).toBe(false);
    expect(simulate(p, 'zero', true)).toBeGreaterThan(level('astar').limit!);
    expect(simulate(p, 'manhattan', false)).toBeLessThanOrEqual(level('astar').limit!);
  });
  it('choosing a heuristic is free and any one is allowed', () => {
    const ses = new Session(maze, level('astar'), 1, 'soft');
    expect(ses.play({ t: 'heur', h: 'euclid' }).kind).toBe('applied');
    expect(ses.count).toBe(0);
    expect(maze.isLegal!(ses.state, { t: 'heur', h: 'zero' })).toBe(false);
  });
  it('cells cannot be taken before a heuristic is chosen', () => {
    const s = maze.generate(p, 1);
    expect(maze.isLegal!(s, { t: 'take', cell: 1 })).toBe(false);
  });
});

describe('Maze: sessions and replay', () => {
  it('seed and log restore the game exactly', () => {
    const l = level('swamp');
    const ses = new Session(maze, l, 7, 'soft');
    for (let i = 0; i < 6; i++) ses.play(maze.expected(ses.state)[0]);
    const r = replay(maze, l.params, 7, ses.log);
    expect(r.g).toEqual(ses.state.g);
    expect(r.open).toEqual(ses.state.open);
  });
  it('a tap maps to the task move', () => {
    const s = maze.generate(level('fog').params, 1);
    expect(tapMove(s, 3)).toEqual({ t: 'open', cell: 3 });
  });
});
