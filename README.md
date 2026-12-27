# algo-games

Browser games where you carry out the algorithm yourself instead of watching an animation of it. Every game is one mechanic stretched over a ladder of levels, from a toy for a three-year-old to a problem for a senior engineer.

**[Play it in the browser](https://shmaliy.github.io/algo-games/)**

TypeScript, Svelte, Vite. Works offline as a PWA. English, Polish, Ukrainian, Russian.

| Game | You learn | Levels |
| --- | --- | --- |
| Scales | sorting and selection by comparisons | from sorting 3 bags to the median of five |
| Doors | binary search | from "Where is the toy?" to a host who lies |
| Maze | graph search | from a walk to BFS, Dijkstra, 0-1 BFS and A* |

## The opponent does not play fair

If the answer were fixed in advance, you could win by luck. On the harder levels of Scales and Doors nothing is fixed. The engine keeps every arrangement that still fits what it has told you, and always answers in the way that leaves you the most work. It never contradicts itself, so you win only if your method is good in the worst case.

If you name an answer you have not proven, it shows you a counterexample: an arrangement that fits all your weighings and makes you wrong.

For small levels the minimum number of moves is not taken from a book. The engine computes it with an exact minimax over all remaining arrangements (`gameValue` in `packages/core/src/games/scales/model.ts`).

## Layout

```
packages/core   pure TypeScript engine and game models, no DOM
apps/web        Svelte PWA
content/<lang>  all texts
```

The random generator is seeded, so a seed and a list of moves replay any game exactly, including the opponent's choices.

## Run

```bash
npm install
npm run dev     # http://localhost:5190
npm test        # engine tests
npm run build
```

The tests check the opponent as well as the rules. In Scales, random strategies never beat the theoretical minimum, and a good strategy reaches it.

Built with Claude Code, under my direction. MIT license.
