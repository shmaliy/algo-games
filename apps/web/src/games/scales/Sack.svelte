<svelte:options namespace="svg" />

<script lang="ts">
  import { COLORS, EMBLEMS, INKS, type SackStyle } from './art.ts';
  /** One weight: a flat disc of radius 22 centred on (0, 0). */
  let { i, style, letter }: { i: number; style: SackStyle; letter: string } = $props();
</script>

<circle r="22" fill={COLORS[i]} />
{#if style === 'kids'}
  <path d={EMBLEMS[i]} transform="scale(1.25)" fill={INKS[i]} />
{:else}
  <text y="7" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-weight="600" font-size="19" fill={INKS[i]}>{letter}</text>
{/if}
