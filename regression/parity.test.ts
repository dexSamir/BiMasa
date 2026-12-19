import { it, expect } from "vitest";
import { createHash } from "node:crypto";
import { okey } from "../src/original/okey";
import { renk } from "../src/original/renk";
import { cizgi, advanceCizgi } from "../src/original/drawing";
import { Mafia } from "../src/mafia";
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
it("only mafia members see each other, and cannot target a teammate", () => {
  const game = new Mafia(8, seed());
  game.advance();
  const members = game.roles.flatMap((r, i) => (r === "mafia" ? [i] : []));
  expect(members).toHaveLength(2);
  for (const i of members) {
    expect(game.view(i).known.filter(Boolean)).toEqual(["mafia", "mafia"]);
    expect(
      game.act(
        i,
        members.find((n) => n !== i)!,
      ),
    ).toBe(false);
  }
  const doctor = game.roles.indexOf("doctor");
  expect(game.view(doctor).known.filter(Boolean)).toEqual(["doctor"]);
  expect(game.act(members[0], doctor)).toBe(true);
  expect(game.view(members[1]).partnerTarget).toBe(doctor);
  expect(game.view(doctor).partnerTarget).toBeUndefined();
  expect(game.bot(members[1])).toBe(true);
  expect(game.view(members[1]).choice).toBe(doctor);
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
