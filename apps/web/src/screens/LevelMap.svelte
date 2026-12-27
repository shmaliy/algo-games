<script lang="ts">
  import { i18n, ui } from '../lib/i18n.svelte.ts';
  import { loadGame } from '../lib/loadGame.ts';
  import { href } from '../lib/router.svelte.ts';
  import { starsOf } from '../lib/progress.svelte.ts';
  import { recommended } from '../lib/recommend.ts';
  import type { Track } from '../lib/tracks.ts';
  import type { GameId } from '../lib/games.ts';
  import Stars from '../components/Stars.svelte';
  import Icon from '../components/Icon.svelte';
  import LangSwitch from '../components/LangSwitch.svelte';

  let { game, track }: { game: string; track: Track } = $props();
  const mod = $derived(loadGame(game));
  const meta = $derived(ui().games[game as GameId]);
</script>

{#await mod then m}
  {@const rec = recommended(game, m.levels, track)}
  {@const S = m.strings[i18n.lang]}
  <header class="wrap narrow top">
    <div class="bar">
      <a class="back" href={href({ name: 'catalog' })}><Icon name="back" size={18} /> {ui().map.back}</a>
      <LangSwitch />
    </div>
    <h1>{meta.title}</h1>
    {#if track !== 'kids'}<p class="pitch">{meta.pitch}</p>{/if}
    <p class="label">{ui().map.allOpen}</p>
  </header>
  <main class="wrap narrow">
    <!-- F2: the ladder of levels -->
    <ol class="path">
      {#each m.levels as l, i (l.id)}
        {@const s = S.levels[l.id]}
        <li class:rec={l.id === rec}>
          <a href={href({ name: 'level', game, level: l.id })}>
            <span class="space" aria-hidden="true">{i + 1}</span>
            <span class="body">
              <span class="label">{ui().bands[l.band]}{#if l.id === rec}<em>&nbsp;· {ui().map.recommended}</em>{/if}</span>
              <b>{s.title}</b>
              {#if track !== 'kids'}<span class="goal">{s.goal}</span>{/if}
            </span>
            <Stars n={starsOf(game, l.id)} />
          </a>
        </li>
      {/each}
    </ol>
  </main>
{/await}

<style>
  .top {
    padding-block: 10px 8px;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 18px;
  }
  .back {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    text-decoration: none;
    font-size: 15px;
    color: var(--mute);
    min-height: 44px;
  }
  .back:hover {
    color: var(--ink);
  }
  h1 {
    font-size: clamp(32px, 5vw, 48px);
    margin: 0 0 8px;
  }
  .pitch {
    margin: 0 0 12px;
    max-width: 58ch;
    color: #4b5563;
  }
  .path {
    list-style: none;
    margin: 12px 0 64px;
    padding: 0;
    display: grid;
    gap: 8px;
  }
  .path a {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 14px;
    padding: 14px 16px;
    border-radius: 16px;
    background: var(--surface);
    text-decoration: none;
    transition: background 0.15s;
  }
  .path a:hover {
    background: #ececef;
  }
  .rec a {
    background: #fff;
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .space {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    background: #fff;
    font-weight: 600;
    font-size: 15px;
  }
  .rec .space {
    background: var(--ink);
    color: #fff;
  }
  .body {
    display: grid;
    gap: 1px;
  }
  .body b {
    font-size: 17px;
    font-weight: 600;
  }
  .body em {
    font-style: normal;
    color: var(--ink);
    font-weight: 600;
  }
  .goal {
    font-size: 14px;
    color: var(--mute);
  }
</style>
