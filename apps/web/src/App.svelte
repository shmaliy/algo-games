<script lang="ts">
  import { route } from './lib/router.svelte.ts';
  import { progress } from './lib/progress.svelte.ts';
  import { i18n, ui } from './lib/i18n.svelte.ts';
  import TrackPicker from './screens/TrackPicker.svelte';
  import Catalog from './screens/Catalog.svelte';
  import LevelMap from './screens/LevelMap.svelte';
  import LevelScreen from './screens/LevelScreen.svelte';

  let picking = $state(false);
  const track = $derived(progress.track ?? 'school');

  $effect(() => {
    document.documentElement.dataset.track = track;
  });
  $effect(() => {
    document.documentElement.lang = i18n.lang;
    document.title = ui().app.title;
  });
</script>

{#if progress.track === null || picking}
  <TrackPicker done={() => (picking = false)} canClose={progress.track !== null} />
{:else if route.current.name === 'catalog'}
  <Catalog {track} pick={() => (picking = true)} />
{:else if route.current.name === 'map'}
  {#key route.current.game}<LevelMap game={route.current.game} {track} />{/key}
{:else}
  {#key `${route.current.game}/${route.current.level}`}
    <LevelScreen game={route.current.game} level={route.current.level} {track} />
  {/key}
{/if}
