<script lang="ts">
  /** The hare and the carrot, flat and small; sized by the parent. */
  let { kind }: { kind: 'hare' | 'carrot' } = $props();
</script>

<svg viewBox="0 0 24 24" aria-hidden="true">
  {#if kind === 'hare'}
    <ellipse cx="9" cy="7" rx="2.3" ry="5.6" fill="#64748b" />
    <ellipse cx="15" cy="7" rx="2.3" ry="5.6" fill="#64748b" />
    <ellipse cx="9" cy="7.6" rx="0.9" ry="3.6" fill="#f9a8d4" />
    <ellipse cx="15" cy="7.6" rx="0.9" ry="3.6" fill="#f9a8d4" />
    <circle cx="12" cy="15.5" r="6.6" fill="#64748b" />
    <circle cx="9.6" cy="14.6" r="1.1" fill="#fff" />
    <circle cx="14.4" cy="14.6" r="1.1" fill="#fff" />
    <circle cx="12" cy="17.4" r="1" fill="#f9a8d4" />
  {:else}
    <path d="M12 9.5c-1.5-2.6-3.6-3.6-5.4-3.8M12 9.5c0-3 1-5.6 2.4-7M12 9.5c1.6-2 3.6-2.6 5.6-2.4" stroke="#22a06b" stroke-width="2" stroke-linecap="round" fill="none" />
    <path d="M7.6 9.6h8.8c.8 0 1.3.8 1 1.5l-4.6 10.6c-.4.9-1.6.9-2 0L6.6 11.1c-.3-.7.2-1.5 1-1.5z" fill="#f97316" />
    <path d="M9.4 13.4h2.2M10.6 16.6h1.8" stroke="#c2410c" stroke-width="1.2" stroke-linecap="round" />
  {/if}
</svg>

<style>
  svg {
    width: 100%;
    height: 100%;
    display: block;
  }
</style>
