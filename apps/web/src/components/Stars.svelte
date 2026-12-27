<script lang="ts">
  import { fmt, ui } from '../lib/i18n.svelte.ts';
  let { n, size = 18 }: { n: number; size?: number } = $props();
</script>

<span class="stars" style:font-size="{size}px" role="img" aria-label={fmt(ui().stars.label, { n })}>
  {#each [0, 1, 2] as i}<span class:on={i < n}>★</span>{/each}
</span>

<style>
  .stars {
    letter-spacing: 1px;
    color: var(--line);
    white-space: nowrap;
    line-height: 1;
  }
  .on {
    color: var(--star);
  }
</style>
