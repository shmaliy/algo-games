<script lang="ts">
  import type { Track } from '../lib/tracks.ts';
  let { track }: { track: Track } = $props();
</script>

<!-- One flat picture per track in the colours of the game pieces (small children pick by picture). -->
<svg viewBox="0 0 160 112" aria-hidden="true">
  {#if track === 'kids'}
    <!-- stacking pyramid -->
    <rect x="77" y="12" width="6" height="86" rx="3" fill="#111" />
    <rect x="38" y="78" width="84" height="18" rx="9" fill="#ef5a48" />
    <rect x="46" y="60" width="68" height="17" rx="8.5" fill="#ffb020" />
    <rect x="54" y="43" width="52" height="16" rx="8" fill="#22a06b" />
    <rect x="62" y="27" width="36" height="15" rx="7.5" fill="#4f7cff" />
    <circle cx="80" cy="18" r="8" fill="#9b6bff" />
    <rect x="34" y="98" width="92" height="6" rx="3" fill="#111" />
  {:else if track === 'school'}
    <!-- 3 < 7 -->
    <circle cx="40" cy="56" r="26" fill="#4f7cff" />
    <text x="40" y="66" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="28" fill="#fff">3</text>
    <path d="M90,44 L72,56 L90,68" stroke="#111" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" />
    <circle cx="122" cy="56" r="26" fill="#ffb020" />
    <text x="122" y="66" text-anchor="middle" font-family="Inter, sans-serif" font-weight="700" font-size="28" fill="#111">7</text>
  {:else if track === 'student'}
    <!-- a graph with the shortest path in black -->
    <g stroke="#c4c7cf" stroke-width="3" stroke-linecap="round">
      <line x1="30" y1="58" x2="64" y2="26" /><line x1="30" y1="58" x2="62" y2="88" /><line x1="64" y1="26" x2="100" y2="38" />
      <line x1="62" y1="88" x2="100" y2="38" /><line x1="62" y1="88" x2="106" y2="88" /><line x1="106" y1="88" x2="132" y2="60" />
    </g>
    <g stroke="#111" stroke-width="4" stroke-linecap="round"><line x1="30" y1="58" x2="64" y2="26" /><line x1="64" y1="26" x2="100" y2="38" /><line x1="100" y1="38" x2="132" y2="60" /></g>
    {#each [[30, 58, '#ef5a48'], [64, 26, '#111'], [62, 88, '#c4c7cf'], [100, 38, '#111'], [106, 88, '#c4c7cf'], [132, 60, '#22a06b']] as [x, y, c]}
      <circle cx={x} cy={y} r="10" fill={c as string} />
    {/each}
  {:else}
    <!-- stopwatch: interviews are played against time -->
    <rect x="72" y="8" width="16" height="10" rx="3" fill="#111" />
    <circle cx="80" cy="62" r="40" fill="#fff" stroke="#111" stroke-width="6" />
    <path d="M80,62 L80,22 A40,40 0 0 1 114.6,42 Z" fill="#ef5a48" />
    <line x1="80" y1="62" x2="80" y2="34" stroke="#111" stroke-width="5" stroke-linecap="round" transform="rotate(60 80 62)" />
    <circle cx="80" cy="62" r="5" fill="#111" />
  {/if}
</svg>

<style>
  svg {
    width: 100%;
    height: auto;
    display: block;
  }
</style>
