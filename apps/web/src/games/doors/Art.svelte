<script lang="ts">
  import { i18n } from '../../lib/i18n.svelte.ts';
  import type { Track } from '../../lib/tracks.ts';

  /** Catalog picture: a row of doors, one open with the prize, hints on the empty ones. */
  let {}: { track: Track } = $props();
  const ART: Record<string, string> = {
    ru: 'Ряд дверей, за одной приз',
    uk: 'Ряд дверей, за одними приз',
    pl: 'Rząd drzwi, za jednymi nagroda',
    en: 'A row of doors with a prize behind one',
  };
  const C = ['#ef5a48', '#ffb020', '#22a06b', '#4f7cff', '#9b6bff'];
</script>

<svg viewBox="0 0 400 262" role="img" aria-label={ART[i18n.lang]}>
  {#each C as c, i}
    {@const x = 38 + i * 68}
    {#if i === 1}
      <!-- opened, empty: the hint points right -->
      <rect {x} y="62" width="56" height="150" rx="6" fill="#e5e7eb" />
      <path d="M{x + 16},137 h24 m-9,-9 9,9 -9,9" stroke="#111" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    {:else if i === 3}
      <!-- opened, the prize -->
      <rect {x} y="62" width="56" height="150" rx="6" fill="#fff" />
      <path d="m{x + 28},112 7,14 15,2 -11,11 3,15 -14,-7 -14,7 3,-15 -11,-11 15,-2Z" fill="#ffb020" />
    {:else}
      <rect {x} y="62" width="56" height="150" rx="6" fill={c} opacity={i === 0 ? 0.3 : 1} />
      <circle cx={x + 44} cy="140" r="4" fill="#fff" opacity={i === 0 ? 0.6 : 1} />
    {/if}
  {/each}
  <path d="M20,214 H380" stroke="#111" stroke-width="4" stroke-linecap="round" />
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
    max-height: 300px;
  }
</style>
