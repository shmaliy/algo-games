import type { Band, Game, LevelDef, Session } from '@games/core';
import type { Component, Snippet } from 'svelte';
import ScalesArt from '../games/scales/Art.svelte';
import DoorsArt from '../games/doors/Art.svelte';
import MazeArt from '../games/maze/Art.svelte';
import type { Lang, PluralForms } from './i18n.svelte.ts';
import type { Track } from './tracks.ts';

export type Topic = 'sorting' | 'search' | 'graphs' | 'ds' | 'dp' | 'complexity';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Props every game board receives from the level screen. */
export interface BoardProps {
  session: Session<any, any, any>;
  track: Track;
  /** Bumped by the shell after every change so the board re-reads the session. */
  version: number;
  /** The board calls this after it played a move. */
  changed: () => void;
  /** Shell content above the board: move track, undo and restart. */
  top: Snippet;
  /** Shell content after the board: the debrief once the level is solved. */
  bottom: Snippet;
}

export interface LevelStrings {
  title: string;
  goal: string;
  idea: string;
  short: string;
  proof: string;
  pseudo: string;
  complexity: string;
  refs?: string;
  /** What a move is called on this level, when it differs from the game's unit. */
  unit?: PluralForms;
}

export interface GameStrings {
  unit: PluralForms;
  levels: Record<string, LevelStrings>;
  refs?: string;
  /** Replaces the shell's out-of-moves warning when the game has no final answer to give. */
  outOfMoves?: string;
}

export interface GameModule {
  game: Game<any, any, any>;
  levels: LevelDef<any>[];
  strings: Record<Lang, GameStrings>;
  Board: Component<BoardProps>;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export type GameId = 'scales' | 'maze' | 'doors';

export interface CatalogEntry {
  id: GameId;
  /** Catalog picture, drawn without loading the game chunk. */
  Art: Component<{ track: Track }>;
  topics: Topic[];
  bands: Band[];
  levels: number;
  load: () => Promise<GameModule>;
}

/** F1 catalog. Each game is its own lazily loaded chunk (≤ 150 KB budget per game). */
export const CATALOG: CatalogEntry[] = [
  {
    id: 'scales',
    Art: ScalesArt,
    topics: ['sorting', 'complexity'],
    bands: ['3-6', '7-10', '10-14', 'student', 'interview', 'senior'],
    levels: 7,
    load: () => import('../games/scales/module.ts').then((m) => m.default),
  },
  {
    id: 'maze',
    Art: MazeArt,
    topics: ['graphs', 'complexity'],
    bands: ['3-6', '7-10', '10-14', 'student', 'interview', 'senior'],
    levels: 6,
    load: () => import('../games/maze/module.ts').then((m) => m.default),
  },
  {
    id: 'doors',
    Art: DoorsArt,
    topics: ['search', 'complexity'],
    bands: ['3-6', '7-10', '10-14', 'student', 'interview', 'senior'],
    levels: 6,
    load: () => import('../games/doors/module.ts').then((m) => m.default),
  },
];
