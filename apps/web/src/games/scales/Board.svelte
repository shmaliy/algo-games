<script lang="ts">
  import { answerSize, knownHeavier, uncertainty, type ScalesMove, type ScalesState } from '@games/core/scales';
  import type { BoardProps } from '../../lib/games.ts';
  import { fmt, i18n, plural } from '../../lib/i18n.svelte.ts';
  import { say } from '../../lib/speech.ts';
  import Icon from '../../components/Icon.svelte';
  import Balance from './Balance.svelte';
  import Sack from './Sack.svelte';
  import Poset from './Poset.svelte';
  import { TEXTS } from './texts.ts';
  import type { SackStyle } from './art.ts';

  let { session, track, version, changed, top, bottom }: BoardProps = $props();

  const S = $derived(TEXTS[i18n.lang]);
  const st = $derived.by(() => {
    void version;
    return session.state as ScalesState;
  });
  const style: SackStyle = $derived(track === 'kids' ? 'kids' : 'plain');
  const words = $derived(track !== 'kids');
  const need = $derived(answerSize(st.task, st.n));
  const single = $derived(need === 1);
  const L = (i: number) => S.letters[i];

  let mode = $state<'weigh' | 'answer'>('weigh');
  /** Bags picked for the next weighing. */
  let pan = $state<number[]>([]);
  /** The pair shown on the balance after a weighing: [left, right]. */
  let shown = $state<[number, number] | null>(null);
  let ans = $state<number[]>([]);
  let pending = false;

  // Reconcile local UI with the session after undo / restart / a new game.
  let prevLen = 0;
  $effect(() => {
    const len = st.log.length;
    if (len < prevLen) {
      pan = [];
      shown = null;
    }
    if (len === 0 && !st.answer) {
      mode = 'weigh';
      ans = [];
      shown = null;
    }
    prevLen = len;
  });

  // Voice for toddlers.
  let spokenFor = '';
  $effect(() => {
    if (track !== 'kids') return;
    const key = `${i18n.lang}|${st.log.length === 0}|${st.answer ? (st.answer.ok ? 'win' : 'wrong') : mode}`;
    if (key === spokenFor) return;
    spokenFor = key;
    const V = S.voice;
    if (st.answer) say(st.answer.ok ? 'scales.win' : 'scales.wrong', st.answer.ok ? V.win : V.wrong);
    else if (mode === 'answer') say('scales.answer', st.task === 'sort' ? V.answer : V.answerMax);
    else if (st.log.length === 0) say('scales.start', V.start);
  });

  const last = $derived(st.log[st.log.length - 1]);
  const tilt = $derived(shown && last ? (last.heavy === shown[0] ? -10 : 10) : 0);
  const left = $derived(shown ? shown[0] : (pan[0] ?? null));
  const right = $derived(shown ? shown[1] : (pan[1] ?? null));
  const reveal = $derived(st.answer?.reveal ?? null);

  const caption = $derived.by(() => {
    const C = S.stage;
    if (st.answer) return st.answer.ok ? C.right : C.counter;
    if (mode === 'answer') {
      if (ans.length === need) return C.ready;
      if (st.task === 'sort') return fmt(C.answerSort, { k: ans.length, n: st.n });
      if (st.task === 'max') return C.answerMax;
      if (st.task === 'second') return C.answerSecond;
      if (st.task === 'median') return C.answerMedian;
      return ans.length === 0 ? C.answerMaxmin1 : C.answerMaxmin2;
    }
    if (shown && last) return fmt(C.result, { a: L(last.heavy), b: L(last.light) });
    return pan.length === 1 ? C.second : C.put;
  });

  function play(m: ScalesMove) {
    const r = session.play(m);
    changed();
    return r;
  }

  function tap(i: number) {
    if (st.answer || pending) return;
    if (mode === 'answer') {
      const j = ans.indexOf(i);
      if (single) ans = j >= 0 ? [] : [i];
      else if (j >= 0) ans = ans.filter((x) => x !== i);
      else if (ans.length < need) ans = [...ans, i];
      if (track === 'kids' && ans.length === need) setTimeout(check, 450);
      return;
    }
    if (shown) {
      shown = null;
      pan = [];
    }
    pan = pan.includes(i) ? pan.filter((x) => x !== i) : [...pan, i];
    if (pan.length === 2) {
      const [a, b] = pan;
      pending = true;
      setTimeout(() => {
        pending = false;
        const r = play({ t: 'weigh', a, b });
        if (r.kind === 'applied') shown = [a, b];
        pan = [];
      }, 320);
    }
  }

  function check() {
    if (ans.length !== need || st.answer) return;
    play({ t: 'answer', items: ans });
  }

  function backToWeighing() {
    session.undo();
    changed();
    mode = 'weigh';
    ans = [];
  }

  function toAnswer() {
    mode = 'answer';
    ans = [];
    pan = [];
    shown = null;
  }

  // Keyboard for 7+: digits pick bags, Enter checks, Escape leaves the answer.
  function onkey(e: KeyboardEvent) {
    if (track === 'kids' || e.metaKey || e.ctrlKey || e.altKey) return;
    const d = Number(e.key);
    if (Number.isInteger(d) && d >= 1 && d <= st.n) {
      e.preventDefault();
      tap(d - 1);
    } else if (e.key === 'Enter' && mode === 'answer') {
      e.preventDefault();
      check();
    } else if (e.key === 'Escape' && mode === 'answer' && !st.answer) {
      mode = 'weigh';
      ans = [];
    }
  }

  const slotLabel = (j: number) => (st.task === 'maxmin' ? (j === 0 ? S.labels.max : S.labels.min) : st.task === 'sort' ? String(j + 1) : '');
  const bagSize = $derived(track === 'kids' ? 64 : st.n <= 4 ? 50 : st.n <= 6 ? 46 : 40);
  /** After the answer, bags grow with their weight so the order is visible without numbers. */
  const scaleOf = (i: number) => (reveal ? 0.72 + (0.5 * reveal[i]) / Math.max(1, st.n - 1) : 1);
  const expert = $derived(track === 'student' || track === 'senior');
  const known = $derived(expert ? knownHeavier(st) : null);
  const unc = $derived(expert ? uncertainty(st) : null);
  const verdict = $derived.by(() => {
    const a = st.answer;
    if (!a) return '';
    const V = S.verdict;
    if (!a.ok) return st.adversary ? V.wrong : V.wrongFixed;
    if (!a.proven) return V.lucky;
    const k = session.count;
    const unit = plural(k, S.unit);
    return k <= session.optimum ? fmt(V.perfect, { k, unit }) : fmt(V.over, { k, unit, opt: session.optimum });
  });
</script>

<svelte:window onkeydown={onkey} />

<div class="play">
  {@render top()}

  <section class="surface stage" aria-label={S.labels.scene}>
    <p class="cap" aria-live="polite">
      {#if words}{caption}{:else}
        <span class="kidcap" role="img" aria-label={caption}>
          {#if st.answer}<Icon name={st.answer.ok ? 'check' : 'restart'} size={30} />{:else if mode === 'answer'}<Icon name="order" size={30} />{:else}<Icon name="scales" size={30} />{/if}
        </span>
      {/if}
    </p>
    <svg class="scene" viewBox="0 46 400 194" role="img" aria-label={caption}>
      <Balance {left} {right} {tilt} {style} letters={S.letters} />
    </svg>

    {#if mode === 'answer' || st.answer}
      <div class="slots" aria-label={S.labels.answer}>
        {#each Array(need) as _, j}
          {@const item = st.answer ? st.answer.items[j] : ans[j]}
          <div class="slot" class:filled={item !== undefined}>
            {#if item !== undefined}
              <svg viewBox="-24 -24 48 48" width={bagSize * 0.78} height={bagSize * 0.78} role="img" aria-label="{S.item} {L(item)}"><Sack i={item} {style} letter={L(item)} /></svg>
            {:else if track === 'kids' && st.task === 'sort'}
              <!-- empty slots grow left to right: light to heavy, no words needed -->
              <svg viewBox="-24 -24 48 48" width={bagSize * (0.45 + (0.33 * j) / Math.max(1, need - 1))} height={bagSize * 0.78} aria-hidden="true">
                <circle r="21" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 4" />
              </svg>
            {:else if single}
              <Icon name="crown" size={24} />
            {/if}
            {#if words && slotLabel(j)}<small>{slotLabel(j)}</small>{/if}
          </div>
        {/each}
        {#if st.task === 'sort' && words}<span class="arrow" aria-hidden="true">{S.labels.order}</span>{/if}
      </div>
    {/if}

    <div class="tray" role="group" aria-label={S.labels.items}>
      {#each Array(st.n) as _, i}
        {@const inPan = mode === 'weigh' && !st.answer && (pan.includes(i) || (shown !== null && shown.includes(i)))}
        {@const picked = mode === 'answer' && !st.answer && ans.includes(i)}
        <button
          class="bag"
          class:on={inPan}
          class:pick={picked}
          style:--s={scaleOf(i)}
          onclick={() => tap(i)}
          aria-pressed={inPan || picked}
          aria-label="{S.item} {L(i)}{reveal ? `, ${reveal[i] + 1} ${S.kg}` : ''}"
        >
          <svg viewBox="-24 -24 48 48" style:--b={bagSize} aria-hidden="true"><Sack {i} {style} letter={L(i)} /></svg>
          {#if reveal && words}<small>{reveal[i] + 1} {S.kg}</small>{/if}
        </button>
      {/each}
    </div>
  </section>

  {#if !st.answer}
    <div class="acts">
      {#if mode === 'weigh'}
        <button class="btn" onclick={toAnswer} disabled={st.log.length === 0 && track !== 'kids'} aria-label={S.actions.answer}>
          <Icon name="order" />{#if words}<span>{S.actions.answer}</span>{/if}
        </button>
      {:else}
        {#if track !== 'kids'}
          <button class="btn" onclick={check} disabled={ans.length !== need}><Icon name="check" /><span>{S.actions.check}</span></button>
        {/if}
        <button class="btn ghost" onclick={() => ((mode = 'weigh'), (ans = []))} aria-label={S.actions.more}>
          <Icon name="scales" />{#if words}<span>{S.actions.more}</span>{/if}
        </button>
      {/if}
      {#if st.adversary && words}<p class="note">{S.adversaryNote}</p>{/if}
    </div>
  {:else}
    <div class="res" class:ok={st.answer.ok}>
      {#if words}<p>{verdict}</p>{/if}
      {#if !st.answer.ok}
        <button class="btn" onclick={backToWeighing} aria-label={S.actions.back}><Icon name="undo" />{#if words}<span>{S.actions.back}</span>{/if}</button>
      {/if}
    </div>
  {/if}

  {#if words}
    <div class="cards" class:two={expert}>
      <section class="info">
        <h3 class="label">{S.log}</h3>
        <ol class="log">
          {#each st.log as w}<li>{L(w.heavy)} &gt; {L(w.light)}</li>{:else}<li class="e">{S.logEmpty}</li>{/each}
        </ol>
      </section>
      {#if known && unc}
        <section class="info">
          <h3 class="label">{S.known}</h3>
          <Poset n={st.n} heavier={known} label={S.known} letters={S.letters} />
          <dl class="unc">
            <div><dt class="label">{st.task === 'sort' ? S.variants : S.answers}</dt><dd>{st.task === 'sort' ? unc.perms : unc.answers}</dd></div>
            {#if st.task === 'sort'}<div><dt class="label">⌈log₂⌉</dt><dd>{Math.ceil(Math.log2(Math.max(1, unc.perms)))}</dd></div>{/if}
          </dl>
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
    padding: 18px 14px 14px;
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
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: #fff;
  }
  .scene {
    width: 100%;
    height: auto;
    max-height: 40vh;
    display: block;
    margin: 4px 0 8px;
  }
  .slots {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    align-items: flex-end;
    gap: 8px;
    padding: 0 8px 12px;
  }
  .slot {
    display: grid;
    justify-items: center;
    align-content: end;
    gap: 2px;
    min-width: 54px;
    min-height: 58px;
    padding: 5px;
    border-radius: 14px;
    border: 2px dashed #d1d5db;
    color: #c4c7cf;
  }
  .slot.filled {
    border: 2px solid transparent;
    background: #fff;
  }
  .slot small {
    font: 500 12px var(--font);
    color: var(--mute);
  }
  .arrow {
    flex-basis: 100%;
    text-align: center;
    font-size: 13px;
    color: var(--mute);
  }
  .tray {
    background: #fff;
    border-radius: 16px;
    padding: 10px 8px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 4px 10px;
  }
  .bag {
    background: none;
    border: 0;
    padding: 4px;
    cursor: pointer;
    display: grid;
    justify-items: center;
    border-radius: 50%;
    min-width: 52px;
    min-height: 52px;
    transition: transform 0.15s, opacity 0.2s;
  }
  .bag svg {
    width: calc(var(--b) * 1px);
    height: calc(var(--b) * 1px);
    transform: scale(var(--s));
    transition: transform 0.6s cubic-bezier(0.3, 1.3, 0.5, 1);
  }
  .bag:hover {
    transform: translateY(-2px);
  }
  .bag.on {
    opacity: 0.25;
  }
  .bag.pick {
    opacity: 0.25;
  }
  .bag small {
    font: 500 13px var(--font);
    color: var(--mute);
  }
  .acts {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px;
  }
  .acts .btn {
    flex: 1 1 200px;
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
    margin: 0 0 12px;
  }
  .res.ok p {
    margin: 0;
  }
  .cards {
    display: grid;
    gap: 12px;
  }
  @media (min-width: 760px) {
    .cards.two {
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
    gap: 28px;
    margin: 8px 0 0;
  }
  .unc div {
    display: grid;
    gap: 2px;
  }
  .unc dd {
    margin: 0;
    font: 700 24px var(--font);
  }
  @media (min-width: 760px) {
    .bag svg {
      width: calc(var(--b) * 1.3px);
      height: calc(var(--b) * 1.3px);
    }
  }
  @media (max-width: 600px) {
    .scene {
      max-height: 30vh;
    }
    .stage {
      padding: 14px 10px 10px;
    }
  }
</style>
