import { doors, doorsLevels } from '@games/core/doors';
import type { GameModule } from '../../lib/games.ts';
import Board from './Board.svelte';
import { TEXTS } from './texts.ts';

const mod: GameModule = { game: doors, levels: doorsLevels, strings: TEXTS, Board };
export default mod;
