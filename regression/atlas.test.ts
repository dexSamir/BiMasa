import { test, expect } from "vitest";
import { Match } from "../engine";
import { Atlas } from "../src/atlas/game";
import { rent, flights, loan, release, worth } from "../src/atlas/map";
import { configFor, defaults } from "../src/modes";
const setup = (count = 2) => new Atlas({ ...defaults(4), count }, () => 0);
test("config, actor, revision and timeout are checked on the server", () => {
  const c = defaults(4);
  expect(configFor(4, { ...c, capital: -1 })).toBeUndefined();
  expect(configFor(4, { ...c, auctions: 1 })).toBeUndefined();
  const m = new Match(
    4,
    { ...c, pace: "quick", bonusRolls: false, auctions: false },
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
test("private multi-asset offer validates ownership, amounts, duplicate lots and recipient", () => {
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
  expect(a.view(2).offer).toBeUndefined();
  expect(a.view(1).offer).toEqual(deal);
  expect(a.act(2, { type: "accept" })).toBe(false);
  expect(a.act(1, { type: "accept" })).toBe(true);
  expect(v.players.map((p) => p.cash)).toEqual([1450, 1550, 1500]);
  expect([2, 5, 9].map((k) => v.lots[k].owner)).toEqual([1, 1, 0]);
});
test("region builds evenly up to hotels and only bare lots can be mortgaged", () => {
  const a = setup(),
    v = a.v,
    ks = [1, 2, 3];
  ks.forEach((k) => (v.lots[k].owner = 0));
  for (let n = 0; n < 4; n++) {
    for (const k of ks) {
      expect(a.act(0, { type: "build", k })).toBe(true);
      if (k === 1) expect(a.act(0, { type: "build", k })).toBe(false);
    }
  }
  expect(v.lots[1].level).toBe(4);
  expect(a.act(0, { type: "mortgage", k: 2 })).toBe(false);
  for (let n = 0; n < 4; n++)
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
    v.players[0].cash = 5;
    v.lots[2].owner = 1;
    if (solvent) v.lots[5].owner = 0;
    a.act(0, { type: "roll" });
    expect(v.phase).toBe("debt");
    expect(v.players[1].cash).toBe(1500);
    expect(a.act(0, a.bot())).toBe(true);
    expect(v.players[1].cash).toBe(1500 + (solvent ? rent(v, 2) : 5));
    expect(v.phase).toBe(solvent ? "manage" : "end");
    if (!solvent) expect(a.winners).toEqual([1]);
  }
});
test("passport bonus, airport rent, flights, energy and customs", () => {
  const a = setup(),
    v = a.v,
    p = v.players[0];
  p.stamps = [1, 2, 3, 4, 5];
  a.act(0, { type: "roll" });
  expect(p.cash).toBe(1860);
  expect(p.stamps).toEqual([]);
  v.phase = "manage";
  p.at = 4;
  v.lots[4].owner = v.lots[12].owner = 0;
  expect(rent(v, 4)).toBe(98);
  expect(flights(v)).toEqual([12]);
  expect(a.act(0, { type: "fly", k: 12 })).toBe(true);
  expect(flights(v)).toEqual([]);
  v.lots[10].owner = v.lots[30].owner = 1;
  expect(rent(v, 10)).toBe(24);
  v.phase = "roll";
  v.doubles = 2;
  a.act(0, { type: "roll" });
  expect(p.held).toBe(2);
  expect(p.at).toBe(8);
});
test("bots propose region purchases and respect decision timeout", () => {
  const a = setup(),
    v = a.v;
  v.round = 3;
  v.phase = "manage";
  v.lots[1].owner = v.lots[2].owner = 0;
  v.lots[3].owner = 1;
  expect(a.act(0, a.bot())).toBe(true);
  expect(v.offer?.take).toEqual([3]);
  expect(a.bot()).toEqual({ type: "accept" });
  a.act(1, a.bot(true));
  expect(v.lots[3].owner).toBe(1);
  expect(v.actor).toBe(0);
  expect(v.traded).toBe(true);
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
  v.lots[2].owner = v.lots[3].owner = 0;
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
test("vacation pays accumulated purchases and surprise fines exactly once", () => {
  for (const vacation of [true, false]) {
    const numbers = [0, 0, 0, 0, 4, 0, 0];
    const a = new Atlas({ ...defaults(4), vacation }, () => numbers.shift()!),
      v = a.v;
    a.act(0, { type: "roll" });
    a.act(0, { type: "buy" });
    expect(v.pot).toBe(vacation ? 70 : 0);
    a.act(0, { type: "end" });
    v.players[0].at = 11;
    a.act(0, { type: "roll" });
    expect(v.log[0].text).toContain("cezası");
    expect(v.pot).toBe(vacation ? 155 : 0);
    a.act(0, { type: "end" });
    v.players[0].at = 14;
    v.doubles = 0;
    a.act(0, { type: "roll" });
    expect(v.players[0].cash).toBe(vacation ? 1500 : 1345);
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
test("offers are private until acceptance, then logged with the final terms", () => {
  const a = setup(3),
    v = a.v;
  v.lots[2].owner = 0;
  v.phase = "manage";
  const deal = { to: 1, pay: 0, ask: 50, give: [2], take: [] };
  a.act(0, { type: "offer", deal });
  expect(a.view(2).log).toEqual([]);
  a.act(1, { type: "accept" });
  expect(a.view(2).log[0]).toMatchObject({ from: 0, seat: 1, deal });
});

test("classic and coast have four centered airports and distinct cities", async () => {
  const { route, coastal } = await import("../src/atlas/map");
  for (const map of [route, coastal]) {
    expect(map.flatMap((s, i) => (s.kind === "airport" ? [i] : []))).toEqual([
      4, 12, 20, 28,
    ]);
    expect(map.filter((s) => s.kind === "energy")).toHaveLength(2);
    expect(map.filter((s) => s.kind === "land")).toHaveLength(18);
  }
  expect(coastal[1].name).not.toBe(route[1].name);
  const a = setup(),
    v = a.v;
  v.lots[1].owner = 1;
  const initial = rent(v, 1);
  v.round = 30;
  expect(rent(v, 1)).toBeGreaterThan(initial);
  v.rules.risingRent = false;
  expect(rent(v, 1)).toBe(initial);
});
