import type { LevelDef } from '../../engine/game.ts';
import type { MazeParams } from './model.ts';

/**
 * Level ladder. Strings live in content/<lang>/maze.json.
 * Limits: wave allows no mistakes; the others are the reference algorithm's worst tie order
 * (checked in test/maze.test.ts).
 */
export const mazeLevels: LevelDef<MazeParams>[] = [
  {
    id: 'carrot',
    band: '3-6',
    check: 'result',
    limit: null,
    params: { task: 'walk', map: ['S..#..', '.#.#.#', '.#....', '.##.#.', '....#G'] },
  },
  {
    id: 'wave',
    band: '7-10',
    check: 'result',
    limit: 15,
    params: { task: 'wave', map: ['...#...', '.#.#.#.', '.#S..#.', '.###.#.', '...#..G', '.#...#.'] },
  },
  {
    id: 'fog',
    band: '10-14',
    check: 'result',
    limit: 24,
    params: {
      task: 'bfs',
      map: ['.........', '.#######.', '.#.....#.', '.#.###.#.', 'S..#G..#.', '####.###.', '.........'],
    },
  },
  {
    id: 'swamp',
    band: 'student',
    check: 'follow',
    limit: 26,
    params: { task: 'dijkstra', map: ['S.~~...', '.#~~.#.', '..~..#.', '##~#...', '...~~#.', '.#.~~.G'] },
  },
  {
    id: 'portals',
    band: 'interview',
    check: 'follow',
    limit: 29,
    params: { task: 'zeroOne', map: ['S..#a..', '.#.#.#.', '.#...#.', 'a##.#b.', '...#...', '.#b#..G'] },
  },
  {
    id: 'astar',
    band: 'senior',
    check: 'follow',
    limit: 23,
    params: {
      task: 'astar',
      map: ['S.......', '........', '~~~..~~~', '~~~..~~~', '........', '........', 'G.......', '........'],
    },
  },
];
