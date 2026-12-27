<svelte:options namespace="svg" />

<script lang="ts">
  import Sack from './Sack.svelte';
  import type { SackStyle } from './art.ts';

  /** left/right: weight index in each pan or null; tilt: degrees, negative = left pan is heavier. */
  let { left, right, tilt, style, letters }: { left: number | null; right: number | null; tilt: number; style: SackStyle; letters: string } = $props();
  const dy = $derived(140 * Math.sin((tilt * Math.PI) / 180));
</script>

<!-- post and foot -->
<path d="M200,70 V232 M150,232 H250" stroke="#111" stroke-width="4" stroke-linecap="round" fill="none" />
<!-- beam -->
<g class="mv" style:transform="rotate({tilt}deg)" style:transform-origin="200px 70px">
  <path d="M60,70 H340" stroke="#111" stroke-width="4" stroke-linecap="round" />
</g>
<circle cx="200" cy="70" r="7" fill="#fff" stroke="#111" stroke-width="3.5" />
<!-- pans hang from the beam ends -->
{#each [{ x: 60, w: left, s: -1 }, { x: 340, w: right, s: 1 }] as p}
  <g class="mv" style:transform="translateY({p.s * dy}px)">
    <path d="M{p.x},70 L{p.x - 46},152 M{p.x},70 L{p.x + 46},152" stroke="#c4c7cf" stroke-width="1.6" fill="none" />
    {#if p.w !== null}<g transform="translate({p.x} 137) scale(1.15)"><Sack i={p.w} {style} letter={letters[p.w]} /></g>{/if}
    <path d="M{p.x - 52},152 Q{p.x},176 {p.x + 52},152" stroke="#111" stroke-width="3.5" stroke-linecap="round" fill="none" />
  </g>
{/each}

<style>
  .mv {
    transition: transform 0.6s cubic-bezier(0.3, 1.3, 0.5, 1);
  }
</style>
