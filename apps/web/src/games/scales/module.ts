import { scales, scalesLevels } from '@games/core/scales';
import type { GameModule } from '../../lib/games.ts';
import Board from './Board.svelte';
import { TEXTS } from './texts.ts';

const mod: GameModule = { game: scales, levels: scalesLevels, strings: TEXTS, Board };
export default mod;
