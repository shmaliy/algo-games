<script lang="ts">
  import { capacityRange, cardsFor, hasAnswer, liarCandidates, loads, type DoorsMove, type DoorsState, type LogEntry } from '@games/core/doors';
  import type { BoardProps } from '../../lib/games.ts';
  import { fmt, i18n, plural } from '../../lib/i18n.svelte.ts';
  import { say } from '../../lib/speech.ts';
  import Icon from '../../components/Icon.svelte';
  import { COLORS } from '../scales/art.ts';
  import { TEXTS } from './texts.ts';

  let { session, track, version, changed, top, bottom }: BoardProps = $props();

  const T = $derived(TEXTS[i18n.lang]);
  const st = $derived.by(() => {
    void version;
    return session.state as DoorsState;
  });
  const task = $derived(st.task);
  const kidsToy = $derived(track === 'kids' && task === 'toy');
  const expert = $derived(track === 'student' || track === 'senior');
  const unit = $derived(T.levels[session.level.id as keyof typeof T.levels]?.unit ?? T.unit);
  const over = $derived(st.found || st.answer !== null);
  const last = $derived(st.log[st.log.length - 1] as LogEntry | undefined);

  let mode = $state<'probe' | 'answer'>('probe');
  let pick = $state<number | null>(null);
  /** capacity: the value in the field */
  let cap = $state(0);
  /** liar: numbers in the question */
  let sel = $state<boolean[]>([]);

  // Reset local UI when the session restarts or a move is taken back.
  let prevLen = -1;
  $effect(() => {
    const len = st.log.length;
    if (len === 0 && !st.answer) {
      mode = 'probe';
      pick = null;
      if (task === 'capacity' && (prevLen !== 0 || cap === 0)) cap = capacityRange(st.weights)[0];
    }
    if (sel.length !== st.n) sel = Array(st.n).fill(false);
    prevLen = len;
  });

  // Voice for toddlers.
  let spoken = '';
  $effect(() => {
    if (!kidsToy) return;
    const r = last && last.t === 'probe' ? last.reply : 'start';
    const key = `${i18n.lang}|${st.log.length}|${r}`;
    if (key === spoken) return;
    spoken = key;
    const V = T.voice;
    if (r === 'hit') say('doors.win', V.win);
    else if (r === 'less') say('doors.less', V.less);
    else if (r === 'more') say('doors.more', V.more);
    else say('doors.start', V.start);
  });

  function play(m: DoorsMove) {
    const r = session.play(m);
    changed();
    return r;
  }
  const probe = (at: number) => {
    if (over) return;
    if (mode === 'answer') {
      pick = at;
      return;
    }
    play({ t: 'probe', at });
  };
  function check() {
    if (pick === null) return;
    play({ t: 'answer', at: pick });
  }
  function backToSearch() {
    session.undo();
    changed();
    mode = 'probe';
    pick = null;
  }

  // ---------------------------------------------------------------- captions

  const S = $derived(T.stage);
  const caption = $derived.by(() => {
    if (st.answer) return st.answer.ok ? S.right : S.counter;
    if (mode === 'answer') return task === 'lowerBound' ? fmt(S.firstAnswer, { x: st.x }) : task === 'peak' ? S.peakAnswer : S.liarAnswer;
    if (!last) {
      if (task === 'toy') return S.toy;
      if (task === 'number') return S.number;
      if (task === 'lowerBound') return fmt(S.first, { x: st.x });
      if (task === 'capacity') return fmt(S.ship, { d: st.days });
      if (task === 'peak') return S.peak;
      return S.liar;
    }
    if (last.t === 'ask') return fmt(last.reply === 'yes' ? S.liarYes : S.liarNo, { k: last.set.length });
    const v = last.at + 1;
    switch (last.reply) {
      case 'hit':
        return task === 'toy' ? S.toyHit : fmt(S.numberHit, { v });
      case 'less':
        return task === 'toy' ? S.toyLess : fmt(S.numberLess, { v });
      case 'more':
        return task === 'toy' ? S.toyMore : fmt(S.numberMore, { v });
      case 'below':
        return fmt(S.firstBelow, { i: v, v: last.value ?? '', x: st.x });
      case 'above':
        return fmt(S.firstAbove, { i: v, v: last.value ?? '', x: st.x });
      case 'fits':
      case 'late':
        if (last.daysUsed === Infinity) return fmt(S.shipHeavy, { c: last.at });
        return fmt(last.reply === 'fits' ? S.shipFits : S.shipLate, { c: last.at, k: last.daysUsed ?? 0 });
      case 'up':
        return fmt(S.peakUp, { i: v });
      case 'down':
        return fmt(S.peakDown, { i: v });
      default:
        return '';
    }
  });

  const truthText = $derived.by(() => {
    const a = st.answer;
    if (!a) return '';
    const R = T.truth;
    if (task === 'lowerBound') return a.truth === st.n ? R.firstNone : fmt(R.first, { p: a.truth + 1 });
    if (task === 'capacity') return fmt(R.ship, { c: a.truth });
    if (task === 'peak') return fmt(R.peak, { p: a.truth + 1 });
    return fmt(R.liar, { v: a.truth + 1 });
  });

  const verdict = $derived.by(() => {
    const V = T.verdict;
    const k = session.count;
    const done = fmt(k <= session.optimum ? V.perfect : V.over, { k, unit: plural(k, unit), opt: session.optimum });
    if (st.found) return done;
    const a = st.answer;
    if (!a) return '';
    if (!a.ok) return st.adversary ? V.wrong : V.wrongFixed;
    if (!a.proven) return V.lucky;
    return done;
  });

  function logText(e: LogEntry): string {
    const F = T.logFmt;
    if (e.t === 'ask') return fmt(e.reply === 'yes' ? F.yes : F.no, { k: e.set.length });
    const v = e.at + 1;
    switch (e.reply) {
      case 'less':
      case 'more':
      case 'hit':
        return fmt(F[e.reply], { v });
      case 'below':
      case 'above':
        return fmt(F[e.reply], { i: v, v: e.value ?? '', x: st.x });
      case 'fits':
      case 'late':
        return e.daysUsed === Infinity ? fmt(F.heavy, { c: e.at }) : fmt(F[e.reply], { c: e.at, k: e.daysUsed ?? 0 });
      case 'up':
      case 'down':
        return fmt(F[e.reply], { i: v, j: v + 1 });
      default:
        return '';
    }
  }

  // ---------------------------------------------------------------- per task views

  const inRange = (i: number) => i >= st.lo && i <= st.hi;
  const probed = $derived(new Map(st.log.flatMap((e) => (e.t === 'probe' ? [[e.at, e] as const] : []))));

  /** lowerBound: card faces after the answer (truth), otherwise only turned cards. */
  const shownCards = $derived(st.answer ? cardsFor(st, st.answer.truth) : null);

  /** capacity */
  const range = $derived(task === 'capacity' ? capacityRange(st.weights) : [0, 0]);
  const shipLoads = $derived(task === 'capacity' && last && last.t === 'probe' && last.daysUsed !== Infinity ? loads(st.weights, last.at) : null);
  const setCap = (v: number) => (cap = Math.max(1, Math.min(range[1], Math.round(v) || 1)));

  /** peak: the mountain once the summit is known */
  const heights = $derived.by(() => {
    if (task !== 'peak' || !st.answer) return null;
    const p = st.answer.truth;
    const span = Math.max(p, st.n - 1 - p, 1);
    return Array.from({ length: st.n }, (_, i) => 1 - Math.abs(i - p) / span);
  });

  /** liar */
  const candidates = $derived(task === 'liar' ? liarCandidates(st) : []);
  const selCount = $derived(sel.filter(Boolean).length);
  let painting: boolean | null = null;
  function cellAt(e: PointerEvent): number | null {
    const el = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-v]') as HTMLElement | null;
    return el ? Number(el.dataset.v) : null;
  }
  function paintDown(e: PointerEvent) {
    if (task !== 'liar' || mode === 'answer' || over) return;
    const v = cellAt(e);
    if (v === null) return;
    painting = !sel[v];
    sel[v] = painting;
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    e.preventDefault();
  }
  function paintMove(e: PointerEvent) {
    if (painting === null) return;
    const v = cellAt(e);
    if (v !== null) sel[v] = painting;
  }
  const paintUp = () => (painting = null);
  function ask() {
    const set = sel.flatMap((on, v) => (on ? [v] : []));
    if (set.length === 0 || set.length === st.n) return;
    play({ t: 'ask', set });
    sel = Array(st.n).fill(false);
  }
  function cellClick(v: number, e: MouseEvent) {
    if (over) return;
    if (task === 'number') return probe(v);
    if (mode === 'answer') {
      pick = v;
      return;
    }
    // liar: keyboard toggles (pointer selection is handled by painting)
    if (e.detail === 0) sel[v] = !sel[v];
  }

  const answerable = $derived(hasAnswer(task) && task !== 'capacity');
</script>

<div class="play">
  {@render top()}

  <section class="surface stage" aria-label={T.labels.scene}>
    <p class="cap" aria-live="polite">
      {#if kidsToy}
        <span class="kidcap" role="img" aria-label={caption}>
          {#if st.found}<Icon name="star" size={30} />{:else if last && last.t === 'probe'}<span class="arrow">{last.reply === 'less' ? '←' : '→'}</span>{:else}<Icon name="door" size={30} />{/if}
        </span>
      {:else}{caption}{/if}
    </p>

    {#if task === 'toy'}
      <div class="doors" role="group" aria-label={T.labels.doors}>
        {#each Array(st.n) as _, i}
          {@const e = probed.get(i)}
          <button class="door" class:out={!e && !inRange(i)} onclick={() => probe(i)} disabled={over || !!e} aria-label="{T.door} {i + 1}">
            <svg viewBox="0 0 40 90" aria-hidden="true">
              {#if e && e.reply === 'hit'}
                <rect width="40" height="90" rx="4" fill="#fff" />
                <path d="m20,32 5,10 11,1.6 -8,7.8 2,11 -10,-5.3 -10,5.3 2,-11 -8,-7.8 11,-1.6Z" fill="#ffb020" />
              {:else if e}
                <rect width="40" height="90" rx="4" fill="#e5e7eb" />
                <path d={e.reply === 'less' ? 'M28,45 H12 m7,-7 -7,7 7,7' : 'M12,45 H28 m-7,-7 7,7 -7,7'} stroke="#111" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" fill="none" />
              {:else}
                <rect width="40" height="90" rx="4" fill={COLORS[i % COLORS.length]} />
                <circle cx="31" cy="48" r="2.8" fill="#fff" />
              {/if}
            </svg>
            {#if track !== 'kids'}<small>{i + 1}</small>{/if}
          </button>
        {/each}
      </div>
    {:else if task === 'number' || task === 'liar'}
      <div
        class="grid100"
        class:paint={task === 'liar' && mode === 'probe' && !over}
        role="group"
        aria-label={T.labels.numbers}
        onpointerdown={paintDown}
        onpointermove={paintMove}
        onpointerup={paintUp}
        onpointercancel={paintUp}
      >
        {#each Array(st.n) as _, v}
          {@const e = probed.get(v)}
          {@const lie = task === 'liar' ? st.lies[v] : 0}
          <button
            data-v={v}
            class="num"
            class:out={task === 'number' ? !inRange(v) && e?.reply !== 'hit' : lie >= 2}
            class:lie1={lie === 1}
            class:sel={task === 'liar' && mode === 'probe' && sel[v]}
            class:pick={pick === v && mode === 'answer'}
            class:hit={e?.reply === 'hit' || (st.answer && st.answer.truth === v)}
            class:wrong={st.answer && !st.answer.ok && st.answer.at === v}
            class:last={last && last.t === 'probe' && last.at === v}
            onclick={(ev) => cellClick(v, ev)}
            disabled={over}
            aria-pressed={task === 'liar' ? sel[v] : undefined}>{v + 1}</button
          >
        {/each}
      </div>
      {#if task === 'liar' && mode === 'probe' && !over}
        <div class="selbar">
          <span class="label">{T.labels.selected}: {selCount}</span>
          <button class="chipbtn" onclick={() => (sel = sel.map((x) => !x))}>{T.actions.invert}</button>
          <button class="chipbtn" onclick={() => (sel = Array(st.n).fill(false))} disabled={selCount === 0}>{T.actions.clear}</button>
        </div>
      {/if}
    {:else if task === 'lowerBound'}
      <div class="cards" role="group" aria-label={T.labels.cards}>
        {#each Array(st.n) as _, i}
          {@const e = probed.get(i)}
          {@const face = shownCards ? shownCards[i] : e?.value}
          <button
            class="card"
            class:up={face !== undefined}
            class:small={face !== undefined && face < st.x}
            class:out={!inRange(i) && !st.answer}
            class:pick={mode === 'answer' && pick === i}
            class:hit={st.answer && st.answer.truth === i}
            class:wrong={st.answer && !st.answer.ok && st.answer.at === i}
            onclick={() => probe(i)}
            disabled={over || (mode === 'probe' && e !== undefined)}
            aria-label="{T.card} {i + 1}{face !== undefined ? `: ${face}` : ''}"
          >
            <b>{face ?? '?'}</b>
            <small>{i + 1}</small>
          </button>
        {/each}
      </div>
    {:else if task === 'capacity'}
      <div class="parcels" aria-label={T.labels.parcels}>
        {#each st.weights as w, i}
          <span class="box" style:--h="{14 + w * 4}px" style:background={COLORS[i % COLORS.length]}>{w}</span>
        {/each}
      </div>
      {#if shipLoads}
        <ol class="days" aria-label={T.labels.days}>
          {#each shipLoads as day, d}
            <li class:late={d >= st.days}>
              <span class="dn">{d + 1}</span>
              <span class="bar" style:width="{(day.reduce((a, i) => a + st.weights[i], 0) / (last && last.t === 'probe' ? last.at : 1)) * 100}%">
                {#each day as i}<i style:flex={st.weights[i]} style:background={COLORS[i % COLORS.length]}></i>{/each}
              </span>
              <span class="sum">{day.reduce((a, i) => a + st.weights[i], 0)}</span>
            </li>
          {/each}
        </ol>
      {/if}
      {#if !over}
        <div class="capin">
          <label for="cap" class="label">{T.labels.capacity}</label>
          <div class="stepper">
            <button class="token" onclick={() => setCap(cap - 1)} aria-label="−1">−</button>
            <input id="cap" type="number" inputmode="numeric" min="1" max={range[1]} value={cap} oninput={(e) => setCap(Number((e.currentTarget as HTMLInputElement).value))} />
            <button class="token" onclick={() => setCap(cap + 1)} aria-label="+1">+</button>
          </div>
        </div>
      {/if}
    {:else if task === 'peak'}
      <div class="path" role="group" aria-label={T.labels.path} style:--n={st.n}>
        {#if heights}
          <svg class="mount" viewBox="0 0 {st.n * 10} 40" preserveAspectRatio="none" aria-hidden="true">
            <polyline points={heights.map((h, i) => `${i * 10 + 5},${36 - h * 32}`).join(' ')} fill="none" stroke="#111" stroke-width="1.5" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
          </svg>
        {/if}
        <div class="slopes">
          {#each Array(st.n - 1) as _, g}
            {@const e = probed.get(g)}
            <button class="slope" class:known={!!e} onclick={() => probe(g)} disabled={over || mode === 'answer' || !!e} aria-label="{g + 1} → {g + 2}">
              {e ? (e.reply === 'up' ? '↗' : '↘') : '?'}
            </button>
          {/each}
        </div>
        <div class="pdoors">
          {#each Array(st.n) as _, i}
            <button
              class="pdoor"
              class:out={!inRange(i) && !st.answer}
              class:pick={mode === 'answer' && pick === i}
              class:hit={st.answer && st.answer.truth === i}
              class:wrong={st.answer && !st.answer.ok && st.answer.at === i}
              onclick={() => mode === 'answer' && !over && (pick = i)}
              disabled={over || mode !== 'answer'}
              aria-label="{T.door} {i + 1}"
            >
              {i + 1}
            </button>
          {/each}
        </div>
      </div>
    {/if}
  </section>

  {#if !over && !kidsToy}
    <div class="acts">
      {#if task === 'capacity'}
        <button class="btn" onclick={() => play({ t: 'probe', at: cap })}><Icon name="search" /><span>{T.actions.try}</span></button>
        <button class="btn ghost" onclick={() => play({ t: 'answer', at: cap })} disabled={st.log.length === 0}><Icon name="check" /><span>{T.actions.minimum}</span></button>
      {:else if task === 'liar' && mode === 'probe'}
        <button class="btn" onclick={ask} disabled={selCount === 0 || selCount === st.n}>{T.actions.ask} · {selCount}</button>
        <button class="btn ghost" onclick={() => ((mode = 'answer'), (pick = null))} disabled={st.log.length === 0}><Icon name="check" /><span>{T.actions.answer}</span></button>
      {:else if answerable && mode === 'probe'}
        <button class="btn" onclick={() => ((mode = 'answer'), (pick = null))} disabled={st.log.length === 0}><Icon name="check" /><span>{T.actions.answer}</span></button>
      {:else if answerable}
        <button class="btn" onclick={check} disabled={pick === null}><Icon name="check" /><span>{T.actions.try}</span></button>
        {#if task === 'lowerBound'}
          <button class="btn ghost" class:on={pick === st.n} onclick={() => (pick = st.n)} aria-pressed={pick === st.n}>{T.actions.none}</button>
        {/if}
        <button class="btn ghost" onclick={() => ((mode = 'probe'), (pick = null))}><Icon name="search" /><span>{T.actions.more}</span></button>
      {/if}
      {#if st.adversary}<p class="note">{T.adversaryNote}</p>{/if}
    </div>
  {:else if over && !kidsToy}
    <div class="res" class:ok={session.solved}>
      <p>{verdict}</p>
      {#if st.answer}<p class="truth">{truthText}</p>{/if}
      {#if st.answer && !st.answer.ok}
        <button class="btn" onclick={backToSearch}><Icon name="undo" /><span>{T.actions.back}</span></button>
      {/if}
    </div>
  {/if}

  {#if !kidsToy}
    <div class="cards2" class:two={expert}>
      <section class="info">
        <h3 class="label">{T.log}</h3>
        <ol class="log">
          {#each st.log as e}<li>{logText(e)}</li>{:else}<li class="e">{T.logEmpty}</li>{/each}
        </ol>
      </section>
      {#if expert}
        <section class="info">
          {#if task === 'liar'}
            <dl class="unc">
              <div><dt class="label">{T.labels.clean}</dt><dd>{st.lies.filter((c) => c === 0).length}</dd></div>
              <div><dt class="label">{T.labels.oneLie}</dt><dd>{st.lies.filter((c) => c === 1).length}</dd></div>
              <div><dt class="label">{T.labels.left}</dt><dd>{candidates.length}</dd></div>
            </dl>
          {:else}
            <dl class="unc">
              <div><dt class="label">{T.labels.left}</dt><dd>{st.hi - st.lo + 1}</dd></div>
              <div><dt class="label">⌈log₂⌉</dt><dd>{Math.ceil(Math.log2(Math.max(1, st.hi - st.lo + 1)))}</dd></div>
            </dl>
          {/if}
        </section>
      {/if}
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
    padding: 18px 14px 16px;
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
    border-radius: 50%;
    background: #fff;
  }
  .kidcap .arrow {
    font: 700 30px var(--font);
  }

  /* toy */
  .doors {
    display: flex;
    gap: 6px;
    justify-content: center;
  }
  .door {
    flex: 1;
    max-width: 64px;
    border: 0;
    background: none;
    padding: 0;
    display: grid;
    gap: 4px;
    justify-items: center;
    cursor: pointer;
  }
  .door svg {
    width: 100%;
    height: auto;
    display: block;
  }
  .door small {
    font-size: 12px;
    color: var(--mute);
  }
  .door:disabled {
    cursor: default;
  }
  .door.out {
    opacity: 0.3;
  }
  .door:not(:disabled):hover svg {
    transform: translateY(-2px);
  }

  /* numbers */
  .grid100 {
    display: grid;
    grid-template-columns: repeat(10, 1fr);
    gap: 3px;
    background: #fff;
    border-radius: 14px;
    padding: 6px;
    user-select: none;
    width: 100%;
    max-width: 480px;
    justify-self: center;
  }
  .grid100.paint {
    touch-action: none;
  }
  .num {
    aspect-ratio: 1;
    border: 0;
    border-radius: 8px;
    background: var(--surface);
    font: 500 clamp(11px, 2.6vw, 15px) var(--font);
    font-variant-numeric: tabular-nums;
    cursor: pointer;
    padding: 0;
    min-width: 0;
  }
  .num:hover:not(:disabled) {
    background: var(--line);
  }
  .num:disabled {
    cursor: default;
    color: inherit;
  }
  .num.out {
    background: transparent;
    color: #c4c7cf;
  }
  .num.lie1 {
    background: repeating-linear-gradient(135deg, #fff3d6 0 4px, #ffe6a8 4px 8px);
  }
  .num.sel {
    background: var(--ink);
    color: #fff;
  }
  .num.last {
    box-shadow: inset 0 0 0 2px var(--ink);
  }
  .num.pick {
    background: #4f7cff;
    color: #fff;
  }
  .num.hit {
    background: #22a06b;
    color: #fff;
  }
  .num.wrong {
    background: var(--bad);
    color: #fff;
  }

  .selbar {
    width: 100%;
    max-width: 480px;
    justify-self: center;
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .selbar .label {
    margin-right: auto;
  }
  .chipbtn {
    border: 0;
    border-radius: 999px;
    background: #fff;
    padding: 0 14px;
    min-height: 36px;
    font: 500 14px var(--font);
    cursor: pointer;
  }
  .chipbtn:disabled {
    opacity: 0.4;
    cursor: default;
  }

  /* cards */
  .cards {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: 6px;
  }
  @media (min-width: 760px) {
    .cards {
      grid-template-columns: repeat(15, 1fr);
    }
  }
  .card {
    border: 0;
    border-radius: 10px;
    background: #d1d5db;
    min-height: 62px;
    display: grid;
    place-items: center;
    align-content: center;
    gap: 2px;
    cursor: pointer;
    padding: 6px 0 4px;
  }
  .card b {
    font: 600 20px var(--font);
    color: #fff;
  }
  .card small {
    font-size: 11px;
    color: #6b7280;
  }
  .card.up {
    background: #fff;
  }
  .card.up b {
    color: var(--ink);
  }
  .card.small b {
    color: #9ca3af;
  }
  .card.out {
    opacity: 0.35;
  }
  .card.pick {
    box-shadow: inset 0 0 0 3px #4f7cff;
  }
  .card.hit {
    box-shadow: inset 0 0 0 3px #22a06b;
  }
  .card.wrong {
    box-shadow: inset 0 0 0 3px var(--bad);
  }
  .card:disabled {
    cursor: default;
  }

  /* capacity */
  .parcels {
    display: flex;
    gap: 4px;
    justify-content: center;
    align-items: flex-end;
  }
  .box {
    flex: 1;
    max-width: 44px;
    height: var(--h);
    border-radius: 6px;
    color: #fff;
    font: 600 13px var(--font);
    display: grid;
    place-items: center;
  }
  .days {
    list-style: none;
    margin: 0;
    padding: 10px 12px;
    background: #fff;
    border-radius: 14px;
    display: grid;
    gap: 6px;
  }
  .days li {
    display: grid;
    grid-template-columns: 20px 1fr 28px;
    align-items: center;
    gap: 8px;
    font-size: 13px;
  }
  .days .dn {
    color: var(--mute);
  }
  .days .bar {
    display: flex;
    gap: 2px;
    height: 16px;
    max-width: 100%;
  }
  .days .bar i {
    border-radius: 3px;
  }
  .days li.late .dn,
  .days li.late .sum {
    color: var(--bad);
    font-weight: 600;
  }
  .capin {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .stepper {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .stepper .token {
    font: 600 20px var(--font);
  }
  .stepper input {
    width: 84px;
    height: 44px;
    border: 0;
    border-radius: 12px;
    background: #fff;
    text-align: center;
    font: 600 20px var(--font);
    font-variant-numeric: tabular-nums;
  }

  /* peak */
  .path {
    display: grid;
    gap: 4px;
    background: #fff;
    border-radius: 14px;
    padding: 10px 8px;
  }
  .mount {
    width: 100%;
    height: 56px;
    display: block;
  }
  .slopes,
  .pdoors {
    display: grid;
    grid-template-columns: repeat(var(--n), 1fr);
    gap: 3px;
  }
  .slopes {
    padding: 0 calc(50% / var(--n));
    grid-template-columns: repeat(calc(var(--n) - 1), 1fr);
  }
  .slope {
    aspect-ratio: 1;
    max-width: 34px;
    justify-self: center;
    width: 100%;
    border: 0;
    border-radius: 50%;
    background: var(--surface);
    font: 600 14px var(--font);
    cursor: pointer;
    padding: 0;
  }
  .slope.known {
    background: var(--ink);
    color: #fff;
  }
  .slope:disabled {
    cursor: default;
  }
  .slope:disabled:not(.known) {
    color: #c4c7cf;
  }
  .pdoor {
    height: 48px;
    border: 0;
    border-radius: 6px 6px 2px 2px;
    background: #4f7cff;
    color: #fff;
    font: 600 12px var(--font);
    padding: 0;
    cursor: pointer;
  }
  .pdoor:disabled {
    cursor: default;
  }
  .pdoor.out {
    opacity: 0.25;
  }
  .pdoor.pick {
    background: var(--ink);
  }
  .pdoor.hit {
    background: #22a06b;
  }
  .pdoor.wrong {
    background: var(--bad);
  }

  /* actions, result, log */
  .acts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .acts .btn {
    flex: 1 1 160px;
  }
  .acts .btn.ghost.on {
    background: var(--ink);
    color: #fff;
  }
  .note {
    flex: 1 1 100%;
    margin: 4px 0 0;
    font-size: 14px;
    color: var(--mute);
    line-height: 1.45;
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
  .res .truth {
    margin-top: 4px;
    font-weight: 400;
    color: var(--ink);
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
  .log {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 14px;
  }
  .log li {
    background: var(--chip);
    border-radius: 8px;
    padding: 3px 10px;
  }
  .log .e {
    background: none;
    padding: 0;
    color: var(--mute);
  }
  .unc {
    display: flex;
    flex-wrap: wrap;
    gap: 12px 28px;
    margin: 0;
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
