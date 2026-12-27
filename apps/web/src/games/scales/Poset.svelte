<script lang="ts">
  import { COLORS, INKS } from './art.ts';
  /** Hasse diagram of what the weighings proved: heavier items above, only covering edges drawn. */
  let { n, heavier, label, letters }: { n: number; heavier: boolean[][]; label: string; letters: string } = $props();

  const layout = $derived.by(() => {
    // level = length of the longest known chain below the item
    const level = Array(n).fill(0);
    for (let changed = true; changed; ) {
      changed = false;
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++)
          if (heavier[a][b] && level[a] < level[b] + 1) {
            level[a] = level[b] + 1;
            changed = true;
          }
    }
    const top = Math.max(0, ...level);
    const rows: number[][] = Array.from({ length: top + 1 }, () => []);
    for (let i = 0; i < n; i++) rows[level[i]].push(i);
    const W = 320;
    const G = 46;
    const H = top * G + 48;
    const pos: [number, number][] = [];
    rows.forEach((row, lv) => row.forEach((i, j) => (pos[i] = [(W * (j + 1)) / (row.length + 1), H - 24 - lv * G])));
    const edges: [number, number][] = [];
    for (let a = 0; a < n; a++)
      for (let b = 0; b < n; b++) {
        if (!heavier[a][b]) continue;
        let covered = false;
        for (let c = 0; c < n && !covered; c++) if (heavier[a][c] && heavier[c][b]) covered = true;
        if (!covered) edges.push([a, b]);
      }
    return { W, H, pos, edges };
  });
</script>

<svg viewBox="0 0 {layout.W} {layout.H}" role="img" aria-label={label}>
  {#each layout.edges as [a, b]}
    <line x1={layout.pos[a][0]} y1={layout.pos[a][1]} x2={layout.pos[b][0]} y2={layout.pos[b][1]} />
  {/each}
  {#each layout.pos as [x, y], i}
    <circle cx={x} cy={y} r="15" fill={COLORS[i]} />
    <text {x} y={y + 5} text-anchor="middle" fill={INKS[i]}>{letters[i]}</text>
  {/each}
</svg>

<style>
  svg {
    width: 100%;
    max-height: 340px;
    display: block;
  }
  line {
    stroke: #c4c7cf;
    stroke-width: 2;
  }
  text {
    font: 600 14px var(--font);
  }
</style>
