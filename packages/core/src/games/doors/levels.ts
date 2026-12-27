import type { LevelDef } from '../../engine/game.ts';
import type { DoorsParams } from './model.ts';

/** Level ladder. Strings live in content/<lang>/doors.json. */
export const doorsLevels: LevelDef<DoorsParams>[] = [
  { id: 'toy8', band: '3-6', check: 'result', limit: null, params: { task: 'toy', n: 8, adversary: false } },
  { id: 'number100', band: '7-10', check: 'result', limit: 7, params: { task: 'number', n: 100, adversary: true } },
  { id: 'first15', band: '10-14', check: 'result', limit: 4, params: { task: 'lowerBound', n: 15, adversary: true } },
  {
    id: 'ship10',
    band: 'student',
    check: 'result',
    limit: 6,
    params: { task: 'capacity', n: 10, adversary: false, weights: [7, 2, 5, 10, 8, 3, 6, 4, 9, 1], days: 4 },
  },
  { id: 'peak12', band: 'interview', check: 'result', limit: 4, params: { task: 'peak', n: 12, adversary: true } },
  { id: 'liar100', band: 'senior', check: 'result', limit: 11, params: { task: 'liar', n: 100, adversary: true } },
];
