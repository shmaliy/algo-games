import type { Track } from './tracks.ts';

/** F9: progress without registration, kept in this browser only. */
interface Saved {
  v: 1;
  track: Track | null;
  stars: Record<string, number>;
}

const KEY = 'algo-games:progress';

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      if (s && s.v === 1) return { v: 1, track: s.track ?? null, stars: s.stars ?? {} };
    }
  } catch {
    /* private mode or blocked storage: play without saving */
  }
  return { v: 1, track: null, stars: {} };
}

export const progress = $state<Saved>(load());

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* ignore */
  }
}

export function setTrack(t: Track) {
  progress.track = t;
  save();
}

export function starsOf(game: string, level: string): number {
  return progress.stars[`${game}/${level}`] ?? 0;
}

export function recordStars(game: string, level: string, n: number) {
  const k = `${game}/${level}`;
  if (n > (progress.stars[k] ?? 0)) {
    progress.stars[k] = n;
    save();
  }
}
