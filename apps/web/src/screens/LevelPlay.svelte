<script lang="ts">
  import { Session, randomSeed, type LevelDef } from '@games/core';
  import { i18n, plural, ui } from '../lib/i18n.svelte.ts';
  import type { GameId, GameModule } from '../lib/games.ts';
  import { href } from '../lib/router.svelte.ts';
  import { recordStars } from '../lib/progress.svelte.ts';
  import { TRACK, type Track } from '../lib/tracks.ts';
  import Icon from '../components/Icon.svelte';
  import LangSwitch from '../components/LangSwitch.svelte';
  import Debrief from './Debrief.svelte';

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let { m, def, track }: { m: GameModule; def: LevelDef<any>; track: Track } = $props();

  const make = () => new Session(m.game, def, randomSeed(), TRACK[track].policy);
  let session = $state.raw(make());
  let version = $state(0);

  const S = $derived(m.strings[i18n.lang]);
  const s = $derived(S.levels[def.id]);
  const unit = $derived(s.unit ?? S.unit);
  const idx = $derived(m.levels.findIndex((l) => l.id === def.id));
  const next = $derived(m.levels[idx + 1]);
  const view = $derived.by(() => {
    void version;
    return { count: session.count, solved: session.solved, over: session.over, stars: session.stars, moves: session.log.length, out: session.outOfMoves };
  });
  const target = $derived(def.limit ?? session.optimum);

  function changed() {
    version++;
    if (session.solved) recordStars(m.game.id, def.id, session.stars);
  }
  function undo() {
    if (session.undo()) changed();
  }
  function restart() {
    session.restart();
    changed();
  }
  function again() {
    session = make();
    changed();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function onkey(e: KeyboardEvent) {
    if (track === 'kids') return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      undo();
    } else if (e.key === 'r' && !e.metaKey && !e.ctrlKey && track === 'senior') restart();
  }
</script>

<svelte:window onkeydown={onkey} />

<header class="wrap narrow top">
  <div class="bar">
    <a class="back" href={href({ name: 'map', game: m.game.id })}><Icon name="back" size={18} /> {ui().games[m.game.id as GameId].title} · {ui().level.back}</a>
    <LangSwitch />
  </div>
  <span class="label">{ui().bands[def.band]}</span>
  <h1>{s.title}</h1>
  {#if track !== 'kids'}<p class="goal">{s.goal}</p>{/if}
</header>

{#snippet top()}
  <div class="moves">
    <!-- one segment per allowed move, filled as moves are used -->
    <div class="track" aria-hidden="true">
      {#each Array(Math.max(target, view.count)) as _, j}
        <i class:used={j < view.count} class:over={j >= target}></i>
      {/each}
    </div>
    {#if track !== 'kids'}
      <p class="count" aria-live="polite"><b>{view.count}</b> {plural(view.count, unit)} · {ui().level.target} {target}</p>
    {/if}
    <div class="tools">
      <button class="token" onclick={undo} disabled={view.moves === 0} aria-label={ui().level.undo} title={ui().level.undo}><Icon name="undo" /></button>
      <button class="token" onclick={restart} disabled={view.moves === 0} aria-label={ui().level.restart} title={ui().level.restart}><Icon name="restart" /></button>
    </div>
  </div>
  {#if view.out && !view.over}<p class="warn">{S.outOfMoves ?? ui().level.outOfMoves}</p>{/if}
{/snippet}

{#snippet bottom()}
  {#if view.solved}
    <Debrief
      strings={s}
      refs={S.refs}
      {unit}
      {track}
      stars={view.stars}
      count={view.count}
      optimum={session.optimum}
      nextHref={next ? href({ name: 'level', game: m.game.id, level: next.id }) : null}
      mapHref={href({ name: 'map', game: m.game.id })}
      {again}
    />
  {/if}
{/snippet}

<main class="wrap narrow play">
  <m.Board {session} {track} {version} {changed} {top} {bottom} />
</main>

<style>
  .top {
    padding-block: 10px 0;
  }
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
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
    font-size: clamp(27px, 4vw, 40px);
    margin: 4px 0 0;
  }
  .goal {
    margin: 6px 0 0;
    font-size: 16px;
    color: #4b5563;
    max-width: 60ch;
  }
  .play {
    padding-bottom: 64px;
  }
  .moves {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 16px;
  }
  .track {
    flex: 1 1 100%;
    display: flex;
    gap: 4px;
  }
  .track i {
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: #eceef2;
  }
  .track i.used {
    background: var(--ink);
  }
  .track i.over {
    background: #fecaca;
  }
  .track i.used.over {
    background: var(--bad);
  }
  .count {
    margin: 0;
    font-size: 14px;
    color: var(--mute);
  }
  .count b {
    color: var(--ink);
    font-weight: 600;
  }
  .tools {
    display: flex;
    gap: 8px;
    margin-left: auto;
  }
  .warn {
    color: var(--bad);
    font-size: 15px;
    margin: 8px 0 0;
  }
  :global(:root[data-track='kids']) .track i {
    height: 10px;
    border-radius: 5px;
  }
</style>
