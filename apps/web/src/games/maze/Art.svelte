<script lang="ts">
  import { i18n } from '../../lib/i18n.svelte.ts';
  import type { Track } from '../../lib/tracks.ts';
  import Glyph from './Glyph.svelte';

  /** Catalog picture: a small maze with grass, swamp and walls, the hare's path to the carrot. */
  let {}: { track: Track } = $props();
  const ART: Record<string, string> = {
    ru: 'Поле из клеток, заяц и морковка',
    uk: 'Поле з клітинок, заєць і морквина',
    pl: 'Plansza z pól, zając i marchewka',
    en: 'A grid of cells, a hare and a carrot',
  };
  // '.' grass, '~' swamp, '#' wall, 'S' hare, 'G' carrot
  const MAP = ['S..#...', '.#.#~~.', '.#...~.', '...#..G'];
  const PATH = [0, 1, 2, 9, 16, 17, 18, 25, 26, 27];
  const C = 46;
  const G = 6;
  const X = (i: number) => 32 + (i % 7) * (C + G);
  const Y = (i: number) => 26 + ((i / 7) | 0) * (C + G);
  const cells = MAP.join('').split('');
</script>

<svg class="art" viewBox="0 0 400 262" role="img" aria-label={ART[i18n.lang]}>
  {#each cells as ch, i}
    <rect x={X(i)} y={Y(i)} width={C} height={C} rx="8" fill={ch === '#' ? '#1f2937' : ch === '~' ? '#ccefe8' : PATH.includes(i) ? '#dbe5ff' : '#fff'} />
  {/each}
  <polyline points={PATH.map((i) => `${X(i) + C / 2},${Y(i) + C / 2}`).join(' ')} fill="none" stroke="#4f7cff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" />
  <svg x={X(0) + 5} y={Y(0) + 5} width={C - 10} height={C - 10}><Glyph kind="hare" /></svg>
  <svg x={X(27) + 5} y={Y(27) + 5} width={C - 10} height={C - 10}><Glyph kind="carrot" /></svg>
</svg>

<style>
  .art {
    width: 100%;
    height: auto;
    display: block;
    max-height: 300px;
  }
</style>
