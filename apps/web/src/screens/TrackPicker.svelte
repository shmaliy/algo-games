<script lang="ts">
  import { ui } from '../lib/i18n.svelte.ts';
  import { setTrack } from '../lib/progress.svelte.ts';
  import { TRACKS, type Track } from '../lib/tracks.ts';
  import TrackArt from '../components/TrackArt.svelte';
  import LangSwitch from '../components/LangSwitch.svelte';

  let { done, canClose }: { done: () => void; canClose: boolean } = $props();

  function choose(t: Track) {
    setTrack(t);
    done();
  }
</script>

<main class="wrap picker">
  <div class="bar">
    <span class="label">{ui().app.title}</span>
    <LangSwitch />
  </div>
  <h1>{ui().who.title}</h1>
  <p class="mute lead">{ui().who.lead}</p>
  <div class="grid">
    {#each TRACKS as t}
      <button class="pick" onclick={() => choose(t)}>
        <span class="art"><TrackArt track={t} /></span>
        <b>{ui().tracks[t].name}</b>
        <span class="label">{ui().tracks[t].age}</span>
      </button>
    {/each}
  </div>
  {#if canClose}<button class="btn ghost" onclick={done}>← {ui().who.back}</button>{/if}
</main>

<style>
  .picker {
    padding-block: 16px 56px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: clamp(20px, 5vw, 48px);
  }
  h1 {
    font-size: clamp(32px, 5vw, 52px);
    margin: 0 0 8px;
  }
  .lead {
    margin: 0 0 28px;
    max-width: 52ch;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
    margin-bottom: 28px;
  }
  @media (min-width: 860px) {
    .grid {
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 20px;
    }
  }
  .pick {
    display: grid;
    gap: 6px;
    text-align: left;
    padding: 0 0 6px;
    border: 0;
    background: none;
    cursor: pointer;
  }
  .art {
    display: block;
    padding: 20px 18px;
    border-radius: 22px;
    background: var(--surface);
    transition: transform 0.15s, background 0.15s;
  }
  .pick:hover .art {
    background: #ececef;
  }
  .pick b {
    font: 600 17px / 1.25 var(--font);
    margin-top: 6px;
  }
</style>
