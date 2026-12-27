import { CATALOG, type GameModule } from './games.ts';

const cache = new Map<string, Promise<GameModule>>();

export function loadGame(id: string): Promise<GameModule> {
  const entry = CATALOG.find((g) => g.id === id);
  if (!entry) return Promise.reject(new Error(`unknown game ${id}`));
  let p = cache.get(id);
  if (!p) cache.set(id, (p = entry.load()));
  return p;
}
