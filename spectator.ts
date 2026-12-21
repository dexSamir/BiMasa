import type { Match } from "./engine";
import { boardFor } from "./src/atlas/map";

// A spectator has no seat. Never derive this from a player's private board.
export function watch(m: Match) {
  const { cards, tiles, mafia, drawing, atlas, b } = m;
  if (cards) {
    const { kind, number, color } = cards.discards.at(-1)!;
    return {
      kind: "uno" as const,
      turn: b.turn,
      counts: cards.hands.map((hand) => hand.length),
      top: { kind, number, color },
      color: cards.color,
      stock: cards.stock.length,
    };
  }
  if (tiles)
    return {
      kind: "okey" as const,
      turn: b.turn,
      stock: tiles.stock.length,
      indicator: b.indicator,
      tops: [...b.tops],
      counts: m.hands.map((hand) => hand.length),
    };
  if (mafia)
    return {
      kind: "mafia" as const,
      phase: mafia.phase,
      alive: [...mafia.alive],
    };
  if (atlas) {
    const stops = boardFor(atlas.v);
    return {
      kind: "atlas" as const,
      turn: b.turn,
      seats: atlas.v.players.map(({ at, cash, out }) => ({
        place: stops[at].name,
        cash,
        out,
      })),
    };
  }
  if (drawing?.rule === "cizgi-1")
    return {
      kind: "chain" as const,
      step: drawing.step,
      pictures: m.finished
        ? m.chains.flatMap((entries) =>
            entries.flatMap((entry) =>
              entry.kind === "drawing" && !entry.fallback
                ? [
                    {
                      kind: entry.kind,
                      player: entry.player,
                      step: entry.step,
                      drawing: entry.drawing,
                    },
                  ]
                : [],
            ),
          )
        : undefined,
    };
  if (drawing?.rule === "cizgi-2")
    return {
      kind: "score" as const,
      phase: drawing.phase,
      turn: b.turn,
      scores: [...b.scores],
    };
}

export function reportable(
  m: Match,
  seat: number,
  player: string,
  step: number,
) {
  const state = m.drawing;
  if (!state) return false;
  if (state.rule === "cizgi-2")
    return (
      seat >= 0 &&
      !!state.drawing &&
      state.drawer === player &&
      state.step === step
    );
  if (m.finished)
    return m.chains.some((entries) =>
      entries.some(
        (e) =>
          e.player === player &&
          e.step === step &&
          (seat >= 0 || (e.kind === "drawing" && !e.fallback)),
      ),
    );
  if (seat < 0) return false;
  const previous = m.view(seat).previousEntry;
  return previous?.player === player && previous.step === step;
}
