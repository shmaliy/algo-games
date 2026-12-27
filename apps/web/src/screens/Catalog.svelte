<script lang="ts">
  import { plural, ui } from '../lib/i18n.svelte.ts';
  import { CATALOG, type Topic } from '../lib/games.ts';
  import { href } from '../lib/router.svelte.ts';
  import { progress } from '../lib/progress.svelte.ts';
  import { TRACK, TRACKS, type Track } from '../lib/tracks.ts';
  import LangSwitch from '../components/LangSwitch.svelte';

  let { track, pick }: { track: Track; pick: () => void } = $props();

  const TOPICS: Topic[] = ['sorting', 'search', 'graphs', 'ds', 'dp', 'complexity'];
  let age = $state<Track | 'all'>('all');
  let topic = $state<Topic | 'all'>('all');

  const shown = $derived(
    CATALOG.filter(
      (g) => (age === 'all' || g.bands.some((b) => TRACK[age as Track].bands.includes(b))) && (topic === 'all' || g.topics.includes(topic as Topic)),
    ),
  );
  const earned = (id: string) => Object.entries(progress.stars).filter(([k]) => k.startsWith(id + '/')).reduce((a, [, v]) => a + v, 0);
</script>

<header class="wrap top">
  <div class="bar">
    <button class="who" onclick={pick}>
      <span class="label">{ui().who.change}</span>
      <span class="name">{ui().tracks[track].name}</span>
    </button>
    <LangSwitch />
  </div>
  <h1>{ui().app.title}</h1>
  {#if track !== 'kids'}<p class="tagline">{ui().app.tagline}</p>{/if}
</header>

<main class="wrap">
  {#if track !== 'kids'}
    <div class="filters" aria-label={ui().catalog.filters}>
      <div class="row" role="group" aria-label={ui().catalog.age}>
        <span class="label">{ui().catalog.age}</span>
        <button class="f" aria-pressed={age === 'all'} onclick={() => (age = 'all')}>{ui().catalog.ageAll}</button>
        {#each TRACKS as t}<button class="f" aria-pressed={age === t} onclick={() => (age = t)}>{ui().tracks[t].age}</button>{/each}
      </div>
      <div class="row" role="group" aria-label={ui().catalog.topic}>
        <span class="label">{ui().catalog.topic}</span>
        <button class="f" aria-pressed={topic === 'all'} onclick={() => (topic = 'all')}>{ui().topics.all}</button>
        {#each TOPICS as t}<button class="f" aria-pressed={topic === t} onclick={() => (topic = t)}>{ui().topics[t]}</button>{/each}
      </div>
    </div>
  {/if}

  {#if shown.length === 0}
    <p class="mute empty">{ui().catalog.empty}</p>
  {:else}
    <ul class="games">
      {#each shown as g (g.id)}
        {@const meta = ui().games[g.id]}
        <li>
          <a class="box" href={href({ name: 'map', game: g.id })}>
            <div class="lid"><g.Art {track} /></div>
            <div class="info">
              <span class="label">{g.topics.map((t) => ui().topics[t]).join(' · ')}</span>
              <h2>{meta.title}</h2>
              {#if track !== 'kids'}<p>{meta.pitch}</p>{/if}
              <p class="meta">
                {g.levels} {plural(g.levels, ui().catalog.levelUnit)} · {ui().catalog.from}
                <span class="score"><span class="star" aria-hidden="true">★</span> {earned(g.id)}/{g.levels * 3}</span>
              </p>
            </div>
          </a>
        </li>
      {/each}
    </ul>
  {/if}
</main>

<style>
  .top {
    padding-block: 12px 8px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: clamp(18px, 4vw, 40px);
  }
  .who {
    display: grid;
    text-align: left;
    border: 0;
    background: none;
    cursor: pointer;
    padding: 4px 0;
  }
  .who .name {
    font: 500 15px var(--font);
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-thickness: 1px;
  }
  h1 {
    font-size: clamp(32px, 5vw, 52px);
    margin: 0 0 10px;
    max-width: 16ch;
  }
  .tagline {
    margin: 0;
    max-width: 56ch;
    font-size: 17px;
    color: #4b5563;
  }
  .filters {
    display: grid;
    gap: 4px;
    margin: 24px 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 2px 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .row .label {
    flex: none;
    width: 76px;
  }
  .f {
    flex: none;
    border: 0;
    background: none;
    border-radius: 999px;
    padding: 6px 14px;
    min-height: 38px;
    cursor: pointer;
    font-size: 15px;
    color: var(--mute);
  }
  .f:hover {
    color: var(--ink);
  }
  .f[aria-pressed='true'] {
    color: #fff;
    background: var(--ink);
    font-weight: 500;
  }
  .games {
    list-style: none;
    padding: 0;
    margin: 0 0 56px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 340px), 1fr));
    gap: 24px;
  }
  .box {
    display: grid;
    text-decoration: none;
    border-radius: 22px;
    background: var(--surface);
    overflow: hidden;
    transition: transform 0.15s, box-shadow 0.15s;
  }
  .box:hover {
    transform: translateY(-3px);
    box-shadow: 0 12px 24px -16px rgba(0, 0, 0, 0.25);
  }
  .lid {
    padding: 24px 20px 4px;
  }
  .info {
    margin: 0 10px 10px;
    border-radius: 16px;
    background: #fff;
    padding: 16px 18px 18px;
    display: grid;
    gap: 6px;
  }
  .info h2 {
    font-size: 26px;
    margin: 0;
  }
  .info p {
    margin: 0;
  }
  .meta {
    font-size: 15px;
    color: var(--mute);
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 4px 12px;
    margin-top: 6px !important;
  }
  .score {
    color: var(--ink);
  }
  .star {
    color: var(--star);
  }
  .empty {
    padding: 40px 0;
  }
  @media (max-width: 560px) {
    .row .label {
      display: none;
    }
  }
</style>
