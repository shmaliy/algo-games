<script lang="ts">
  import { plural, ui, type PluralForms } from '../lib/i18n.svelte.ts';
  import type { LevelStrings } from '../lib/games.ts';
  import type { Track } from '../lib/tracks.ts';
  import Stars from '../components/Stars.svelte';
  import Icon from '../components/Icon.svelte';

  let {
    strings,
    refs,
    unit,
    track,
    stars,
    count,
    optimum,
    nextHref,
    mapHref,
    again,
  }: {
    strings: LevelStrings;
    refs?: string;
    unit: PluralForms;
    track: Track;
    stars: number;
    count: number;
    optimum: number;
    nextHref: string | null;
    mapHref: string;
    again: () => void;
  } = $props();

  let el: HTMLElement;
  $effect(() => {
    el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
</script>

<!-- F5: the term and the theory appear only here, after the action. Laid out like a rule card. -->
<section class="debrief" aria-labelledby="debrief-h" bind:this={el}>
  <div class="head">
    <h2 id="debrief-h">{stars === 3 ? ui().debrief.perfect : ui().debrief.solved}</h2>
    <Stars n={stars} size={28} />
  </div>
  {#if track !== 'kids'}
    <p class="label">{count} {plural(count, unit)} · {ui().debrief.optimum} {optimum}</p>
    <div class="rule">
      <h3>{strings.idea}</h3>
      <p>{track === 'senior' ? strings.proof : strings.short}</p>
      {#if track === 'student'}
        <details>
          <summary>{ui().debrief.proof}</summary>
          <p>{strings.proof}</p>
        </details>
      {/if}
      {#if track === 'student' || track === 'senior'}
        <p class="label sub">{ui().debrief.pseudo}</p>
        <pre><code>{strings.pseudo}</code></pre>
        <p><span class="label">{ui().debrief.complexity}</span><br />{strings.complexity}</p>
      {/if}
      {#if track === 'senior' && (strings.refs || refs)}
        <p><span class="label">{ui().debrief.refs}</span><br /><i>{strings.refs ?? refs}</i></p>
      {/if}
    </div>
  {/if}
  <div class="acts">
    {#if nextHref}
      <a class="btn" href={nextHref} aria-label={ui().debrief.next}>{#if track !== 'kids'}<span>{ui().debrief.next}</span>{/if}<Icon name="next" /></a>
    {:else}
      <a class="btn" href={mapHref}>{ui().debrief.toMap}</a>
    {/if}
    <button class="btn ghost" onclick={again} aria-label={ui().debrief.again}><Icon name="restart" />{#if track !== 'kids'}<span>{ui().debrief.again}</span>{/if}</button>
  </div>
</section>

<style>
  .debrief {
    margin-top: 8px;
    padding: 20px clamp(16px, 3vw, 24px) 22px;
    border: 1px solid var(--line);
    border-radius: 22px;
    scroll-margin-bottom: 24px;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
  }
  h2 {
    margin: 0;
    font-size: clamp(24px, 3vw, 30px);
  }
  .rule {
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--line);
  }
  h3 {
    font-size: 18px;
    margin: 0 0 8px;
  }
  p {
    margin: 0 0 12px;
    max-width: 66ch;
  }
  .sub {
    margin: 14px 0 6px;
  }
  pre {
    margin: 0 0 14px;
    padding: 12px 14px;
    background: var(--surface);
    border-radius: 12px;
    overflow-x: auto;
    font: 13.5px/1.6 var(--mono);
  }
  details {
    margin: 4px 0 8px;
  }
  summary {
    cursor: pointer;
    font-weight: 500;
    min-height: 32px;
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
  }
</style>
