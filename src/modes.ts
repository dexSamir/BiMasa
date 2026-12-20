export type Length = "quick" | "standard" | "extended";
export const atlasDefaults = {
  auctions: true,
  bonusRolls: true,
  mortgage: true,
  evenBuild: true,
  vacation: false,
  doubleRent: true,
  risingRent: false,
  prisonRent: false,
  shuffle: false,
  allowBots: true,
  linkOnly: false,
};
export type Config = Partial<typeof atlasDefaults> & {
  board?: "classic" | "coast";
  capital?: number;

  circular?: boolean;
  id: string;
  count: number;
  length: Length;
  pace: "normal" | "quick" | "relaxed";
  target: 50 | 100 | 150;
};
type Spec = {
  game: number;
  id: string;
  title: string;
  min: number;
  max: number;
  teams: boolean;
  bots: boolean;
  adapter: "atlas" | "renk" | "okey" | "mafia" | "chain" | "score";
  seconds: number[];
  lengths: Length[];
  scoring: string;
};
const lengths: Length[] = ["quick", "standard"];
const cards = {
  game: 0,
  adapter: "renk",
  teams: false,
  bots: true,
  seconds: [45],
  lengths,
  scoring:
    "El bitince rakip kartları sayılır. Sayılar kendi değeri, eylemler 20, jokerler 50 puan.",
} as const;
const tiles = {
  game: 1,
  adapter: "okey",
  teams: false,
  bots: true,
  seconds: [45],
  lengths,
  min: 4,
  max: 4,
  scoring:
    "Herkes 20 ile başlar. Normal bitiş 2, çift veya jokerli bitiş katlamalı düşer.",
} as const;
export const modes: Spec[] = [
  { ...cards, id: "duel", title: "Düello", min: 2, max: 2, seconds: [45] },
  { ...cards, id: "classic", title: "Klasik", min: 2, max: 10, seconds: [45] },
  {
    ...cards,
    id: "partners",
    title: "2×2 takım",
    teams: true,
    min: 4,
    max: 4,
    seconds: [45],
  },
  { ...tiles, id: "solo", title: "Bireysel", seconds: [45] },
  { ...tiles, id: "pairs", title: "2×2 takım", teams: true, seconds: [45] },
  {
    game: 2,
    id: "mafia",
    title: "Klasik Mafya",
    adapter: "mafia",
    teams: false,
    bots: true,
    min: 4,
    max: 8,
    seconds: [20, 35, 60, 30],
    lengths: ["quick"],
    scoring:
      "Bir doktor, bir komiser ve vatandaşlar. 4–6 kişide bir, 7–8 kişide iki mafya var.",
  },
  {
    game: 3,
    id: "chain",
    title: "Zincir",
    adapter: "chain",
    min: 3,
    max: 10,
    teams: false,
    bots: true,
    seconds: [40, 75, 35],
    lengths: ["quick"],
    scoring: "Herkes bir adım ekler. Birlikte izleyin, puan yok.",
  },
  {
    game: 3,
    id: "score",
    title: "Çiz ve tahmin et",
    adapter: "score",
    min: 3,
    max: 10,
    teams: false,
    bots: false,
    seconds: [10, 75, 15, 5],
    lengths: ["quick"],
    scoring:
      "Sadece gerçek oyuncular. 10 sn içinde seç. Tahmin sırasına göre 12–2 puan, çizene her bilen için +3. Hedefe ulaşılan tur tamamlanır. En yüksek puan kazanır.",
  },
  {
    game: 4,
    id: "atlas",
    title: "Dünya turu",
    adapter: "atlas",
    min: 2,
    max: 8,
    teams: false,
    bots: true,
    seconds: [25, 45, 75],
    lengths: ["quick"],
    scoring:
      "Tur sınırı yok. İflas etmeden veya çekilmeden masada kalan son oyuncu kazanır.",
  },
];
export function defaults(game: number, id?: string): Config {
  const spec = modes.find((m) => m.game === game && (!id || m.id === id))!;
  return {
    id: spec.id,
    ...(game === 4
      ? { capital: 1500, board: "classic" as const, ...atlasDefaults }
      : {}),
    count: spec.id === "classic" ? 4 : game === 2 ? 5 : spec.min,
    length: "quick",
    pace: "normal",
    target: 100,
  };
}
export function configFor(game: number, input: unknown): Config | undefined {
  if (input === undefined || input === false) return defaults(game);
  if (input === true && game === 0) return defaults(0, "partners");
  if (!input || typeof input !== "object") return;
  const {
    id,
    count,
    length,
    pace,
    target,
    circular,
    capital = 1500,
    board = "classic",
  } = input as Config;
  const settings = { ...atlasDefaults };
  if (game === 4) {
    for (const key of Object.keys(settings) as (keyof typeof settings)[]) {
      const flag = (input as Config)[key];
      if (flag === undefined) continue;
      if (typeof flag !== "boolean") return;
      settings[key] = flag;
    }
    if (
      ![500, 1000, 1500, 2000, 2500, 3000].includes(capital) ||
      !["classic", "coast"].includes(board)
    )
      return;
  }
  const m = modes.find((s) => s.id === id && s.game === game);
  if (
    !m ||
    !Number.isInteger(count) ||
    count < m.min ||
    count > m.max ||
    !m.lengths.includes(length) ||
    !["normal", "quick", "relaxed"].includes(pace) ||
    ![50, 100, 150].includes(target)
  )
    return;
  return {
    id,
    ...(game === 4 ? { capital, board, ...settings } : {}),
    count,
    length,
    ...(game === 1 && circular === true ? { circular: true } : {}),
    pace: game >= 3 ? pace : "normal",
    target: id === "score" ? target : 100,
  };
}
export function playerRange(game: number) {
  const options = modes.filter((m) => m.game === game);
  const low = Math.min(...options.map((m) => m.min)),
    high = Math.max(...options.map((m) => m.max));
  return low === high ? String(low) : low + "–" + high;
}
export const specFor = (c: Config) => modes.find((m) => m.id === c.id)!;
export function lengthLabel(g: number, l: Length) {
  if (g === 4) return "Son oyuncuya kadar";
  return g === 2
    ? "Gece ve gündüz"
    : l === "quick"
      ? "Tek el"
      : g === 0
        ? "500 puan"
        : "20'den sıfıra";
}
export function label(c: Config) {
  const s = specFor(c);
  if (s.game === 4)
    return [
      c.board === "coast" ? "Büyük Dünya" : "Klasik",
      "$" + c.capital,
      { normal: "Normal", quick: "Hızlı", relaxed: "Rahat" }[c.pace],
      c.auctions ? "İhaleli" : "İhalesiz",
      c.bonusRolls ? "Çift zar bonusu" : "Tek atış",
    ].join(" · ");
  return (
    s.title +
    (c.circular ? " · Döngüsel seri" : "") +
    " · " +
    (s.game === 3
      ? (c.id === "score" ? c.target + " puan · " : "") +
        { normal: "Normal", quick: "Hızlı", relaxed: "Rahat" }[c.pace]
      : lengthLabel(s.game, c.length))
  );
}
