import { test, expect } from "vitest";
import { atlasCues } from "../src/atlas/sounds";
import { Match } from "../engine";
import { Atlas } from "../src/atlas/game";
import { rent, flights, loan, release, worth } from "../src/atlas/map";
import { configFor, defaults } from "../src/modes";
const setup = (count = 2) =>
  new Atlas({ ...defaults(4), board: "coast", count }, () => 0);
test("config, actor, revision and timeout are checked on the server", () => {
  const c = defaults(4);
  expect(configFor(4, { ...c, capital: -1 })).toBeUndefined();
  expect(configFor(4, { ...c, auctions: 1 })).toBeUndefined();
  const m = new Match(
    4,
    { ...c, board: "coast", pace: "quick", bonusRolls: false, auctions: false },
    () => 0,
  );
  const move = {
    kind: "atlas",
    atlas: { type: "roll" as const },
    step: m.b.step,
    revision: m.b.revision,
  };
  expect(m.act(1, move)).toBe(false);
  expect(m.act(0, move)).toBe(true);
  expect(m.act(0, move)).toBe(false);
  expect(m.b.duration).toBe(25000);
  m.advance();
  expect(m.atlas!.v.phase).toBe("manage");
  m.advance();
  expect(m.b.turn).toBe(1);
});
test("auction skips insolvent seats and transfers once", () => {
  const a = setup(3),
    v = a.v;
  v.players[2].cash = 5;
  a.act(0, { type: "roll" });
  a.act(0, { type: "skip" });
  expect(v.actor).toBe(1);
  for (const amount of [-1, 9, 2000, 10.5, Infinity])
    expect(a.act(1, { type: "bid", amount })).toBe(false);
  expect(a.act(1, { type: "bid", amount: 100 })).toBe(true);
  expect(a.act(0, { type: "pass" })).toBe(true);
  expect(v.lots[2].owner).toBe(1);
  expect(v.players[1].cash).toBe(1400);
  expect(v.actor).toBe(0);
  expect(a.act(0, { type: "pass" })).toBe(false);
});
test("public multi-asset offer validates ownership, amounts, duplicate lots and recipient", () => {
  const a = setup(3),
    v = a.v;
  v.phase = "manage";
  v.lots[2].owner = v.lots[5].owner = 0;
  v.lots[9].owner = 1;
  const deal = { to: 1, pay: 50, ask: 0, take: [9], give: [2, 5] };
  for (const patch of [
    { take: [1] },
    { give: [2, 2] },
    { pay: 2000 },
    { ask: -1 },
    { to: 4 },
    { give: [32] },
  ])
    expect(a.act(0, { type: "offer", deal: { ...deal, ...patch } })).toBe(
      false,
    );
  expect(a.act(0, { type: "offer", deal })).toBe(true);
  expect(a.view(2).trades[0].deal).toEqual(deal);
  expect(a.view(1).trades[0].deal).toEqual(deal);
  expect(a.act(2, { type: "accept", id: 1 })).toBe(false);
  expect(a.act(1, { type: "accept", id: 1 })).toBe(true);
  expect(v.players.map((p) => p.cash)).toEqual([1450, 1550, 1500]);
  expect([2, 5, 9].map((k) => v.lots[k].owner)).toEqual([1, 1, 0]);
});
test("region builds evenly up to hotels and only bare lots can be mortgaged", () => {
  const a = setup(),
    v = a.v,
    ks = [1, 2, 3];
  ks.forEach((k) => (v.lots[k].owner = 0));
  for (let n = 0; n < 5; n++) {
    for (const k of ks) {
      const before = a.view(0);
      expect(a.act(0, { type: "build", k })).toBe(true);
      expect(atlasCues(before, a.view(0), 0)).toEqual(["atlas-cash"]);
      if (k === 1) expect(a.act(0, { type: "build", k })).toBe(false);
    }
  }
  expect(v.lots[1].level).toBe(5);
  expect(a.act(0, { type: "build", k: 1 })).toBe(false);
  expect(Number.isFinite(rent(v, 1))).toBe(true);
  expect(a.act(0, { type: "mortgage", k: 2 })).toBe(false);
  for (let n = 0; n < 5; n++)
    for (const k of ks) expect(a.act(0, { type: "sell", k })).toBe(true);
  const cash = v.players[0].cash;
  expect(a.act(0, { type: "mortgage", k: 2 })).toBe(true);
  expect(rent(v, 2)).toBe(0);
  expect(a.act(0, { type: "redeem", k: 2 })).toBe(true);
  expect(v.players[0].cash).toBe(cash + loan(v, 2) - release(v, 2));
});
test("debt transfers once and bankruptcy pays only available cash", () => {
  for (const solvent of [true, false]) {
    const a = setup(),
      v = a.v;
    v.players[0].cash = 1;
    v.lots[2].owner = 1;
    if (solvent) v.lots[5].owner = 0;
    a.act(0, { type: "roll" });
    expect(v.phase).toBe("debt");
    expect(v.players[1].cash).toBe(1500);
    expect(a.act(0, a.bot())).toBe(true);
    expect(v.players[1].cash).toBe(1500 + (solvent ? rent(v, 2) : 1));
    expect(v.phase).toBe(solvent ? "manage" : "end");
    if (!solvent) expect(a.winners).toEqual([1]);
  }
});
test("passport bonus, airport rent, flights, energy and customs", () => {
  const a = setup(),
    v = a.v,
    p = v.players[0];
  p.stamps = Array.from({ length: 11 }, (_, j) => j + 1);
  a.act(0, { type: "roll" });
  expect(p.cash).toBe(1860);
  expect(p.stamps).toEqual([]);
  v.phase = "manage";
  p.at = 7;
  v.lots[7].owner = v.lots[21].owner = 0;
  expect(rent(v, 7)).toBe(50);
  expect(flights(v)).toEqual([21]);
  expect(a.act(0, { type: "fly", k: 21 })).toBe(true);
  expect(flights(v)).toEqual([]);
  v.lots[20].owner = v.lots[34].owner = 1;
  expect(rent(v, 20)).toBe(20);
  v.phase = "roll";
  v.doubles = 2;
  a.act(0, { type: "roll" });
  expect(p.held).toBe(2);
  expect(p.at).toBe(14);
});
test("bot replies do not take control of the board", () => {
  const a = setup(),
    v = a.v;
  v.round = 3;
  v.phase = "manage";
  v.lots[1].owner = v.lots[2].owner = 0;
  v.lots[3].owner = 1;
  expect(a.act(0, a.bot())).toBe(true);
  expect(v.trades[0].deal.take).toEqual([3]);
  expect(a.botReply(v.trades[0])).toEqual({ type: "accept", id: 1 });
  a.act(1, { type: "reject", id: 1 });
  expect(v.lots[3].owner).toBe(1);
  expect(v.actor).toBe(0);
  expect(v.offeredBy).toContain(0);
});
test("games end only with one solvent player", () => {
  for (let count = 2; count <= 8; count++) {
    let seed = count;
    const a = new Atlas(
      { ...defaults(4), count, shuffle: true },
      (n) => (seed = (seed * 16807) % 2147483647) % n,
    );
    for (let step = 0; step < 5000 && a.v.phase !== "end"; step++)
      expect(a.act(a.v.actor, a.bot())).toBe(true);
    expect(a.v.phase).toBe("end");
    expect(a.v.players.filter((p) => !p.out)).toHaveLength(1);
    expect(worth(a.v, a.winners[0])).toBe(
      Math.max(...a.v.players.map((_, j) => worth(a.v, j))),
    );
  }
});
test("only supported board settings and $500 increments pass", () => {
  for (const capital of [500, 1000, 1500, 2000, 2500, 3000])
    expect(configFor(4, { ...defaults(4), capital, count: 8 })?.capital).toBe(
      capital,
    );
  for (const bad of [
    { count: 9 },
    { capital: 1800 },
    { board: "bad" },
    { allowBots: "yes" },
    { linkOnly: 0 },
    { mortgage: 1 },
  ])
    expect(configFor(4, { ...defaults(4), ...bad })).toBeUndefined();
});
test("mortgage, even building, prison and set rent flags are authoritative", () => {
  const a = new Atlas(
      { ...defaults(4), mortgage: false, evenBuild: false },
      () => 0,
    ),
    v = a.v;
  v.lots[1].owner = 0;
  const base = rent(v, 1);
  expect(a.act(0, { type: "mortgage", k: 1 })).toBe(false);
  v.lots[3].owner = 0;
  expect(rent(v, 1)).toBe(2 * base);
  v.rules.doubleRent = false;
  expect(rent(v, 1)).toBe(base);
  v.players[0].held = 2;
  expect(rent(v, 1)).toBe(0);
  v.rules.prisonRent = true;
  expect(rent(v, 1)).toBe(base);
  for (let level = 1; level <= 4; level++)
    expect(a.act(0, { type: "build", k: 1 })).toBe(true);
});
test("vacation excludes purchases and pays surprise fines exactly once", () => {
  for (const vacation of [true, false]) {
    const numbers = [0, 0, 0, 0, 4, 0, 0];
    const a = new Atlas({ ...defaults(4), vacation }, () => numbers.shift()!),
      v = a.v;
    v.players[0].at = 1;
    a.act(0, { type: "roll" });
    a.act(0, { type: "buy" });
    expect(v.pot).toBe(0);
    a.act(0, { type: "end" });
    v.players[0].at = 6;
    a.act(0, { type: "roll" });
    expect(v.log[0].text).toContain("cezası");
    expect(v.pot).toBe(vacation ? 85 : 0);
    a.act(0, { type: "end" });
    v.players[0].at = 18;
    v.doubles = 0;
    a.act(0, { type: "roll" });
    expect(v.players[0].cash).toBe(vacation ? 1440 : 1355);
    expect(v.pot).toBe(0);
  }
});
test("shuffled seats survive elimination, no turn cap", () => {
  const a = new Atlas({ ...defaults(4), count: 3, shuffle: true }, () => 0),
    v = a.v;
  expect(v.order).toEqual([1, 2, 0]);
  v.round = 180;
  expect(a.act(1, { type: "bankrupt" })).toBe(true);
  expect(v.actor).toBe(2);
  v.phase = "manage";
  a.act(2, { type: "end" });
  expect(v.actor).toBe(0);
  a.act(0, { type: "bankrupt" });
  expect(a.winners).toEqual([2]);
});
test("offers are visible before acceptance, then logged with the final terms", () => {
  const a = setup(3),
    v = a.v;
  v.lots[2].owner = 0;
  v.phase = "manage";
  const deal = { to: 1, pay: 0, ask: 50, give: [2], take: [] };
  a.act(0, { type: "offer", deal });
  expect(a.view(2).log).toEqual([]);
  a.act(1, { type: "accept", id: 1 });
  expect(a.view(2).log[0]).toMatchObject({ from: 0, seat: 1, deal });
});

test("classic and coast have four centered airports and distinct cities", async () => {
  const { route, coastal } = await import("../src/atlas/map");
  for (const map of [route, coastal]) {
    expect(map.flatMap((s, i) => (s.kind === "airport" ? [i] : []))).toEqual(
      map === route ? [5, 15, 25, 35] : [7, 21, 35, 49],
    );
    expect(map.filter((s) => s.kind === "energy")).toHaveLength(2);
    expect(map.filter((s) => s.kind === "land")).toHaveLength(
      map === route ? 22 : 40,
    );
  }
  expect(coastal[1].name).not.toBe(route[1].name);
  const a = setup(),
    v = a.v;
  v.lots[1].owner = 1;
  const initial = rent(v, 1);
  v.rules.risingRent = true;
  v.round = 30;
  expect(rent(v, 1)).toBeGreaterThan(initial);
  v.rules.risingRent = false;
  expect(rent(v, 1)).toBe(initial);
});
test("classic cities and special stops follow the clockwise route", async () => {
  const { route } = await import("../src/atlas/map");
  expect(route.map((s) => (s.kind === "land" ? s.name : s.kind))).toEqual([
    "start",
    "Salvador",
    "treasure",
    "Rio",
    "tax",
    "airport",
    "Bursa",
    "Ankara",
    "post",
    "İstanbul",
    "customs",
    "Venedik",
    "energy",
    "Milano",
    "Roma",
    "airport",
    "Frankfurt",
    "treasure",
    "Münih",
    "Berlin",
    "rest",
    "Shenzhen",
    "post",
    "Pekin",
    "Şanghay",
    "airport",
    "Lyon",
    "energy",
    "Toulouse",
    "Paris",
    "inspection",
    "Liverpool",
    "Manchester",
    "treasure",
    "Londra",
    "airport",
    "post",
    "San Francisco",
    "tax",
    "New York",
  ]);
});
test("surprise resolves the destination and its normal landing rules", () => {
  for (const [card, at, phase] of [
    [2, 10, "manage"],
    [6, 34, "buy"],
    [7, 20, "manage"],
    [8, 1, "buy"],
  ] as const) {
    const rolls = [2, 4, card, 0];
    const a = new Atlas(defaults(4), () => rolls.shift()!);
    a.v.pot = 90;
    a.act(0, { type: "roll" });
    expect(a.v.players[0].at).toBe(at);
    expect(a.v.phase).toBe(phase);
    if (card === 2) expect(a.v.players[0].held).toBe(2);
    if (card === 7) expect(a.v.pot).toBe(0);
    if (card === 8) expect(a.v.players[0].cash).toBe(1700);
  }
});
test("Atlas audio follows accepted events, including two-city sets and incoming offers", async () => {
  const a = new Atlas(defaults(4), () => 0);
  a.v.lots[1].owner = 0;
  a.v.players[0].at = 1;
  let before = a.view(0);
  a.act(0, { type: "roll" });
  expect(atlasCues(before, a.view(0), 0)).toEqual(["atlas-roll"]);
  before = a.view(0);
  a.act(0, { type: "buy" });
  expect(atlasCues(before, a.view(0), 0)).toEqual(["atlas-cash"]);
  before = a.view(0);
  a.act(0, { type: "mortgage", k: 3 });
  expect(atlasCues(before, a.view(0), 0)).toEqual(["atlas-cash"]);
  before = a.view(0);
  a.act(0, {
    type: "offer",
    deal: { to: 1, give: [1], take: [], pay: 0, ask: 100 },
  });
  expect(atlasCues(before, a.view(1), 1)).toEqual(["atlas-offer"]);
  expect(atlasCues(before, a.view(0), 0)).toEqual([]);
  expect(atlasCues(a.view(1), a.view(1), 1)).toEqual([]);
});
test("taxes, treasure, travel and jail use the classic positions", async () => {
  for (const [from, cash, cue] of [
    [0, 1550, "gift"],
    [2, 1350, "fine"],
    [36, 1425, "fine"],
    [28, 1500, "jail"],
    [18, 1500, "vacation"],
    [38, 1800, "lap"],
  ] as const) {
    const a = new Atlas(defaults(4), () => 0);
    a.v.players[0].at = from;
    const before = a.view(0);
    a.act(0, { type: "roll" });
    expect(a.v.players[0].cash).toBe(cash);
    expect(atlasCues(before, a.view(0), 0)).toContain(cash === 1500 ? "atlas-" + cue : "atlas-cash");
  }
});
test("off-turn offers are public and leave purchase active", () => {
  const a = setup(3),
    v = a.v;
  a.act(0, { type: "roll" });
  expect(v.phase).toBe("buy");
  v.lots[55].owner = 1;
  const deal = { to: 2, give: [55], take: [], pay: 0, ask: 120 };
  expect(a.act(1, { type: "buy" })).toBe(false);
  expect(a.act(1, { type: "offer", deal })).toBe(true);
  expect(a.view(0).trades[0].deal).toEqual(deal);
  expect(a.view(1).trades[0].deal).toEqual(deal);
  expect(a.act(2, { type: "accept", id: 1 })).toBe(true);
  expect(v.log[0].from).toBe(1);
  expect(v.players.map((p) => p.cash)).toEqual([1500, 1620, 1380]);
  expect(v.lots[55].owner).toBe(2);
  expect(v).toMatchObject({ phase: "buy", actor: 0, turn: 0 });
  expect(a.act(0, { type: "buy" })).toBe(true);
});
test("rent is debited and credited once even with a simultaneous lap bonus", () => {
  const a = setup(),
    v = a.v;
  v.players[0].at = 55;
  v.lots[1].owner = 1;
  a.act(0, { type: "roll" });
  const due = rent(v, 1);
  expect(v.players.map((p) => p.cash)).toEqual([1700 - due, 1500 + due]);
  expect(v.changes).toEqual([
    { seat: 0, amount: 200 },
    { seat: 0, amount: -due },
    { seat: 1, amount: due },
  ]);
});
test("pending offers preserve the active seat and deadline across actions", () => {
  const m = new Match(4, { ...defaults(4), count: 3 }, () => 0);
  m.atlas!.v.lots[1].owner = 2;
  m.clock(10000);
  const deadline = m.b.deadline;
  expect(
    m.act(2, {
      kind: "atlas",
      revision: m.b.revision,
      step: m.b.step,
      atlas: {
        type: "offer",
        deal: { to: 1, take: [], give: [1], pay: 0, ask: 50 },
      },
    }),
  ).toBe(true);
  expect(m.b.turn).toBe(0);
  expect(m.b.deadline).toBe(deadline);
  m.advance();
  expect(m.atlas!.v.trades).toHaveLength(1);
  expect(m.atlas!.v.rollId).toBe(1);
  expect(m.atlas!.v.lots[1].owner).toBe(2);
});
test("large map has three separate countries on each edge and four-city sets", async () => {
  const { coastal, members, canBuild } = await import("../src/atlas/map");
  const v = setup().v;
  expect(coastal).toHaveLength(56);
  for (let edge = 0; edge < 4; edge++) {
    const cities = coastal
      .slice(edge * 14, edge * 14 + 14)
      .filter((s) => s.kind === "land");
    expect([...new Set(cities.map((s) => s.group))]).toEqual([
      edge * 3,
      edge * 3 + 1,
      edge * 3 + 2,
    ]);
    expect(cities).toHaveLength(10);
  }
  const group = members(v, 4);
  expect(group).toEqual([4, 5, 8, 9]);
  for (const k of group.slice(0, 3)) v.lots[k].owner = 0;
  expect(canBuild(v, 4)).toBe(false);
  const rentBefore = rent(v, 4);
  v.lots[9].owner = 0;
  expect(canBuild(v, 4)).toBe(true);
  expect(rent(v, 4)).toBe(2 * rentBefore);
});
test("doubles allow a direct roll after buying and do not carry over to a normal roll", () => {
  const numbers = [0, 0, 0, 1];
  const a = new Atlas({ ...defaults(4), board: "coast" }, () =>
    numbers.shift()!,
  );
  expect(a.act(0, { type: "roll" })).toBe(true);
  expect(a.act(0, { type: "roll" })).toBe(false);
  expect(a.act(0, { type: "buy" })).toBe(true);
  expect(a.act(0, { type: "roll" })).toBe(true);
  expect(a.v.rollId).toBe(2);
  expect(a.v.bonus).toBe(false);
  expect(a.v.players[0].at).toBe(5);
});
test("declined trades keep their offer-time balances and lots for history", () => {
  const a = setup(3);
  a.v.lots[1].owner = 1;
  const deal = { to: 1, give: [], take: [1], pay: 126, ask: 0 };
  a.act(2, { type: "offer", deal });
  expect(a.view(0).log).toHaveLength(0);
  a.act(1, { type: "reject", id: 1 });
  a.v.players[2].cash = 1200;
  expect(a.view(0).log[0]).toMatchObject({
    cue: "reject",
    deal,
    from: 2,
    balances: [1500, 1500],
  });
  expect(a.v.lots[1].owner).toBe(1);
});
test("cash cue plays for surprise gifts, charges and rent, but not duplicate snapshots", async () => {
  for (const card of [3, 4]) {
    const rolls = [2, 4, card];
    const a = new Atlas(defaults(4), () => rolls.shift()!);
    const before = a.view(0);
    a.act(0, { type: "roll" });
    expect(atlasCues(before, a.view(0), 0)).toEqual([
      "atlas-roll",
      "atlas-cash",
    ]);
    expect(atlasCues(a.view(0), a.view(0), 0)).toEqual([]);
  }
  const a = setup();
  a.v.lots[2].owner = 1;
  const before = a.view(0);
  a.act(0, { type: "roll" });
  for (const seat of [0, 1])
    expect(atlasCues(before, a.view(seat), seat)).toEqual(["atlas-roll", "atlas-cash"]);
});
test("three direct doubles send the player to jail and clear bonus", () => {
  const a = setup();
  for (let n = 0; n < 3; n++) {
    expect(a.act(0, { type: "roll" })).toBe(true);
    if (a.v.phase === "buy") expect(a.act(0, { type: "buy" })).toBe(true);
  }
  expect(a.v.players[0].held).toBe(2);
  expect(a.v.bonus).toBe(false);
  expect(a.act(0, { type: "roll" })).toBe(false);
});
test("a surprise shows the rolled stop before following every edge to London", async () => {
  const { journey, castMs } = await import("../src/atlas/journey");
  const values = [2, 4, 6];
  const a = new Atlas(defaults(4), () => values.shift()!);
  a.act(0, { type: "roll" });
  expect(a.v.path).toEqual([0, 8, 34]);
  const { steps } = journey(a.v);
  expect(steps.map((s) => s.at)).toEqual(
    Array.from({ length: 34 }, (_, i) => i + 1),
  );
  expect(steps[0].ms).toBeGreaterThan(castMs);
  expect(steps[7].stop).toBe(true);
  expect(steps[8].ms - steps[7].ms).toBeGreaterThan(600);
});
test("statistics reflect real rolls, trades, visits and the final wealth", () => {
  const a = setup();
  a.message();
  a.act(0, { type: "roll" });
  a.act(0, { type: "buy" });
  expect(
    a.act(1, {
      type: "offer",
      deal: { to: 0, give: [], take: [2], pay: 55, ask: 0 },
    }),
  ).toBe(true);
  a.act(0, { type: "accept", id: 1 });
  expect(a.view(0).results).toBeUndefined();
  a.act(0, { type: "bankrupt" });
  const { results } = a.view(1);
  expect(results).toMatchObject({ trades: 1, doubles: 1, messages: 1 });
  expect(results!.visits[2]).toBe(1);
  expect(results!.history.at(-1)?.values).toEqual([0, worth(a.v, 1)]);
  expect(results!.history[0].values).toEqual([1500, 1500]);
});
for (const board of ["classic", "coast"] as const) {
  test(
    board +
      " pays $300 only on an exact dice landing, $200 for passing or a card",
    async () => {
      const { boardFor } = await import("../src/atlas/map");
      for (const [distance, reward] of [
        [2, 300],
        [1, 200],
        [0, 200],
      ]) {
        const a = new Atlas({ ...defaults(4), board }, () => 0);
        const route = boardFor(a.v);
        a.v.players[0].at = distance
          ? route.length - distance
          : route.findIndex((s) => s.kind === "post") - 2;
        a.act(0, { type: "roll" });
        expect(a.v.players[0].cash).toBe(1500 + reward);
        expect(a.v.changes).toEqual([{ seat: 0, amount: reward }]);
      }
    },
  );
  test(
    board + " shows the amount the owner receives for every property level",
    async () => {
      const { boardFor, rentTable } = await import("../src/atlas/map");
      const a = new Atlas({ ...defaults(4), board }, () => 0),
        v = a.v,
        route = boardFor(v);
      expect(
        route.filter((s) => s.image === "tr.png").map((s) => s.name),
      ).toEqual(["Bursa", "Ankara", "İstanbul"]);
      for (const [k, s] of route.entries()) {
        if (!s.price) continue;
        v.lots[k].owner = 1;
        const table = rentTable(v, k);
        expect(table.amounts.length).toBe(
          s.kind === "land" ? 6 : s.kind === "airport" ? 4 : 2,
        );
        if (s.kind === "land")
          for (const [level, amount] of table.amounts.entries()) {
            v.lots[k].level = level;
            expect(amount).toBeGreaterThan(0);
            expect(rent(v, k)).toBe(amount);
          }
        v.lots[k].owner = -1;
      }
    },
  );
  test(
    board + " slows at arrival and triples both routes to prison",
    async () => {
      const { journey, pauseMs, moveAt } = await import("../src/atlas/journey");
      const { boardFor } = await import("../src/atlas/map");
      const v = new Atlas({ ...defaults(4), board }, () => 0).v;
      v.roller = 0;
      v.players[0].held = 2;
      const jail = boardFor(v).findIndex((s) => s.kind === "customs");
      for (const kind of ["post", "inspection"]) {
        const from = boardFor(v).findIndex((s) => s.kind === kind);
        v.path = [from - 2, from, jail];
        const { steps } = journey(v);
        expect(steps[1].ms - moveAt).toBeCloseTo(208 / 1.5 / 1.5);
        expect(steps[1].ms - steps[0].ms).toBeGreaterThan(steps[0].ms - moveAt);
        const distance = (jail - from + v.lots.length) % v.lots.length;
        expect(steps.at(-1)!.ms - steps[1].ms - pauseMs).toBeCloseTo(
          Math.min(distance * 74, 1500) /
            (kind === "post" ? 2.5 * 2.25 : 1) /
            3,
        );
      }
      v.path = [jail - 3, jail];
      expect(journey(v).steps.at(-1)!.ms - moveAt).toBeCloseTo(312 / 1.5 / 3);
      v.players[0].held = 0;
      expect(journey(v).steps.at(-1)!.ms - moveAt).toBeCloseTo(312 / 1.5 / 1.5);
    },
  );
}
test("classic sample rents, actual hotel transfer and building cost", async () => {
  const { rentTable, buildPrice } = await import("../src/atlas/map");
  const a = new Atlas(defaults(4), () => 0),
    v = a.v;
  expect(rentTable(v, 1).amounts).toEqual([2, 10, 30, 90, 150, 240]);
  expect(rentTable(v, 3).amounts).toEqual([4, 20, 60, 190, 330, 460]);
  expect(rentTable(v, 24).amounts).toEqual([20, 100, 290, 740, 920, 1100]);
  expect(buildPrice(v, 24)).toBe(150);
  v.lots[24].owner = 1;
  v.lots[24].level = 5;
  v.players[0].at = 22;
  a.act(0, { type: "roll" });
  expect(v.players.map((p) => p.cash)).toEqual([400, 2600]);
});
test("negotiation replaces the original offer and only the new recipient can confirm once", () => {
  const a = setup(3),
    v = a.v;
  v.lots[3].owner = 2;
  const first = { to: 2, give: [], take: [3], pay: 80, ask: 0 };
  expect(a.act(1, { type: "offer", deal: first })).toBe(true);
  expect(a.act(0, { type: "reject", id: 1 })).toBe(false);
  const counter = {
    type: "offer",
    counter: 1,
    deal: { to: 1, give: [3], take: [], pay: 0, ask: 100 },
  };
  expect(a.act(0, counter)).toBe(false);
  expect(a.act(2, counter)).toBe(true);
  expect(a.view(0).trades[0]).toMatchObject({
    id: 2,
    from: 2,
    deal: counter.deal,
  });
  expect(a.act(2, { type: "accept", id: 1 })).toBe(false);
  expect(a.act(1, { type: "accept", id: 2 })).toBe(true);
  expect(a.act(1, { type: "accept", id: 2 })).toBe(false);
  expect(v.players.map((p) => p.cash)).toEqual([1500, 1400, 1600]);
  expect(v.lots[3].owner).toBe(1);
  expect(v.actor).toBe(0);
});
test("pending offers do not waive rent and stale property offers are removed", () => {
  const a = setup(3),
    v = a.v;
  v.lots[2].owner = 1;
  for (const i of [0, 2])
    expect(
      a.act(i, {
        type: "offer",
        deal: { to: 1, give: [], take: [2], pay: 100, ask: 0 },
      }),
    ).toBe(true);
  expect(v.trades).toHaveLength(2);
  a.act(0, { type: "roll" });
  expect(v.players[0].cash).toBe(1500 - rent(v, 2));
  expect(a.act(1, { type: "accept", id: 2 })).toBe(true);
  expect(v.trades).toHaveLength(0);
});
test("only card payments and prizes enter vacation fund", () => {
  for (const [at, amount] of [
    [0, 50],
    [2, 0],
    [6, 140],
    [36, 0],
  ]) {
    const rolls = [0, 0, at === 6 ? 3 : 0];
    const a = new Atlas({ ...defaults(4), vacation: true }, () =>
      rolls.shift()!,
    );
    a.v.players[0].at = at;
    a.act(0, { type: "roll" });
    expect(a.v.pot).toBe(amount);
    if (amount) expect(a.v.players[0].cash).toBe(1500);
  }
});
test("large map has ascending prices, grouped lists and capped long games", async () => {
  const { boardFor, grouped, rentTable } = await import("../src/atlas/map");
  const v = setup().v,
    route = boardFor(v);
  const cities = route.flatMap((s, k) => (s.kind === "land" ? [k] : []));
  const hotels = cities.map((k) => rentTable(v, k).amounts[5]);
  expect(hotels).toEqual([...hotels].sort((a, b) => a - b));
  expect(hotels.at(-1)).toBe(2000);
  expect(grouped(v, [7, 8, 21, 4, 1])).toEqual([1, 4, 8, 7, 21]);
  v.round = 150;
  v.rules.risingRent = true;
  for (const k of cities)
    expect(Math.max(...rentTable(v, k).amounts)).toBeLessThanOrEqual(2000);
});

test("mortgages travel with trades and changes invalidate open terms", () => {
  for (const redeem of [false, true]) {
    const a = setup(),
      v = a.v;
    v.lots[1].owner = 0;
    expect(a.act(0, { type: "mortgage", k: 1 })).toBe(true);
    expect(a.act(0, { type: "mortgage", k: 1 })).toBe(false);
    const deal = { to: 0, pay: 15, ask: 0, give: [], take: [1] };
    expect(a.act(1, { type: "offer", deal })).toBe(true);
    expect(v.trades[0].mortgages).toEqual([1]);
    if (redeem) expect(a.act(0, { type: "redeem", k: 1 })).toBe(true);
    expect(a.act(0, { type: "accept", id: 1 })).toBe(!redeem);
    expect(v.trades).toHaveLength(0);
    if (!redeem) {
      expect(v.lots[1]).toMatchObject({ owner: 1, pledged: true });
      expect(rent(v, 1)).toBe(0);
      expect(v.log[0].mortgages).toEqual([1]);
    }
  }
});

test("vacation cancels a double and skips exactly the next turn", () => {
  const game = new Atlas({...defaults(4), count:2}, () => 0), v = game.v;
  v.players[0].at = 18;
  game.act(0, { type: "roll" });
  expect(v.players[0].sleeping).toBe(true);
  expect(v.bonus).toBe(false);
  for (const [actor, next] of [[0,1],[1,1],[1,0]]) {
    v.phase = "manage";
    expect(game.act(actor, {type:"end"})).toBe(true);
    expect(v.turn).toBe(next);
  }
  expect(v.players[0].sleeping).toBe(false);
});

test("failed jail rolls never release, payment ends turn and doubles move", () => {
  let die = 0;
  const game = new Atlas({...defaults(4), count:2}, () => die++ % 2);
  const v = game.v, p = v.players[0];
  p.held = 2;
  for (let attempt = 0; attempt < 3; attempt++) {
    v.phase = "roll";
    game.act(0,{type:"roll"});
    expect(p.held).toBeTruthy();
  }
  v.phase = "roll";
  const cash = p.cash;
  expect(game.act(0,{type:"release"})).toBe(true);
  expect(p.cash).toBe(cash-60);
  expect(v.turn).toBe(1);
  expect(game.act(0,{type:"roll"})).toBe(false);
  const doubles = setup();
  doubles.v.players[0].held = 2;
  doubles.act(0,{type:"roll"});
  expect(doubles.v.players[0].held).toBe(0);
  expect(doubles.v.players[0].at).toBe(2);
});

test("vacation uses the coin sample only for a paid pot", () => {
  for (const pot of [0, 120]) {
    const a = new Atlas({ ...defaults(4), vacation: true }, () => 0);
    a.v.players[0].at = 18;
    a.v.pot = pot;
    const before = a.view(0);
    expect(a.act(0, { type: "roll" })).toBe(true);
    expect(atlasCues(before, a.view(0), 0)).toEqual([
      "atlas-roll", pot ? "atlas-cash" : "atlas-vacation",
    ]);
  }
});
