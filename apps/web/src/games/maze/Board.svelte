<script lang="ts">
  import {
    EPS,
    HEURISTICS,
    SWAMP,
    WALL,
    heuristic,
    maze,
    openedPath,
    parentPath,
    priority,
    queue,
    tapMove,
    trueDist,
    waveLayer,
    type Heuristic,
    type MazeMove,
    type MazeParams,
    type MazeState,
  } from '@games/core/maze';
  import type { BoardProps } from '../../lib/games.ts';
  import { fmt, i18n, plural } from '../../lib/i18n.svelte.ts';
  import { say } from '../../lib/speech.ts';
  import Glyph from './Glyph.svelte';
  import { TEXTS } from './texts.ts';

  let { session, track, version, changed, top, bottom }: BoardProps = $props();

  const T = $derived(TEXTS[i18n.lang]);
  const st = $derived.by(() => {
    void version;
    return session.state as MazeState;
  });
  const params = $derived(session.level.params as MazeParams);
  const dist = $derived(trueDist(params.map));
  const task = $derived(st.task);
  const kids = $derived(track === 'kids');
  const kidsWalk = $derived(kids && task === 'walk');
  const expert = $derived(track === 'student' || track === 'senior');
  const queueTask = $derived(task === 'dijkstra' || task === 'zeroOne' || task === 'astar');
  const unit = $derived((T.levels[session.level.id as keyof typeof T.levels] as { unit?: typeof T.unit } | undefined)?.unit ?? T.unit);
  const over = $derived(st.result !== null);
  const moves = $derived.by(() => {
    void version;
    return session.log.length;
  });

  /** The last off-algorithm move: shown until the next move is made. */
  let hint = $state<{ at: number; cells: number[]; value: number } | null>(null);
  const shownHint = $derived(hint && hint.at === moves && !over ? hint : null);

  // Voice for toddlers.
  let spoken = '';
  $effect(() => {
    if (!kidsWalk) return;
    const key = `${i18n.lang}|${over}|${moves === 0}`;
    if (key === spoken) return;
    spoken = key;
    if (over) say('maze.win', T.voice.win);
    else if (moves === 0) say('maze.start', T.voice.start);
  });

  function play(m: MazeMove) {
    const r = session.play(m);
    if (r.kind === 'off-algorithm') {
      const cells = r.expected.flatMap((e) => (e.t === 'heur' ? [] : [e.cell]));
      hint = { at: session.log.length, cells, value: cells.length ? priority(st, cells[0]) : 0 };
    }
    changed();
  }
  function tap(i: number) {
    if (over) return;
    const m = tapMove(st, i);
    if (m && maze.isLegal!(st, m)) play(m);
  }
  const pickHeur = (h: Heuristic) => play({ t: 'heur', h });
  function reheur() {
    session.restart();
    changed();
  }

  // ---------------------------------------------------------------- geometry and labels

  const cols = $derived(Array.from({ length: st.w }, (_, x) => String.fromCharCode(65 + x)));
  const cname = (i: number) => `${String.fromCharCode(65 + (i % st.w))}${((i / st.w) | 0) + 1}`;
  const num = (v: number) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const steps = (k: number) => plural(k, T.steps);
  const stepsAt = (k: number) => plural(k, T.stepsAt);

  const layer = $derived(task === 'wave' ? waveLayer(st, dist) : 0);
  const legal = $derived.by(() => {
    const out = new Set<number>();
    if (over || (task === 'astar' && !st.heur)) return out;
    for (let i = 0; i < st.cells.length; i++) {
      const m = tapMove(st, i);
      if (m && maze.isLegal!(st, m)) out.add(i);
    }
    return out;
  });
  const fogPath = $derived(task === 'bfs' && st.open[st.goal] ? openedPath(st) : null);
  /** The path drawn over the board: the hare's walk, the opened path, or the parents chain. */
  const route = $derived.by((): number[] | null => {
    if (task === 'walk') return st.path.length > 1 ? [...st.path] : null;
    if (task === 'bfs') return fogPath;
    return null;
  });
  /** Queue tasks: the found path is shown by colouring its cells, so the distances stay readable. */
  const onPath = $derived(new Set(queueTask && over ? parentPath(st) : []));
  /** Segments of the route; a teleport jump breaks the line. */
  const segments = $derived.by(() => {
    if (!route) return [];
    const out: number[][] = [[route[0]]];
    for (let k = 1; k < route.length; k++) {
      const a = route[k - 1];
      const b = route[k];
      const adj = Math.abs((a % st.w) - (b % st.w)) + Math.abs(((a / st.w) | 0) - ((b / st.w) | 0)) === 1;
      if (adj) out[out.length - 1].push(b);
      else out.push([b]);
    }
    return out.filter((s) => s.length > 1);
  });
  const pt = (i: number) => `${(i % st.w) + 0.5},${((i / st.w) | 0) + 0.5}`;

  const waiting = $derived(queueTask ? queue(st).sort((a, b) => priority(st, a) - priority(st, b) || st.g[a] - st.g[b] || a - b) : []);
  const has = $derived({
    swamp: st.cells.includes(SWAMP),
    wall: st.cells.includes(WALL),
    portal: st.tp.some((t) => t >= 0),
  });

  function kindOf(i: number): keyof typeof T.kinds {
    if (task === 'bfs' && !st.seen[i] && !over) return 'fog';
    if (st.cells[i] === WALL) return 'wall';
    if (st.cells[i] === SWAMP) return 'swamp';
    if (st.tp[i] >= 0) return 'portal';
    return 'grass';
  }
  function shownNumber(i: number): string {
    if (task === 'wave') return st.mark[i] >= 0 && i !== st.start ? String(st.mark[i]) : '';
    if (queueTask) return st.g[i] < Infinity && i !== st.start ? num(st.g[i]) : '';
    return '';
  }
  function aria(i: number): string {
    const parts = [cname(i), T.kinds[kindOf(i)]];
    const n = shownNumber(i);
    if (n) parts.push(`${T.labels.dist} ${n}`);
    if (i === (task === 'walk' ? st.pos : st.start)) parts.push(T.hare);
    if (i === st.goal) parts.push(T.carrot);
    return parts.join(', ');
  }

  // ---------------------------------------------------------------- captions and verdict

  const S = $derived(T.stage);
  const caption = $derived.by(() => {
    const r = st.result;
    if (task === 'walk') return r ? S.walkWin : S.walk;
    if (task === 'wave') {
      if (r) return fmt(S.waveDone, { n: r.best, w: stepsAt(r.best) });
      if (st.miss >= 0) return fmt(S.waveMiss, { c: cname(st.miss), n: layer, w: stepsAt(layer) });
      return fmt(S.wave, { n: layer, w: stepsAt(layer) });
    }
    if (task === 'bfs') {
      if (r) return fmt(S.fogDone, { k: r.best, w: steps(r.best) });
      if (fogPath) return fmt(S.fogLonger, { k: fogPath.length - 1, w: steps(fogPath.length - 1) });
      return S.fog;
    }
    if (r) return fmt(S.done, { d: num(r.cost) });
    if (shownHint) return fmt(task === 'astar' ? S.offAstar : S.offQueue, { d: num(shownHint.value), f: num(shownHint.value) });
    if (task === 'astar' && !st.heur) return S.heur;
    const lastMove = session.log[moves - 1] as MazeMove | undefined;
    if (lastMove && lastMove.t === 'take') return fmt(S.took, { c: cname(lastMove.cell), d: num(st.g[lastMove.cell]) });
    return task === 'astar' ? S.astar : task === 'zeroOne' ? S.deque : S.queue;
  });

  const verdict = $derived.by(() => {
    const r = st.result;
    if (!r) return '';
    if (!r.ok) return fmt(T.verdict.wrongPath, { c: num(r.cost), b: num(r.best) });
    const k = count;
    return fmt(k <= session.optimum ? T.verdict.perfect : T.verdict.over, { k, unit: plural(k, unit), opt: session.optimum });
  });
  const count = $derived.by(() => {
    void version;
    return session.count;
  });
  const mistakes = $derived.by(() => {
    void version;
    return task === 'wave' ? st.mistakes : session.mistakes;
  });
</script>

<div class="play">
  {@render top()}

  <section class="surface stage" aria-label={T.labels.scene}>
    <p class="cap" aria-live="polite">
      {#if kidsWalk}
        <span class="kidcap" role="img" aria-label={caption}><Glyph kind={over ? 'carrot' : 'hare'} /></span>
      {:else}{caption}{/if}
    </p>

    <div class="frame" class:kids class:coords={!kids} style:--w={st.w} style:--h={st.h}>
      {#if !kids}
        <div class="cols" aria-hidden="true">{#each cols as c}<span>{c}</span>{/each}</div>
        <div class="rows" aria-hidden="true">{#each Array(st.h) as _, y}<span>{y + 1}</span>{/each}</div>
      {/if}
      <div class="board">
        {#each Array(st.h * st.w) as _, i}
          {@const kind = kindOf(i)}
          {@const n = shownNumber(i)}
          {@const isHare = i === (task === 'walk' ? st.pos : st.start)}
          {@const done = task === 'wave' ? st.mark[i] >= 0 : task === 'bfs' || queueTask ? st.open[i] : false}
          <button
            class="cell {kind}"
            class:done
            class:queued={queueTask && !st.open[i] && st.g[i] < Infinity}
            class:next={legal.has(i) && (task === 'walk' || task === 'bfs')}
            class:miss={task === 'wave' && st.miss === i}
            class:hint={shownHint?.cells.includes(i)}
            class:trail={task === 'walk' && st.path.includes(i) && !isHare}
            class:onpath={onPath.has(i) && i !== st.start && i !== st.goal}
            onclick={() => tap(i)}
            disabled={!legal.has(i)}
            aria-label={aria(i)}
          >
            {#if kind === 'portal' && st.tpName[i]}<span class="tp">{st.tpName[i].toUpperCase()}</span>{/if}
            {#if isHare}<span class="glyph"><Glyph kind="hare" /></span>
            {:else if i === st.goal}<span class="glyph"><Glyph kind="carrot" /></span>
            {:else if n}<span class="n">{n}</span>{/if}
          </button>
        {/each}
        {#if segments.length}
          <svg class="route" class:dashed={task === 'bfs' && !over} viewBox="0 0 {st.w} {st.h}" preserveAspectRatio="none" aria-hidden="true">
            {#each segments as s}
              <polyline points={s.map(pt).join(' ')} fill="none" stroke="#4f7cff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke" />
            {/each}
          </svg>
        {/if}
      </div>
    </div>
  </section>

  {#if task === 'astar' && !st.heur && !over}
    <div class="heurs" role="group" aria-label={T.labels.heuristic}>
      {#each HEURISTICS as h}
        <button class="heur" onclick={() => pickHeur(h)}>
          <b>{T.heurs[h].name}</b>
          <small>{T.heurs[h].note}</small>
        </button>
      {/each}
    </div>
  {/if}

  {#if over && !kidsWalk}
    <div class="res" class:ok={st.result?.ok}>
      <p>{verdict}</p>
      {#if task === 'astar' && st.result && !st.result.ok}
        <button class="btn" onclick={reheur}>{T.actions.reheur}</button>
      {/if}
    </div>
  {/if}

  {#if !kids}
    <div class="cards2" class:two={queueTask || expert}>
      {#if queueTask}
        <section class="info">
          <h3 class="label">{task === 'zeroOne' ? T.labels.deque : T.labels.queue}{#if task === 'astar' && st.heur}&nbsp;· {T.heurs[st.heur].name}{/if}</h3>
          <ol class="q">
            {#each waiting as i}
              <li class:front={!over && (task !== 'astar' || st.heur !== null) && priority(st, i) <= priority(st, waiting[0]) + EPS}>
                {cname(i)} · {#if task === 'astar' && st.heur}{num(priority(st, i))} <small>({num(st.g[i])}+{num(heuristic(st.heur, st, i))})</small>{:else}{num(st.g[i])}{/if}
              </li>
            {:else}<li class="e">{T.labels.empty}</li>{/each}
          </ol>
        </section>
      {/if}
      <section class="info">
        <h3 class="label">{T.labels.legend}</h3>
        <ul class="legend">
          <li><i class="sw grass"></i>{T.labels.grass}</li>
          {#if has.swamp}<li><i class="sw swamp"></i>{T.labels.swamp}</li>{/if}
          {#if has.wall}<li><i class="sw wall"></i>{T.labels.wall}</li>{/if}
          {#if has.portal}<li><i class="sw portal"></i>{T.labels.portal}</li>{/if}
          {#if task === 'bfs'}<li><i class="sw fog"></i>{T.labels.fog}</li>{/if}
        </ul>
        {#if expert && task !== 'walk'}
          <dl class="unc">
            {#if queueTask}
              <div><dt class="label">{T.labels.taken}</dt><dd>{count}</dd></div>
              <div><dt class="label">{T.labels.waiting}</dt><dd>{waiting.length}</dd></div>
            {:else if task === 'bfs'}
              <div><dt class="label">{T.labels.opened}</dt><dd>{count}</dd></div>
            {:else}
              <div><dt class="label">{T.labels.painted}</dt><dd>{st.mark.filter((v) => v >= 0).length - 1}</dd></div>
            {/if}
            {#if task !== 'bfs'}<div><dt class="label">{T.labels.mistakes}</dt><dd>{mistakes}</dd></div>{/if}
          </dl>
        {/if}
      </section>
    </div>
  {/if}

  {@render bottom()}
</div>

<style>
  .play {
    display: grid;
    gap: 16px;
    margin-top: 16px;
  }
  .stage {
    display: grid;
    gap: 14px;
    padding: 18px 12px 16px;
  }
  .cap {
    font: 600 clamp(16px, 2vw, 19px) / 1.3 var(--font);
    text-align: center;
    margin: 0;
    min-height: 26px;
  }
  .kidcap {
    display: inline-grid;
    place-items: center;
    width: 56px;
    height: 56px;
    padding: 8px;
    border-radius: 50%;
    background: #fff;
  }

  .frame {
    display: grid;
    width: 100%;
    max-width: calc(var(--w) * 54px);
    justify-self: center;
  }
  .frame.coords {
    grid-template-columns: 14px 1fr;
    grid-template-rows: 16px auto;
    column-gap: 4px;
    max-width: calc(var(--w) * 54px + 18px);
  }
  .frame.kids {
    max-width: calc(var(--w) * 72px);
  }
  .cols,
  .rows {
    display: grid;
    gap: 3px;
    font: 500 11px var(--font);
    color: var(--mute);
    place-items: center;
  }
  .cols {
    grid-column: 2;
    grid-template-columns: repeat(var(--w), 1fr);
  }
  .rows {
    grid-row: 2;
    grid-template-rows: repeat(var(--h), 1fr);
  }
  .board {
    position: relative;
    display: grid;
    grid-template-columns: repeat(var(--w), 1fr);
    gap: 3px;
  }
  .coords .board {
    grid-column: 2;
    grid-row: 2;
  }
  .kids .board {
    gap: 4px;
  }
  .route {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
  }
  .route.dashed polyline {
    stroke-dasharray: 6 6;
    opacity: 0.7;
  }

  .cell {
    position: relative;
    aspect-ratio: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    border-radius: 7px;
    background: #fff;
    display: grid;
    place-items: center;
    font: 600 clamp(11px, 2.8vw, 15px) var(--font);
    font-variant-numeric: tabular-nums;
    color: var(--ink);
    cursor: pointer;
  }
  .cell:disabled {
    cursor: default;
  }
  .cell.swamp {
    background: #ccefe8 repeating-linear-gradient(-45deg, transparent 0 5px, rgb(44 196 176 / 0.28) 5px 7px);
  }
  .cell.wall {
    background: #1f2937;
  }
  .cell.fog {
    background: #dcdee3;
  }
  .cell.portal {
    box-shadow: inset 0 0 0 3px #9b6bff;
  }
  .cell .tp {
    position: absolute;
    top: 2px;
    left: 4px;
    font-size: 10px;
    font-weight: 700;
    color: #7c4ddb;
  }
  .cell.done {
    background-color: #dbe5ff;
  }
  .cell.swamp.done {
    background-color: #c3dcf6;
  }
  .cell.onpath {
    background: #4f7cff;
    color: #fff;
  }
  .cell.swamp.onpath {
    background: #4f7cff repeating-linear-gradient(-45deg, transparent 0 5px, rgb(255 255 255 / 0.22) 5px 7px);
  }
  .cell.queued .n {
    color: var(--mute);
    font-weight: 500;
  }
  .cell.next {
    box-shadow: inset 0 0 0 2px rgb(17 17 17 / 0.28);
  }
  .cell.next:hover {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .cell:not(:disabled):hover {
    filter: brightness(0.97);
  }
  .cell.miss {
    box-shadow: inset 0 0 0 3px var(--bad);
  }
  .cell.hint {
    box-shadow: inset 0 0 0 3px var(--star);
  }
  .cell.trail::after {
    content: '';
    width: 22%;
    aspect-ratio: 1;
    border-radius: 50%;
    background: #4f7cff;
  }
  .glyph {
    width: 78%;
    height: 78%;
  }

  .heurs {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 10px;
  }
  .heur {
    display: grid;
    gap: 2px;
    text-align: left;
    padding: 12px 14px;
    min-height: 64px;
    border: 1px solid var(--line);
    border-radius: 16px;
    background: #fff;
    font: inherit;
    color: var(--ink);
    cursor: pointer;
  }
  .heur:hover {
    border-color: var(--ink);
  }
  .heur b {
    font-weight: 600;
  }
  .heur small {
    color: var(--mute);
    font-size: 13px;
  }

  .res {
    border-radius: 16px;
    padding: 14px 16px;
    background: #fef2f2;
    color: #991b1b;
    font-weight: 500;
  }
  .res.ok {
    background: #f0fdf4;
    color: var(--ok);
  }
  .res p {
    margin: 0;
  }
  .res .btn {
    margin-top: 12px;
  }
  .cards2 {
    display: grid;
    gap: 12px;
  }
  @media (min-width: 760px) {
    .cards2.two {
      grid-template-columns: 1fr 1fr;
      align-items: start;
    }
  }
  .info {
    padding: 14px 16px 16px;
    border: 1px solid var(--line);
    border-radius: 16px;
  }
  .info h3 {
    margin: 0 0 10px;
  }
  .q {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 14px;
    font-variant-numeric: tabular-nums;
  }
  .q li {
    background: var(--chip);
    border-radius: 8px;
    padding: 3px 10px;
  }
  .q li.front {
    background: var(--ink);
    color: #fff;
  }
  .q small {
    opacity: 0.7;
  }
  .q .e {
    background: none;
    padding: 0;
    color: var(--mute);
  }
  .legend {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 8px 18px;
    font-size: 14px;
  }
  .legend li {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }
  .sw {
    width: 18px;
    height: 18px;
    border-radius: 5px;
    background: #fff;
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .sw.swamp {
    background: #ccefe8 repeating-linear-gradient(-45deg, transparent 0 3px, rgb(44 196 176 / 0.28) 3px 5px);
    box-shadow: none;
  }
  .sw.wall {
    background: #1f2937;
    box-shadow: none;
  }
  .sw.portal {
    box-shadow: inset 0 0 0 3px #9b6bff;
  }
  .sw.fog {
    background: #dcdee3;
    box-shadow: none;
  }
  .unc {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 28px;
    margin: 14px 0 0;
  }
  .unc div {
    display: grid;
    gap: 2px;
  }
  .unc dd {
    margin: 0;
    font: 700 24px var(--font);
  }
</style>
