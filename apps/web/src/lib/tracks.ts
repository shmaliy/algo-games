import type { Band, LimitPolicy } from '@games/core';

export type Track = 'kids' | 'school' | 'student' | 'senior';
export const TRACKS: readonly Track[] = ['kids', 'school', 'student', 'senior'];

/** Track table: presentation and starting point, never the mechanic. */
export const TRACK: Record<
  Track,
  { start: Band; bands: Band[]; policy: LimitPolicy; text: 'none' | 'short' | 'terms' | 'formal' }
> = {
  kids: { start: '3-6', bands: ['3-6'], policy: 'none', text: 'none' },
  school: { start: '7-10', bands: ['7-10', '10-14'], policy: 'soft', text: 'short' },
  student: { start: '10-14', bands: ['10-14', 'student'], policy: 'hard', text: 'terms' },
  senior: { start: 'interview', bands: ['interview', 'senior'], policy: 'optimum', text: 'formal' },
};

/** Whether the debrief shows pseudocode and complexity (for 11+). */
export const showsCode = (t: Track) => t === 'student' || t === 'senior';
