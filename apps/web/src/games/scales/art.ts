/** Shared look of Scales: flat coloured discs; letters for readers, simple shapes for toddlers. */
export const COLORS = ['#ef5a48', '#ffb020', '#22a06b', '#4f7cff', '#9b6bff', '#2cc4b0', '#ec4899', '#64748b'];
/** Letter colour on each disc, chosen for contrast (dark on the light ones). */
export const INKS = ['#fff', '#111', '#fff', '#fff', '#fff', '#111', '#fff', '#fff'];

/** Toddlers do not read: each bag's label carries a simple shape instead of a letter. */
export const EMBLEMS = [
  'M0,-6 A6,6 0 1 1 0,6 A6,6 0 1 1 0,-6Z', // circle
  'M0,-6.5 L6.5,5 L-6.5,5Z', // triangle
  'M0,-7 L2,-2.2 L7,-2.2 L3,1 L4.5,6.2 L0,3.2 L-4.5,6.2 L-3,1 L-7,-2.2 L-2,-2.2Z', // star
  'M0,6 C-7.5,0 -6,-6.5 0,-2.8 C6,-6.5 7.5,0 0,6Z', // heart
  'M-5.2,-5.2 H5.2 V5.2 H-5.2Z', // square
  'M0,-7 L5.8,0 L0,7 L-5.8,0Z', // diamond
  'M-6,-2.2 H-2.2 V-6 H2.2 V-2.2 H6 V2.2 H2.2 V6 H-2.2 V2.2 H-6Z', // cross
  'M-6.5,3 A6.5,6.5 0 0 1 6.5,3Z', // half moon
];

export type SackStyle = 'kids' | 'plain';
