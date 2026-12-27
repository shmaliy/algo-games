import { BANDS, type LevelDef } from '@games/core';
import { TRACK, type Track } from './tracks.ts';
import { starsOf } from './progress.svelte.ts';

/** F2: the recommended level is the first one at or above the track's start band without 3 stars. */
export function recommended(game: string, levels: LevelDef<unknown>[], track: Track): string {
  const start = BANDS.indexOf(TRACK[track].start);
  const from = levels.filter((l) => BANDS.indexOf(l.band) >= start);
  const pick = from.find((l) => starsOf(game, l.id) < 3) ?? from[0] ?? levels[0];
  return pick.id;
}
