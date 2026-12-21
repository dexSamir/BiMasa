import { expect, test } from "vitest";
import { Match } from "../engine";
import { watch, reportable } from "../spectator";
import { defaults } from "../src/modes";

const pick = { kind: "pick", step: 0, revision: 0, n: 0 };
const drawing = {
  strokes: [
    {
      tool: "pencil" as const,
      color: "#112233",
      size: 5,
      points: [
        [0, 0],
        [1, 1],
      ] as [number, number][],
    },
  ],
};
const ink = { ...pick, kind: "ink", seq: 1, step: 1, drawing };

test("UNO projects only public discard, color, counts and turn", () => {
  const m = new Match(0);
  const c = m.cards!;
  const { color, kind, number } = c.discards.at(-1)!;
  const expected = {
    kind: "uno",
    turn: c.turn,
    stock: c.stock.length,
    color: c.color,
    top: { kind, color, number },
    counts: c.hands.map((h) => h.length),
  };
  expect(watch(m)).toStrictEqual(expected);
  c.hands[0][0].id = "private-card";
  c.drawn = "private-draw";
  expect(watch(m)).toStrictEqual(expected);
});

test("Okey racks, stock order and private draws never reach the stands", () => {
  const m = new Match(1);
  expect(m.act(0, { ...pick, kind: "discard", n: m.hands[0][0] })).toBe(true);
  expect(m.act(1, { ...pick, kind: "draw", revision: 1 })).toBe(true);
  expect(watch(m)).toStrictEqual({
    kind: "okey",
    turn: 1,
    indicator: m.b.indicator,
    tops: m.b.tops,
    counts: [14, 15, 14, 14],
    stock: 47,
  });
});

test("Mafia roles, choices, checks and night readiness cannot affect the public view", () => {
  const m = new Match(2, undefined, (n) => n - 1);
  m.advance();
  const night = {
    kind: "mafia",
    phase: "night",
    alive: [true, true, true, true, true],
  };
  expect(watch(m)).toStrictEqual(night);
  expect(m.act(0, { ...pick, step: 1, n: 3 })).toBe(true);
  expect(m.act(2, { ...pick, step: 1, n: 0 })).toBe(true);
  expect(watch(m)).toStrictEqual(night);
  m.advance();
  expect(m.mafia!.checks.length).toBe(1);
  expect(watch(m)).toStrictEqual({
    kind: "mafia",
    phase: "day",
    alive: [true, true, true, false, true],
  });
});

test("chain drafts, captions and submitted entries stay private until the reveal", () => {
  const m = new Match(3);
  for (let i = 0; i < 3; i++)
    expect(m.act(i, { ...pick, kind: "sentence", text: "Gizli cümle" })).toBe(
      true,
    );
  expect(m.act(0, ink)).toBe(true);
  expect(JSON.parse(JSON.stringify(watch(m)))).toEqual({
    kind: "chain",
    step: 1,
  });
  expect(m.act(0, { ...ink, kind: "painting" })).toBe(true);
  m.advance();
  expect(JSON.parse(JSON.stringify(watch(m)))).toEqual({
    kind: "chain",
    step: 2,
  });
  expect(reportable(m, -1, "0", 1)).toBe(false);
  expect(reportable(m, 1, "0", 1)).toBe(true);
  expect(reportable(m, 2, "0", 1)).toBe(false);
  m.advance();
  expect(watch(m)).toStrictEqual({
    kind: "chain",
    step: 3,
    pictures: [{ player: "0", step: 1, kind: "drawing", drawing }],
  });
  expect(reportable(m, -1, "0", 1)).toBe(true);
  expect(reportable(m, -1, "0", 0)).toBe(false);
});

test("scoring mode exposes no word choices, answers or live ink to spectators", () => {
  const m = new Match(3, defaults(3, "score"));
  expect(m.act(0, pick)).toBe(true);
  expect(m.act(0, { ...ink, step: m.b.step })).toBe(true);
  expect(watch(m)).toStrictEqual({
    kind: "score",
    phase: "draw",
    turn: 0,
    scores: [0, 0, 0],
  });
  expect(reportable(m, -1, "0", m.b.step)).toBe(false);
  expect(reportable(m, 1, "0", m.b.step)).toBe(true);
});

test("Atlas exposes seat balances and locations without deals or actions", () => {
  const m = new Match(4);
  const v = watch(m);
  if (v?.kind !== "atlas") throw Error("Expected Atlas");
  expect(Object.keys(v).sort()).toEqual(["kind", "seats", "turn"]);
  for (const seat of v.seats)
    expect(Object.keys(seat).sort()).toEqual(["cash", "out", "place"]);
});
