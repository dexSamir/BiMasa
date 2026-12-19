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
  expect(v.players[1].cash).toBe(1700);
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
  expect(v.players.map((p) => p.cash)).toEqual([1750, 1850, 1800]);
  expect([2, 5, 9].map((k) => v.lots[k].owner)).toEqual([1, 1, 0]);
});
test("region builds evenly up to hotels and only bare lots can be mortgaged", () => {
  const a = setup(),
    v = a.v,
    ks = [1, 2, 4];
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
  expect(v.players[0].cash).toBe(cash + loan(2) - release(2));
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
    expect(v.players[1].cash).toBe(1800);
    expect(a.act(0, a.bot())).toBe(true);
    expect(v.players[1].cash).toBe(1800 + (solvent ? rent(v, 2) : 5));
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
  expect(p.cash).toBe(2160);
  expect(p.stamps).toEqual([]);
  v.phase = "manage";
  p.at = 5;
  v.lots[5].owner = v.lots[15].owner = 0;
  expect(rent(v, 5)).toBe(98);
  expect(flights(v)).toEqual([15]);
  expect(a.act(0, { type: "fly", k: 15 })).toBe(true);
  expect(flights(v)).toEqual([]);
  v.lots[10].owner = v.lots[22].owner = 1;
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
  v.lots[4].owner = 1;
  expect(a.act(0, a.bot())).toBe(true);
  expect(v.offer?.take).toEqual([4]);
  expect(a.bot()).toEqual({ type: "accept" });
  a.act(1, a.bot(true));
  expect(v.lots[4].owner).toBe(1);
  expect(v.actor).toBe(0);
  expect(v.traded).toBe(true);
});
test("extended games always resolve and highest net worth wins", () => {
  for (let count = 2; count <= 6; count++) {
    let seed = count;
    const a = new Atlas(
      { ...defaults(4), length: "extended", count },
      (n) => (seed = (seed * 16807) % 2147483647) % n,
    );
    for (let step = 0; step < 5000 && a.v.phase !== "end"; step++)
      expect(a.act(a.v.actor, a.bot())).toBe(true);
    expect(a.v.phase).toBe("end");
    expect(worth(a.v, a.winners[0])).toBe(
      Math.max(...a.v.players.map((_, j) => worth(a.v, j))),
    );
  }
});
