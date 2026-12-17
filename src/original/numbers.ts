import { tileColors, type PhysicalTile, type NumberedTile } from "./tiles";
export function physical(n: number): PhysicalTile {
  const id = String(n);
  return n >= 104
    ? { id, color: null, number: null }
    : {
        id,
        color: tileColors[Math.floor((n % 52) / 13)],
        number: (n % 13) + 1,
      };
}
export function indicator(n: number) {
  return physical(n) as NumberedTile;
}
export function numberOf(tile: { id: string }) {
  return Number(tile.id);
}
