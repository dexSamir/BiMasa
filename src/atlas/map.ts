import type { Config } from "../modes";
export const groups = [
  "Brezilya",
  "Türkiye",
  "İtalya",
  "Almanya",
  "Çin",
  "Fransa",
  "İngiltere",
  "ABD",
];
export const coastGroups = [
  "Azerbaycan",
  "İspanya",
  "Avustralya",
  "Brezilya",
  "Türkiye",
  "Japonya",
  "İtalya",
  "Almanya",
  "Çin",
  "Fransa",
  "İngiltere",
  "ABD",
];
export const bands = [
  "#00f586",
  "#008cff",
  "#ff2886",
  "#ffb600",
  "#ed1543",
  "#00e6cd",
  "#ac46ff",
  "#ff3163",
  "#ff6514",
  "#71ec00",
  "#624aff",
  "#f5e000",
];
export const colors = [
  "#00d9ff",
  "#ff4938",
  "#00f58a",
  "#ffe000",
  "#b85bff",
  "#9df700",
  "#ff329d",
  "#ff8700",
];
export type Kind =
  | "land"
  | "airport"
  | "energy"
  | "start"
  | "post"
  | "tax"
  | "treasure"
  | "customs"
  | "rest"
  | "inspection";
export type Stop = {
  name: string;
  image: string;
  tax?: "income" | "luxury";
  kind: Kind;
  price: number;
  group: number;
};
function land(group: number, name: string, image: string, price: number): Stop {
  return { name, image: image + ".png", group, price, kind: "land" };
}
function stop(kind: Exclude<Kind, "land">, name: string, image: string): Stop {
  return {
    kind,
    name,
    image,
    group: kind === "airport" ? 12 : kind === "energy" ? 13 : -1,
    price: kind === "airport" ? 200 : kind === "energy" ? 150 : 0,
  };
}
const airport = (code: string) =>
  stop("airport", code + " Havalimanı", "airport");
const surprise = () => stop("post", "Sürpriz", "post");
const treasure = () => stop("treasure", "Hazine", "treasure");
const start = stop("start", "Başlangıç", "start");
const jail = stop("customs", "Hapis", "customs");
const vacation = stop("rest", "Tatil", "rest");
const prison = stop("inspection", "Hapse git", "inspection");
const water = stop("energy", "Su Şirketi", "water");
const power = stop("energy", "Enerji Şirketi", "energy");
export const route: Stop[] = [
  start,
  land(0, "Salvador", "br", 60),
  treasure(),
  land(0, "Rio", "br", 60),
  { ...stop("tax", "Gelir vergisi", "income"), tax: "income" as const },
  airport("IST"),
  land(1, "Bursa", "tr", 100),
  land(1, "Ankara", "tr", 110),
  surprise(),
  land(1, "İstanbul", "tr", 120),
  jail,
  land(2, "Venedik", "it", 130),
  power,
  land(2, "Milano", "it", 140),
  land(2, "Roma", "it", 160),
  airport("MUC"),
  land(3, "Frankfurt", "de", 180),
  treasure(),
  land(3, "Münih", "de", 190),
  land(3, "Berlin", "de", 200),
  vacation,
  land(4, "Shenzhen", "cn", 210),
  surprise(),
  land(4, "Pekin", "cn", 220),
  land(4, "Şanghay", "cn", 240),
  airport("CDG"),
  land(5, "Lyon", "fr", 260),
  water,
  land(5, "Toulouse", "fr", 270),
  land(5, "Paris", "fr", 280),
  prison,
  land(6, "Liverpool", "gb", 290),
  land(6, "Manchester", "gb", 300),
  treasure(),
  land(6, "Londra", "gb", 320),
  airport("JFK"),
  surprise(),
  land(7, "San Francisco", "us", 360),
  { ...stop("tax", "Lüks vergisi", "luxury"), tax: "luxury" as const },
  land(7, "New York", "us", 400),
];
// Each edge has three countries, and ten cities in total.
function edge(
  group: number,
  corner: Stop,
  port: string,
  extra: Stop,
  first: Stop[],
  middle: Stop[],
  last: Stop[],
) {
  return [
    corner,
    ...first,
    ...middle.slice(0, 2),
    extra,
    airport(port),
    ...middle.slice(2),
    group % 2 === 0 ? surprise() : treasure(),
    ...last,
  ];
}
function country(group: number, flag: string, ...names: string[]) {
  return names.map((name) => land(group, name, flag, 0));
}
const worldRoute = [
  ...edge(
    0,
    start,
    "GYD",
    treasure(),
    country(0, "az", "Bakü", "Sumgayıt", "Lenkeran"),
    country(1, "es", "Malaga", "Valensiya", "Madrid", "Barselona"),
    country(2, "au", "Perth", "Brisbane", "Sidney"),
  ),
  ...edge(
    1,
    jail,
    "IST",
    power,
    country(3, "br", "Salvador", "Recife", "Rio"),
    country(4, "tr", "Bursa", "Ankara", "İstanbul"),
    country(5, "jp", "Kobe", "Osaka", "Kyoto", "Tokyo"),
  ),
  ...edge(
    2,
    vacation,
    "MUC",
    water,
    country(6, "it", "Venedik", "Milano", "Roma"),
    country(7, "de", "Hamburg", "Frankfurt", "Münih", "Berlin"),
    country(8, "cn", "Shenzhen", "Pekin", "Şanghay"),
  ),
  ...edge(
    3,
    prison,
    "LHR",
    surprise(),
    country(9, "fr", "Lyon", "Toulouse", "Paris"),
    country(10, "gb", "Bristol", "Liverpool", "Manchester", "Londra"),
    country(11, "us", "Miami", "Boston", "New York"),
  ),
];
// Spread all cities over the classic price range in $5 increments.
const worldCount = worldRoute.filter((s) => s.kind === "land").length;
let cityIndex = 0;
export const coastal = worldRoute.map((s) =>
  s.kind !== "land"
    ? s
    : {
        ...s,
        price: 60 + 5 * Math.round((68 * cityIndex++) / (worldCount - 1)),
      },
);
export const groupsFor = (v: AtlasView) =>
  v.rules.board === "coast" ? coastGroups : groups;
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
  sleeping: boolean;
  stamps: number[];
};
export type Deal = {
  to: number;
  give: number[];
  take: number[];
  pay: number;
  ask: number;
};
export type PendingTrade = {
  id: number;
  from: number;
  deal: Deal;
  mortgages: number[];
  balances: [number, number];
};
export type Auction = {
  lot: number;
  price: number;
  leader: number;
  active: number[];
};
export type AtlasCue = keyof typeof import("./sounds").atlasSounds;
export type AtlasView = {
  players: Traveler[];
  lots: Holding[];
  turn: number;
  actor: number;
  round: number;
  rules: Config;
  order: number[];
  pot: number;
  phase: "roll" | "buy" | "manage" | "debt" | "auction" | "end";
  dice: number[];
  rollId: number;
  path: number[];
  results?: {
    elapsed: number;
    turns: number;
    trades: number;
    doubles: number;
    messages: number;
    visits: number[];
    arrests: number[];
    history: { turn: number; values: number[] }[];
  };
  roller: number;
  doubles: number;
  bonus: boolean;
  log: {
    id: number;
    cue: AtlasCue;
    seat: number;
    text: string;
    at: number;
    withdrawn?: boolean;
    deal?: Deal;
    mortgages?: number[];
    from?: number;
    balances?: [number, number];
    lot?: number;
    recipient?: number;
  }[];
  trades: PendingTrade[];
  auction?: Auction;
  offeredBy: number[];

  changes: { seat: number; amount: number }[];

  flew: boolean;
  creditor: number;
};
export const members = (v: AtlasView, k: number) =>
  boardFor(v).flatMap((s, j) => (s.group === boardFor(v)[k].group ? [j] : []));
export const buildPrice = (v: AtlasView, k: number) =>
  50 * (1 + Math.floor(k / (v.lots.length / 4)));
export const loan = (v: AtlasView, k: number) =>
  Math.floor(boardFor(v)[k].price / 2);
export const release = (v: AtlasView, k: number) =>
  Math.ceil(loan(v, k) * 1.12);
// Purchase price alone is insufficient: Salvador and Rio both cost $60.
type Rates = readonly [number, number, number, number, number, number];
const rates: Record<number, Rates> = {
  60: [2, 10, 30, 90, 150, 240],
  70: [3, 15, 45, 140, 240, 350],
  80: [4, 20, 60, 190, 330, 460],
  90: [5, 25, 75, 230, 350, 500],
  100: [6, 30, 90, 260, 380, 540],
  110: [6, 30, 90, 280, 400, 560],
  120: [8, 40, 110, 300, 460, 610],
  130: [10, 50, 140, 440, 600, 740],
  140: [10, 50, 160, 460, 630, 760],
  150: [11, 55, 170, 480, 660, 800],
  160: [12, 60, 180, 500, 700, 900],
  170: [13, 65, 185, 520, 730, 900],
  180: [14, 70, 190, 540, 760, 950],
  190: [15, 70, 210, 560, 760, 960],
  200: [15, 80, 220, 600, 780, 1000],
  210: [18, 90, 240, 680, 850, 1000],
  220: [20, 90, 260, 710, 900, 1100],
  230: [20, 95, 275, 725, 910, 1100],
  240: [20, 100, 290, 740, 920, 1100],
  250: [20, 100, 305, 770, 935, 1100],
  260: [20, 100, 320, 800, 950, 1100],
  270: [20, 120, 350, 825, 1000, 1150],
  280: [25, 120, 350, 850, 1000, 1200],
  290: [25, 120, 380, 850, 1050, 1250],
  300: [26, 140, 400, 950, 1150, 1300],
  310: [28, 140, 420, 975, 1175, 1350],
  320: [30, 140, 440, 1000, 1200, 1400],
  330: [30, 150, 450, 1050, 1250, 1450],
  350: [34, 170, 520, 1100, 1325, 1500],
  360: [35, 180, 550, 1150, 1350, 1525],
  370: [39, 195, 550, 1250, 1500, 1700],
  400: [50, 200, 600, 1400, 1700, 2000],
};
// The world route spans the same price range, with intermediate cities between classic tiers.
const tiers = Object.keys(rates).map(Number);
function cityRates(s: Stop) {
  if (s.name === "Rio" && s.price === 60) return rates[80];
  if (rates[s.price]) return rates[s.price];
  const high = tiers.findIndex((t) => t > s.price);
  const a = tiers[high - 1],
    b = tiers[high];
  return rates[a].map((r, i) =>
    Math.round(r + ((rates[b][i] - r) * (s.price - a)) / (b - a)),
  );
}
export function grouped(v: AtlasView, keys: number[]) {
  const route = boardFor(v);
  return [...keys].sort((a, b) => route[a].group - route[b].group || a - b);
}
export const airportRates = [25, 50, 100, 200];
export const companyRates = [4, 10];
export function rentTable(v: AtlasView, k: number) {
  const s = boardFor(v)[k],
    lot = v.lots[k];
  const group = members(v, k);
  const owned =
    lot.owner < 0
      ? 0
      : group.filter((j) => v.lots[j].owner === lot.owner && !v.lots[j].pledged)
          .length;
  const active = s.kind === "land" ? lot.level : owned - 1;
  const doubled =
    s.kind === "land" && owned === group.length && !!v.rules.doubleRent;
  const multiplier = v.rules.risingRent
    ? 1 + Math.max(0, v.round - 12) * 0.18
    : 1;
  const schedule =
    s.kind === "airport"
      ? airportRates
      : s.kind === "energy"
        ? companyRates.map((rate) => rate * (v.dice[0] + v.dice[1]))
        : s.kind === "land"
          ? cityRates(s)
          : [];
  const amounts = schedule.map((r, i) =>
    Math.min(2000, Math.round(r * multiplier * (doubled && !i ? 2 : 1))),
  );
  const suspended =
    lot.pledged ||
    lot.owner < 0 ||
    (!v.rules.prisonRent && !!v.players[lot.owner].held);
  return {
    amounts,
    active,
    doubled,
    multiplier,
    current: suspended ? 0 : (amounts[active] ?? 0),
  };
}
export function rent(v: AtlasView, k: number) {
  return rentTable(v, k).current;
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
    v.lots[k]?.owner === i && members(v, k).every((j) => v.lots[j].level === 0)
  );
}
export function canMortgage(v: AtlasView, i: number, k: number) {
  return v.rules.mortgage && tradable(v, i, k) && !v.lots[k].pledged;
}
export function canBuild(v: AtlasView, k: number) {
  const l = v.lots[k];
  return (
    boardFor(v)[k].kind === "land" &&
    l.owner === v.turn &&
    l.level < 5 &&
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

export function canOffer(v: AtlasView, i: number) {
  return (
    v.players[i]?.out === false &&
    !v.offeredBy.includes(i) &&
    v.players.some((p, j) => j !== i && !p.out && !paired(v, i, j)) &&
    (v.phase === "roll" || v.phase === "buy" || v.phase === "manage")
  );
}

export function paired(v: AtlasView, i: number, j: number) {
  return v.trades.some(
    (t) =>
      (t.from === i && t.deal.to === j) || (t.from === j && t.deal.to === i),
  );
}
