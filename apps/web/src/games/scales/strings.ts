/**
 * The few Scales strings the catalog needs before the game chunk loads (picture label, bag letters).
 * Kept tiny on purpose: the full texts live in content/<lang>/scales.json and load with the game.
 */
import type { Lang } from '../../lib/i18n.svelte.ts';

export const STRINGS: Record<Lang, { art: string; letters: string }> = {
  ru: { art: 'Весы с мешочками', letters: 'АБВГДЕЖЗ' },
  uk: { art: 'Терези з мішечками', letters: 'АБВГДЕЖЗ' },
  pl: { art: 'Waga z woreczkami', letters: 'ABCDEFGH' },
  en: { art: 'Scales with bags', letters: 'ABCDEFGH' },
};
