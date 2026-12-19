export const groups = [
  "Kafkasya",
  "Akdeniz",
  "Kuzey",
  "Pasifik",
  "Amerika",
  "Uzak Doğu",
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
];
export type Kind =
  | "land"
  | "airport"
  | "energy"
  | "start"
  | "post"
  | "customs"
  | "rest"
  | "inspection"
  | "tax";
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
    price: kind === "airport" ? 260 : kind === "energy" ? 175 : 0,
  };
}
export const route: Stop[] = [
  stop("start", "Terminal", "🧭"),
  land(0, "Azerbaycan", "🇦🇿", 110),
  land(0, "Gürcistan", "🇬🇪", 120),
  stop("post", "Posta", "✉️"),
  land(0, "Ermenistan", "🇦🇲", 130),
  stop("airport", "Bakü", "✈️"),
  land(1, "Türkiye", "🇹🇷", 145),
  land(1, "Yunanistan", "🇬🇷", 155),
  stop("customs", "Gümrük", "🛂"),
  land(1, "İtalya", "🇮🇹", 165),
  stop("energy", "Rüzgâr", "💨"),
  land(2, "Norveç", "🇳🇴", 185),
  land(2, "İsveç", "🇸🇪", 195),
  stop("post", "Posta", "✉️"),
  land(2, "Finlandiya", "🇫🇮", 205),
  stop("airport", "Oslo", "✈️"),
  stop("rest", "Festival", "🎪"),
  land(3, "Endonezya", "🇮🇩", 225),
  land(3, "Avustralya", "🇦🇺", 235),
  stop("tax", "Vergi", "🏛️"),
  land(3, "Yeni Zelanda", "🇳🇿", 245),
  land(4, "Brezilya", "🇧🇷", 265),
  stop("energy", "Güneş", "☀️"),
  land(4, "Meksika", "🇲🇽", 275),
  stop("inspection", "Denetim", "🚧"),
  land(4, "Kanada", "🇨🇦", 285),
  stop("airport", "Toronto", "✈️"),
  land(5, "Japonya", "🇯🇵", 315),
  stop("post", "Posta", "✉️"),
  land(5, "Güney Kore", "🇰🇷", 330),
  stop("tax", "Bakım", "🛠️"),
  land(5, "Çin", "🇨🇳", 345),
];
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
  limit: number;
  phase: "roll" | "buy" | "manage" | "debt" | "auction" | "trade" | "end";
  dice: number[];
  rollId: number;
  roller: number;
  doubles: number;
  bonus: boolean;
  log: { seat: number; text: string }[];
  offer?: Deal;
  auction?: Auction;
  traded: boolean;
  flew: boolean;
  creditor: number;
};
export const members = (k: number) =>
  route.flatMap((s, j) => (s.group === route[k].group ? [j] : []));
export const buildPrice = (k: number) => 60 + 20 * route[k].group;
export const loan = (k: number) => Math.floor(route[k].price / 2);
export const release = (k: number) => Math.ceil(loan(k) * 1.12);
export function rent(v: AtlasView, k: number) {
  const s = route[k],
    lot = v.lots[k];
  if (lot.pledged || lot.owner < 0) return 0;
  const owned = members(k).filter(
    (j) => v.lots[j].owner === lot.owner && !v.lots[j].pledged,
  ).length;
  if (s.kind === "airport") return [0, 42, 98, 195][owned];
  if (s.kind === "energy")
    return (v.dice[0] + v.dice[1]) * (owned === 2 ? 12 : 5);
  return Math.round(
    s.price * [owned === 3 ? 0.28 : 0.13, 0.44, 0.82, 1.28, 1.95][lot.level],
  );
}
export function worth(v: AtlasView, i: number) {
  return v.players[i].out
    ? 0
    : v.lots.reduce(
        (sum, l, k) =>
          sum +
          (l.owner === i
            ? route[k].price +
              l.level * buildPrice(k) -
              (l.pledged ? release(k) : 0)
            : 0),
        v.players[i].cash,
      );
}
export function tradable(v: AtlasView, i: number, k: number) {
  return (
    v.lots[k]?.owner === i &&
    !v.lots[k].pledged &&
    members(k).every((j) => v.lots[j].level === 0)
  );
}
export function canBuild(v: AtlasView, k: number) {
  const l = v.lots[k];
  return (
    route[k].kind === "land" &&
    l.owner === v.turn &&
    l.level < 4 &&
    members(k).every(
      (j) =>
        v.lots[j].owner === l.owner &&
        !v.lots[j].pledged &&
        v.lots[j].level >= l.level,
    )
  );
}
export function canSell(v: AtlasView, k: number) {
  const l = v.lots[k];
  return (
    l.owner === v.turn &&
    l.level > 0 &&
    members(k).every((j) => v.lots[j].level <= l.level)
  );
}
export function flights(v: AtlasView) {
  const p = v.players[v.turn];
  return v.phase === "manage" &&
    !v.flew &&
    route[p.at].kind === "airport" &&
    v.lots[p.at].owner === v.turn &&
    !v.lots[p.at].pledged
    ? members(p.at).filter(
        (k) => k !== p.at && v.lots[k].owner === v.turn && !v.lots[k].pledged,
      )
    : [];
}
export const minimum = (a: Auction) => a.price + 10;
