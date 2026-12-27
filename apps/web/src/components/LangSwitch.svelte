<script lang="ts">
  import { i18n, LANGS, LANG_NAMES, setLang, ui } from '../lib/i18n.svelte.ts';
</script>

<div class="langs" role="group" aria-label={ui().lang.label}>
  {#each LANGS as l}
    <button lang={l} aria-pressed={i18n.lang === l} title={LANG_NAMES[l]} onclick={() => setLang(l)}>{l.toUpperCase()}</button>
  {/each}
</div>

<style>
  .langs {
    display: inline-flex;
    gap: 2px;
  }
  button {
    border: 0;
    background: none;
    cursor: pointer;
    font: 500 13px var(--font);
    letter-spacing: 0.06em;
    padding: 6px 7px;
    min-height: 40px;
    color: var(--mute);
    border-bottom: 2px solid transparent;
  }
  button[aria-pressed='true'] {
    color: var(--ink);
    border-bottom-color: var(--ink);
  }
</style>
