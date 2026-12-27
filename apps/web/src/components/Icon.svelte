<script lang="ts">
  type Name = 'undo' | 'restart' | 'back' | 'check' | 'scales' | 'order' | 'next' | 'voice' | 'crown' | 'door' | 'search' | 'star';
  let { name, size = 22 }: { name: Name; size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#if name === 'undo'}
    <path d="M9 14 4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" />
  {:else if name === 'restart'}
    <path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" />
  {:else if name === 'back'}
    <path d="M15 18 9 12l6-6" />
  {:else if name === 'next'}
    <path d="M9 18l6-6-6-6" />
  {:else if name === 'check'}
    <path d="M20 6 9 17l-5-5" />
  {:else if name === 'scales'}
    <path d="M12 3v18M7 21h10M4 7h16" /><path d="M4 7l-3 7a3.5 3.5 0 0 0 6 0L4 7ZM20 7l-3 7a3.5 3.5 0 0 0 6 0l-3-7Z" />
  {:else if name === 'order'}
    <rect x="2" y="14" width="5" height="7" rx="1" /><rect x="9.5" y="10" width="5" height="11" rx="1" /><rect x="17" y="5" width="5" height="16" rx="1" />
  {:else if name === 'voice'}
    <path d="M11 5 6 9H2v6h4l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
  {:else if name === 'door'}
    <path d="M6 21V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17M3 21h18" /><circle cx="14.5" cy="12.5" r="0.6" fill="currentColor" />
  {:else if name === 'search'}
    <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
  {:else if name === 'star'}
    <path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9L12 3Z" />
  {:else if name === 'crown'}
    <path d="M3 18h18M4 8l4 5 4-8 4 8 4-5-1.5 10h-13L4 8Z" />
  {/if}
</svg>
