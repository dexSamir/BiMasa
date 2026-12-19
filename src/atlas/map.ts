import type { Config } from "../modes";
export const groups = [
  "Brezilya",
  "Türkiye",
  "İtalya",
  "Çin",
  "Fransa",
  "İngiltere",
];
export const coastGroups = [
  "Azerbaycan",
  "İspanya",
  "Avustralya",
  "ABD",
  "Türkiye",
  "Japonya",
];
export const bands = [
  "#2dd4bf",
  "#f79964",
  "#76adff",
  "#fc82ba",
  "#e4ba4c",
  "#ac95ff",
  "#dedafa",
  "#a0cf65",
];
export const colors = [
  "#79afff",
  "#ff9079",
  "#63eacf",
  "#ffcf60",
  "#e79bff",
  "#b1ed74",
  "#ff94bf",
  "#a893ff",
];
export type Kind =
  | "land"
  | "airport"
  | "energy"
  | "start"
  | "post"
  | "customs"
  | "rest"
  | "inspection";
export type Stop = {
  name: string;
  icon: string;
  kind: Kind;
  price: number;
  group: number;
};
function land(group: number, name: string, icon: string, price: number): Stop {
  return { name, icon, group, price, kind: "land" };
}
function stop(kind: Exclude<Kind, "land">, name: string, icon: string): Stop {
  return {
    kind,
    name,
    icon,
    group: kind === "airport" ? 6 : kind === "energy" ? 7 : -1,
    price: kind === "airport" ? 200 : kind === "energy" ? 150 : 0,
  };
}
function makeMap(coast: boolean) {
  const cities = coast
    ? [
        ["🇦🇿", "Bakü", "Sumgayıt", "Lenkeran"],
        ["🇪🇸", "Malaga", "Valensiya", "Barselona"],
        ["🇦🇺", "Perth", "Brisbane", "Sidney"],
        ["🇺🇸", "Seattle", "Miami", "Boston"],
        ["🇹🇷", "İzmir", "Antalya", "Bodrum"],
        ["🇯🇵", "Kobe", "Osaka", "Yokohama"],
      ]
    : [
        ["🇧🇷", "Salvador", "Recife", "Rio"],
        ["🇹🇷", "Ankara", "İzmir", "İstanbul"],
        ["🇮🇹", "Napoli", "Roma", "Milano"],
        ["🇨🇳", "Şanghay", "Pekin", "Guangzhou"],
        ["🇫🇷", "Lyon", "Nice", "Paris"],
        ["🇬🇧", "Bristol", "Manchester", "Londra"],
      ];
  const ports = coast
    ? ["GYD", "SYD", "MIA", "KIX"]
    : ["IST", "FCO", "CDG", "JFK"];
  const airport = (n: number) =>
    stop("airport", ports[n] + " Havalimanı", "✈️");
  const city = (g: number, n: number) =>
    land(
      g,
      cities[g][n + 1],
      cities[g][0],
      [60, 100, 140, 210, 240, 280][g] + 10 * n,
    );
  const surprise = () => stop("post", "Sürpriz", "❓");
  return [
    stop("start", "Başlangıç", "🏁"),
    city(0, 0),
    city(0, 1),
    coast ? surprise() : city(0, 2),
    airport(0),
    city(1, 0),
    city(1, 1),
    city(1, 2),
    stop("customs", "Hapis", "🔒"),
    city(2, 0),
    stop("energy", "Su Şirketi", "💧"),
    city(2, 1),
    airport(1),
    coast ? city(0, 2) : surprise(),
    city(2, 2),
    surprise(),
    stop("rest", "Tatil", "🏝️"),
    city(3, 0),
    city(3, 1),
    city(3, 2),
    airport(2),
    city(4, 0),
    city(4, 1),
    city(4, 2),
    stop("inspection", "Hapse git", "🚔"),
    city(5, 0),
    surprise(),
    city(5, 1),
    airport(3),
    city(5, 2),
    stop("energy", "Enerji Şirketi", "⚡"),
    surprise(),
  ];
}
export const route = makeMap(false),
  coastal = makeMap(true);
export const boardFor = (v: AtlasView) =>
  v.rules.board === "coast" ? coastal : route;
export const money = (amount: number) =>
  (amount < 0 ? "−" : "") + "$" + Math.abs(amount);
export type Holding = { owner: number; level: number; pledged: boolean };
export type Traveler = {
  cash: number;
  at: number;
  out: boolean;
  held: number;
  passes: number;
  stamps: number[];
};
export type Deal = {
  to: number;
  give: number[];
  take: number[];
  pay: number;
  ask: number;
};
export type Auction = {
  lot: number;
  price: number;
  leader: number;
  active: number[];
};
export type AtlasView = {
  players: Traveler[];
  lots: Holding[];
  turn: number;
  actor: number;
  round: number;
  rules: Config;
  order: number[];
  pot: number;
  phase: "roll" | "buy" | "manage" | "debt" | "auction" | "trade" | "end";
  dice: number[];
  rollId: number;
  roller: number;
  doubles: number;
  bonus: boolean;
  log: { seat: number; text: string; at: number; deal?: Deal; from?: number }[];
  offer?: Deal;
  auction?: Auction;
  traded: boolean;
  flew: boolean;
  creditor: number;
};
export const members = (v: AtlasView, k: number) =>
  boardFor(v).flatMap((s, j) => (s.group === boardFor(v)[k].group ? [j] : []));
export const buildPrice = (v: AtlasView, k: number) =>
  60 + 20 * boardFor(v)[k].group;
export const loan = (v: AtlasView, k: number) =>
  Math.floor(boardFor(v)[k].price / 2);
export const release = (v: AtlasView, k: number) =>
  Math.ceil(loan(v, k) * 1.12);
export function rent(v: AtlasView, k: number) {
  const s = boardFor(v)[k],
    lot = v.lots[k];
  if (
    lot.pledged ||
    lot.owner < 0 ||
    (!v.rules.prisonRent && v.players[lot.owner].held)
  )
    return 0;
  const owned = members(v, k).filter(
    (j) => v.lots[j].owner === lot.owner && !v.lots[j].pledged,
  ).length;
  const base =
    s.kind === "airport"
      ? [0, 42, 98, 195, 320][owned]
      : s.kind === "energy"
        ? (v.dice[0] + v.dice[1]) * (owned === 2 ? 12 : 5)
        : Math.round(s.price * [0.13, 0.44, 0.82, 1.28, 1.95][lot.level]) *
          (owned === 3 && v.rules.doubleRent && !lot.level ? 2 : 1);
  return v.rules.risingRent
    ? Math.round(base * (1 + Math.max(0, v.round - 12) * 0.18))
    : base;
}
export function worth(v: AtlasView, i: number) {
  return v.players[i].out
    ? 0
    : v.lots.reduce(
        (sum, l, k) =>
          sum +
          (l.owner === i
            ? boardFor(v)[k].price +
              l.level * buildPrice(v, k) -
              (l.pledged ? release(v, k) : 0)
            : 0),
        v.players[i].cash,
      );
}
export function tradable(v: AtlasView, i: number, k: number) {
  return (
    v.lots[k]?.owner === i &&
    !v.lots[k].pledged &&
    members(v, k).every((j) => v.lots[j].level === 0)
  );
}
export function canBuild(v: AtlasView, k: number) {
  const l = v.lots[k];
  return (
    boardFor(v)[k].kind === "land" &&
    l.owner === v.turn &&
    l.level < 4 &&
    members(v, k).every(
      (j) =>
        v.lots[j].owner === l.owner &&
        !v.lots[j].pledged &&
        (!v.rules.evenBuild || v.lots[j].level >= l.level),
    )
  );
}
export function canSell(v: AtlasView, k: number) {
  const l = v.lots[k];
  return (
    l.owner === v.turn &&
    l.level > 0 &&
    members(v, k).every((j) => !v.rules.evenBuild || v.lots[j].level <= l.level)
  );
}
export function flights(v: AtlasView) {
  const p = v.players[v.turn];
  return v.phase === "manage" &&
    !v.flew &&
    boardFor(v)[p.at].kind === "airport" &&
    v.lots[p.at].owner === v.turn &&
    !v.lots[p.at].pledged
    ? members(v, p.at).filter(
        (k) => k !== p.at && v.lots[k].owner === v.turn && !v.lots[k].pledged,
      )
    : [];
}
export const minimum = (a: Auction) => a.price + 10;
