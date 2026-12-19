import { games, type Result } from "./model";
// Legacy reaction matches shared the same catalog slot as Mafia.
export const archivedMatch = (h: Result) =>
  h.game === 2 && h.score.endsWith(" oy");
export function totals(list: Result[]) {
  const wins = list.filter((r) => r.result === "Galibiyet").length;
  const losses = list.filter((r) => r.result === "Yenilgi").length;
  const draws = list.filter((r) => r.result === "Beraberlik").length;
  const rated = wins + losses + draws;
  return {
    wins,
    losses,
    draws,
    count: list.length,
    rate: rated ? wins / rated : null,
  };
}
export function summary(list: Result[]) {
  const byGame = games.map((g, i) => {
    const rows = list.filter((h) => h.game === i && !archivedMatch(h));
    return { ...g, ...totals(rows), rows };
  });
  const favorite = [...byGame]
    .filter((g) => g.count)
    .sort((a, b) => b.count - a.count)[0];
  const best = byGame
    .filter((g) => g.count >= 3 && g.rate !== null && g.wins > 0)
    .sort((a, b) => b.rate! - a.rate!)[0];
  return { byGame, best, favorite, ...totals(list) };
}
