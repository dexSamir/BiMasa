import { it, expect, vi } from "vitest";
import { okey as rootTiles } from "../../packages/game-okey/src/index";
import { okey } from "../src/original/okey";
import { renk as rootCards } from "../../packages/game-renk/src/index";
import { renk } from "../src/original/renk";
import {
  cizgi as rootChain,
  advanceCizgi as rootAdvance,
} from "../../packages/game-cizgi/src/index";
import { cizgi, advanceCizgi } from "../src/original/drawing";
import {
  goygoy as rootParty,
  goygoyBot as rootBot,
} from "../../packages/game-goygoy/src/index";
import { goygoy, goygoyBot } from "../src/original/goygoy";
vi.mock(
  "../../packages/game-goygoy/src/content",
  () => import("../src/original/content"),
);
const config = {
  players: ["a", "b", "c", "d"],
  teams: false,
  length: "quick" as const,
};
function seed() {
  let n = 435;
  return (max: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return Math.floor((n / 2 ** 32) * max);
  };
}
it("same opening deck, dealer, scores and legal moves", () => {
  const a = rootCards.start(config, seed()),
    b = renk.start(config, seed());
  expect(b).toEqual(a);
  expect(renk.project(b, b.players[b.turn], 0).playable).toEqual(
    rootCards.project(a, a.players[a.turn], 0).playable,
  );
});
it("Okey deal, invalid action, turns, bot decisions, timeout and score", () => {
  const a = seed(),
    b = seed();
  let s = rootTiles.start(config, a),
    t = okey.start(config, b);
  expect(s).toEqual(t);
  for (const [engine, state] of [
    [rootTiles, s],
    [okey, t],
  ] as const)
    expect(() => engine.apply(state, "absent", { type: "draw" })).toThrow();
  for (let k = 0; k < 300 && !s.result; k++) {
    const id = s.config.players[s.turn];
    const x = k % 3 === 0 ? rootTiles.timeout(s) : rootTiles.bot(s);
    const y = k % 3 === 0 ? okey.timeout(t) : okey.bot(t);
    expect(x).toEqual(y);
    s = rootTiles.apply(s, id, x!);
    t = okey.apply(t, id, y!);
    expect(okey.project(t, id, k)).toEqual(rootTiles.project(s, id, k));
  }
  expect(s.result).toBeTruthy();
  expect(t).toEqual(s);
});
it("identical curated deck, submissions, voting, round transitions and winners", () => {
  const a = seed(),
    b = seed();
  let s = rootParty.start(config, a),
    t = goygoy.start(config, b);
  for (let k = 0; k < 60 && !s.result; k++) {
    const p = config.players[k % 4];
    const x = rootBot(s, p),
      y = goygoyBot(t, p);
    expect(x).toEqual(y);
    if (!x) continue;
    s = rootParty.apply(s, p, x, a);
    t = goygoy.apply(t, p, y!, b);
    expect(t).toEqual(s);
  }
  expect(s.result).toBeTruthy();
});
it("chain rotation, timeout fallback and reveal projections", () => {
  let s = rootChain.start(config, seed()),
    t = cizgi.start(config, seed());
  for (let i = 0; i < 4; i++) {
    if (!i) {
      const action = { type: "cizgi.text" as const, text: "1", step: 0 };
      s = rootChain.apply(s, "a", action, seed());
      t = cizgi.apply(t, "a", action, seed());
    }
    s = rootAdvance(s);
    t = advanceCizgi(t);
    for (const id of config.players)
      expect(cizgi.project(t, id, i)).toEqual(rootChain.project(s, id, i));
  }
});
