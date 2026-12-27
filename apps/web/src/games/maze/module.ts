import { maze, mazeLevels } from '@games/core/maze';
import type { GameModule } from '../../lib/games.ts';
import Board from './Board.svelte';
import { TEXTS } from './texts.ts';

const mod: GameModule = { game: maze, levels: mazeLevels, strings: TEXTS, Board };
export default mod;
