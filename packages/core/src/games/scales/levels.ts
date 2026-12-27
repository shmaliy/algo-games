import type { LevelDef } from '../../engine/game.ts';
import type { ScalesParams } from './model.ts';

/** Level ladder. Strings live in content/<lang>/scales.json. */
export const scalesLevels: LevelDef<ScalesParams>[] = [
  { id: 'sort3', band: '3-6', check: 'result', limit: null, params: { n: 3, task: 'sort', adversary: false } },
  { id: 'max5', band: '7-10', check: 'result', limit: 4, params: { n: 5, task: 'max', adversary: false } },
  { id: 'sort4', band: '10-14', check: 'result', limit: 5, params: { n: 4, task: 'sort', adversary: true } },
  { id: 'maxmin6', band: 'student', check: 'result', limit: 7, params: { n: 6, task: 'maxmin', adversary: true } },
  { id: 'second8', band: 'interview', check: 'result', limit: 9, params: { n: 8, task: 'second', adversary: true } },
  { id: 'sort5', band: 'senior', check: 'result', limit: 7, params: { n: 5, task: 'sort', adversary: true } },
  { id: 'median5', band: 'senior', check: 'result', limit: 6, params: { n: 5, task: 'median', adversary: true } },
];
