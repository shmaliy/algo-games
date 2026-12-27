<script lang="ts">
  import { i18n } from '../../lib/i18n.svelte.ts';
  import type { Track } from '../../lib/tracks.ts';
  import Balance from './Balance.svelte';
  import Sack from './Sack.svelte';
  import { STRINGS } from './strings.ts';

  /** Catalog picture: the game scene itself. */
  let { track }: { track: Track } = $props();
  const style = $derived(track === 'kids' ? 'kids' : 'plain');
  const S = $derived(STRINGS[i18n.lang]);
</script>

<svg viewBox="0 40 400 262" role="img" aria-label={S.art}>
  <Balance left={0} right={3} tilt={-8} {style} letters={S.letters} />
  {#each [1, 2, 4] as i, j}
    <g transform="translate({128 + j * 72} 268) scale(1.3)"><Sack {i} {style} letter={S.letters[i]} /></g>
  {/each}
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
    max-height: 300px;
  }
</style>
