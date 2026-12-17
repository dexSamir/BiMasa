import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import { okey } from "../src/original/okey";
import { renk } from "../src/original/renk";
import { cizgi, advanceCizgi } from "../src/original/drawing";
import { createGoygoy, goygoyBot } from "../src/original/goygoy";
// Freeze the historic 106-card deck for the reference trace.
const goygoy=createGoygoy(()=>Array.from({length:106},(_,i)=>String(i)));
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
// Fingerprint deterministic traces verified against BiMasa 4546158.
// The four checks run without access to the production checkout.

function trace() {
  const hash = createHash("sha256");
  return {
    add(value: unknown) {
      hash.update(JSON.stringify(value) + "\n");
    },
    finish() {
      return hash.digest("hex");
    },
  };
}
it("opening deck, dealer, scores and legal moves", () => {
  const s = renk.start(config, seed()),
    t = trace();
  t.add(s);
  t.add(renk.project(s, s.players[s.turn], 0).playable);
  expect(t.finish()).toMatchInlineSnapshot(
    `"07aeb66373f12cb57aa1361840655e2505bb386b381d4dda624ecf04112e4b67"`,
  );
});
it("Okey deal, invalid action, turns, bot decisions, timeout and score", () => {
  const t = trace();
  let s = okey.start(config, seed());
  t.add(s);
  expect(() => okey.apply(s, "absent", { type: "draw" })).toThrow();
  for (let k = 0; k < 300 && !s.result; k++) {
    const id = s.config.players[s.turn];
    const x = k % 3 === 0 ? okey.timeout(s) : okey.bot(s);
    t.add(x);
    s = okey.apply(s, id, x!);
    t.add(okey.project(s, id, k));
  }
  expect(s.result).toBeTruthy();
  t.add(s);
  expect(t.finish()).toMatchInlineSnapshot(
    `"d4fe4471aef16dea9e95d7d7abe841de4f19f976e51252f361910e7b70b65bb8"`,
  );
});
it("curated deck, submissions, voting, round transitions and winners", () => {
  const t = trace(),
    random = seed();
  let s = goygoy.start(config, random);
  for (let k = 0; k < 60 && !s.result; k++) {
    const p = config.players[k % 4],
      x = goygoyBot(s, p);
    t.add(x);
    if (!x) continue;
    s = goygoy.apply(s, p, x, random);
    t.add(s);
  }
  expect(s.result).toBeTruthy();
  expect(t.finish()).toMatchInlineSnapshot(
    `"5d146a2c023f8d3b77023db5774390358ad1ff37c893b7fda0dddde67ef2c11a"`,
  );
});
it("chain rotation, timeout fallback and reveal projections", () => {
  const t = trace();
  let s = cizgi.start(config, seed());
  for (let i = 0; i < 4; i++) {
    if (!i)
      s = cizgi.apply(
        s,
        "a",
        { type: "cizgi.text", text: "1", step: 0 },
        seed(),
      );
    s = advanceCizgi(s);
    for (const id of config.players) t.add(cizgi.project(s, id, i));
  }
  expect(t.finish()).toMatchInlineSnapshot(
    `"f26e7e894f3b9dd3a294dfbfd1d850ddf67c914752a0693c3de84bf7aad1bbef"`,
  );
});
