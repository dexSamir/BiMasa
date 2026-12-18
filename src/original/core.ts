export type Random = (n: number) => number;
export type GameConfig = {
  players: string[];
  length: "quick" | "standard" | "extended";
  teams: boolean;
  circularSequences?: boolean;
};
export class RuleError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "RuleError";
  }
}
export function shuffled<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = random(index + 1);
    [result[index], result[swap]] = [result[swap]!, result[index]!];
  }
  return result;
}
export type TileColor = "red" | "yellow" | "blue" | "black";
export type Tile = {
  id: string;
  color: TileColor | null;
  number: number | null;
  joker?: boolean;
};
export type GameResult = {
  winners: string[];
  scores: Record<string, number>;
  reason: "finish" | "draw" | "abandoned";
  roundWinner?: string;
};
export type TileAction =
  | { type: "draw" | "take" }
  | { type: "discard" | "finish"; id: string }
  | { type: "indicator" };
type GameBase = {
  version: number;
  rule: string;
  turn: string;
  counts: Record<string, number>;
  stock: number;
  round: number;
  result: GameResult | null;
  scores: Record<string, number>;
  roundResult: GameResult | null;
  legal: string[];
};
export type OkeyWinningHand = {
  player: string;
  kind: "melds" | "pairs";
  groups: Array<{
    kind: "set" | "run" | "pair";
    tiles: Array<{ tile: Tile; as: { color: TileColor; number: number } }>;
  }>;
  discard: Tile;
  jokerDiscard: boolean;
  debit: number;
  charged: string[];
  before: Record<string, number>;
};
export type OkeyView = GameBase & {
  kind: "okey";
  circularSequences?: boolean;
  hand: Tile[];
  indicator: Tile;
  joker: Pick<Tile, "number" | "color">;
  discards: Record<string, Tile[]>;
  takingFrom: string;
  revealed?: Record<string, Tile[]>;
  winningHand?: OkeyWinningHand;
  drawCause?: "empty_stock" | "no_stock_progress";
};
