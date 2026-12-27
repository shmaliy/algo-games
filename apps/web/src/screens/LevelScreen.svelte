<script lang="ts">
  import { loadGame } from '../lib/loadGame.ts';
  import type { Track } from '../lib/tracks.ts';
  import LevelPlay from './LevelPlay.svelte';

  let { game, level, track }: { game: string; level: string; track: Track } = $props();
  const mod = $derived(loadGame(game));
</script>

{#await mod then m}
  {@const def = m.levels.find((l) => l.id === level)}
  {#if def}<LevelPlay {m} {def} {track} />{/if}
{/await}
