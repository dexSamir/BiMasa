import type { Tile, TileColor } from '../../shared/src/index';

export const tileColors = ['red', 'yellow', 'blue', 'black'] as const satisfies readonly TileColor[];

export type NumberedTile = { id: string; color: TileColor; number: number };
type FalseJoker = { id: string; color: null; number: null };
export type PhysicalTile = NumberedTile | FalseJoker;
export type JokerFace = Pick<NumberedTile, 'color' | 'number'>;

export function createOkeyTiles(): PhysicalTile[] {
  const tiles: PhysicalTile[] = [];
  for (const color of tileColors) {
    for (let number = 1; number <= 13; number++) {
      for (let copy = 0; copy < 2; copy++) {
        tiles.push({ id: `tile-${color}-${number}-${copy}`, color, number });
      }
    }
  }
  tiles.push(
    { id: 'tile-false-0', color: null, number: null },
    { id: 'tile-false-1', color: null, number: null },
  );
  return tiles;
}

export function jokerFace(indicator: NumberedTile): JokerFace {
  return { color: indicator.color, number: (indicator.number % 13) + 1 };
}

export function isOkey(tile: PhysicalTile, joker: JokerFace): boolean {
  return tile.color === joker.color && tile.number === joker.number;
}

export function effectiveFace(tile: PhysicalTile, joker: JokerFace): JokerFace {
  return tile.color === null ? joker : { color: tile.color, number: tile.number };
}

export function publicTile(tile: PhysicalTile, joker: JokerFace): Tile {
  return isOkey(tile, joker) ? { ...tile, joker: true } : { ...tile };
}
