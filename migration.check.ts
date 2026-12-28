import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadSnapshot } from "./snapshot";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Match } from "./engine";
import { defaults, modes, configFor } from "./src/modes";
import { subjects } from "./src/pieces";
import type { Card, CardAction, Color } from "./src/original/shared";
const number = (color: Color, n: number): Card => ({
  kind: "number",
  number: n,
  color,
  id: color + n,
});
const special = (kind: Card["kind"], color: Color | null = null): Card => ({
  kind,
  color,
  id: kind + color,
});
const green = number("green", 2),
  blue = number("blue", 2),
  four = special("wild4");
function setup(cards: Card[], team = false, long = false) {
  const m = new Match(0, {
    ...defaults(0, team ? "partners" : "duel"),
    length: long ? "standard" : "quick",
  });
  const s = m.cards!;
  m.syncCards({
    ...s,
    turn: 0,
    direction: 1,
    discards: [number("green", 1)],
    color: "green",
    hands: s.players.map((_, i) => (i ? [number("red", 5)] : cards)),
  });
  return m;
}
const act = (m: Match, card: CardAction, i = m.b.turn) =>
  m.act(i, { kind: "card", step: 0, revision: m.b.revision, card });
const play = (m: Match, c: Card, declare = false, bluff = false) =>
  act(m, { type: "play", id: c.id, declare, bluff, color: "yellow" });
for (const [c, ok] of [
  [green, true],
  [number("green", 8), true],
  [number("blue", 1), true],
  [number("red", 1), true],
  [number("yellow", 1), true],
  [blue, false],
  [number("red", 5), false],
  [number("yellow", 7), false],
  [special("draw2", "green"), true],
  [special("draw2", "blue"), false],
  [special("wild"), true],
  [four, true],
] as const)
  test("Green 1 → " + c.id, () => {
    const m = setup([c, number("blue", 3)]);
    assert.equal(m.view(0).uno!.playable.includes(c.id), ok);
    assert.equal(play(m, c), ok);
    assert.deepEqual(m.b.scores, [0, 0]);
    if (ok && c.color === null) assert.equal(m.cards!.color, "yellow");
  });
test("draw four restriction, explicit bluff, both challenges, penalty privacy", () => {
  const m = setup([green, four], true);
  assert(!m.view(0).uno!.playable.includes(four.id));
  assert(!play(m, four));
  assert(play(m, four, false, true));
  assert(!JSON.stringify(m.view(2)).includes("hadMatchingColor"));
  assert(act(m, { type: "challenge" }));
  assert.deepEqual(m.view(1).uno!.challengeProof, [green]);
  assert.equal(m.view(2).uno!.challengeProof, undefined);
  assert.equal(m.cards!.hands[0].length, 7); // missed UNO and successful challenge
  assert.equal(m.b.turn, 1);
  const n = setup([blue, four]);
  assert(play(n, four));
  assert(!play(n, n.cards!.hands[1][0]));
  assert(act(n, { type: "challenge" }));
  assert.equal(n.cards!.hands[1].length, 7);
  assert.equal(n.b.turn, 0);
});
test("declare, catch, window, wrong actor and stale move", () => {
  for (const action of ["declare", "catch", "draw"] as const) {
    const m = setup([green, blue]);
    assert(!act(m, { type: "draw" }, 1));
    assert(play(m, green));
    assert.equal(m.cards!.vulnerable, 0);
    assert(
      !m.act(1, { kind: "card", step: 0, revision: 0, card: { type: "draw" } }),
    );
    assert(act(m, { type: action }, action === "declare" ? 0 : 1));
    assert.equal(m.cards!.hands[0].length, action === "declare" ? 1 : 3);
    assert(!act(m, { type: "catch" }, 1));
  }
  const m = setup([green, blue]);
  assert(play(m, green, true));
  assert.equal(m.cards!.vulnerable, null);
});
test("skip, reverse, two seats, partner privacy and score, final penalties", () => {
  for (const kind of ["skip", "reverse", "draw2"] as const) {
    const c = special(kind, "green"),
      m = setup([c, blue]);
    assert(play(m, c));
    assert.equal(m.b.turn, 0);
    if (kind === "draw2") assert.equal(m.cards!.hands[1].length, 3);
  }
  const c = special("reverse", "green"),
    m = setup([c, blue], true);
  assert.deepEqual(m.view(2).uno!.teammate, {player:"0", hand:[c, blue]});
  assert.equal(m.view(1).uno!.teammate?.player,"3");
  assert.equal(setup([green,blue]).view(0).uno!.teammate,undefined);
  assert(play(m, c));
  assert.equal(m.b.turn, 3);
  assert.equal(m.b.direction, -1);
  const t = setup([green], true);
  assert(play(t, green));
  assert.deepEqual(t.b.scores, [10, 0, 10, 0]);
  assert.deepEqual(t.b.winners, [0, 2]);
  for (const final of [four, special("draw2", "green")]) {
    const end = setup([final]);
    end.cards!.stock = Array(4).fill(blue);
    assert(play(end, final));
    if (final === four) {
      assert(!end.finished);
      assert(act(end, { type: "accept" }));
    }
    assert(end.finished);
    assert.equal(end.b.scores[0], final === four ? 13 : 9);
  }
});
test("recycle excludes top, voluntary draw locks hand, pass, cumulative round and victory", () => {
  const m = setup([green, blue]);
  m.cards!.stock = [];
  m.cards!.discards.unshift(number("green", 3));
  assert(act(m, { type: "draw" }));
  assert(!play(m, green));
  assert.equal(m.cards!.discards.length, 1);
  assert(act(m, { type: "pass" }));
  assert.equal(m.b.turn, 1);
  const t = setup([green], false, true);
  assert(play(t, green));
  assert(t.b.between);
  t.advance();
  assert.equal(t.b.roundNumber, 2);
  assert.equal(t.b.scores[0], 5);
  const v = setup([green], false, true);
  v.cards!.scores[0] = 495;
  assert(play(v, green));
  assert(v.finished);
  assert.equal(v.b.scores[0], 500);
});
test("registry bounds, full size modes and bot completion", () => {
  for (const mode of modes) {
    const base = defaults(mode.game, mode.id);
    for (const count of [mode.min - 1, mode.max + 1, NaN, 3.1])
      assert(!configFor(mode.game, { ...base, count }));
    for (let count = mode.min; count <= mode.max; count++) {
      const m = new Match(mode.game, {
        ...base,
        count,
        length: "quick",
      });
      if (!mode.bots) continue;
      if (!mode.game) {
        const s = m.cards!;
        assert.equal(
          s.stock.length + s.discards.length + s.hands.flat().length,
          108,
        );
        assert(s.hands.every((h) => h.length === 7 || h.length === 9));
      }
      for (let k = 0; k < 3000 && !m.finished; k++)
        assert(m.auto(mode.game < 2 ? m.b.turn : m.b.done.indexOf(false)));
      assert(m.finished, mode.id + count);
      if (mode.game === 2) assert.equal(m.mafia!.phase, "end");
      if (mode.game === 3)
        assert(
          m.chains.every(
            (c) => c.length === count && c.every((entry) => !entry.fallback),
          ),
        );
    }
  }
});
test("human score game choices, private answer, drawing, scoring and rotation", () => {
  const m = new Match(3, { ...defaults(3, "score"), target: 50 });
  const pick = (i: number, n: number) =>
    m.act(i, { kind: "pick", step: m.b.step, revision: 0, n });
  for (let k = 0; k < 15 && !m.finished; k++) {
    const d = m.b.turn,
      a = (d + 1) % 3,
      b = (d + 2) % 3;
    const n = subjects.indexOf(m.view(d).scoring!.choices![0]);
    assert(!m.view(a).scoring!.choices);
    assert(pick(d, 0));
    assert(!m.view(a).scoring!.answer);
    assert(
      m.act(d, {
        kind: "painting",
        step: m.b.step,
        revision: 0,
        drawing: {
          strokes: [
            { tool: "pencil", color: "#123456", size: 6, points: [[0, 0]] },
          ],
        },
      }),
    );
    const guess = (i: number, text: string) =>
      m.act(i, { kind: "guess", text, step: m.b.step, revision: 0 });
    assert(!guess(a, subjects[(n + 1) % subjects.length]));
    assert(guess(a, subjects[n]));
    if (m.finished) break;
    assert(guess(b, subjects[n]));
    if (m.finished) break;
    assert.equal(m.b.duration, 5000);
    m.advance();
    if (!m.finished) assert.equal(m.b.turn, a);
  }
  assert(m.finished);
  assert(Math.max(...m.b.scores) >= 50);
});

test("v3 snapshot upgrades all six memory positions without changing guests or membership", () => {
  const dir = mkdtempSync(join(tmpdir(), "bimasa-v3-"));
  try {
    const file = join(dir, "state.json");
    const users = ["a", "b"].map((id, i) => ({
      info: { id, online: false },
      data: { friends: [i ? "a" : "b"], following: [], history: [], mail: [] },
      last: 0,
    }));
    const space = {
      id: "s",
      owner: "a",
      name: "Film",
      members: ["a", "b"],
      pending: [],
      messages: [],
      results: ["UNO"],
    };
    const old = {
      version: 3,
      until: Date.now() + 60000,
      users,
      keys: [["digest", "a"]],
      spaces: [
        { ...space, memory: [4, 0, 2, 1, 3, 5] },
        { ...space, id: "empty", memory: [] },
      ],
    };
    writeFileSync(file, JSON.stringify(old));
    const defaults = { visibility: "private", theme: "oyun", capacity: 6,
      lastActive: 0, bans: [], savedBy: [] };
    const expected = {
      ...old,
      version: 6, tableReports: [],
      spaces: [
        {
          ...space, ...defaults,
          memory: [
            "Bir kitaba yeni bir son yazsan ne değişirdi?",
            "Hangi dünyayı keşfedelim?",
            "Bir hikâye nerede başlasın?",
            "Birlikte ne tasarlayalım?",
            "Hangi icat günlük hayatı kolaylaştırır?",
            "Üç İz · Birlikte tahmin et",
          ],
        },
        { ...old.spaces[1], ...defaults },
      ],
    };
    assert.deepEqual(loadSnapshot(file), expected);
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), expected);
    assert.deepEqual(loadSnapshot(file), expected);
    const duo = { ...space, duo: true, memory: ["Kaydedilmiş soru"] };
    writeFileSync(file, JSON.stringify({ ...old, version: 4, spaces: [duo] }));
    assert.deepEqual(loadSnapshot(file), { ...expected, spaces: [
      { ...duo, ...defaults, capacity: 2 },
    ] });
    const invalid = JSON.stringify({
      ...old,
      spaces: [{ ...space, memory: [9] }],
    });
    writeFileSync(file, invalid);
    assert.throws(() => loadSnapshot(file), /Invalid v3/);
    assert.equal(readFileSync(file, "utf8"), invalid);
    writeFileSync(file, JSON.stringify({ ...old, version: 7 }));
    assert.throws(() => loadSnapshot(file), /storage version/);
    writeFileSync(file, JSON.stringify({ ...old, until: 1 }));
    assert.equal(loadSnapshot(file), undefined);
    assert.equal(JSON.parse(readFileSync(file, "utf8")).version, 3);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("v5 preserves moderation records and strips the retired age field", () => {
  const dir = mkdtempSync(join(tmpdir(), "bimasa-v5-"));
  try {
    const file = join(dir, "state.json");
    const old = {
      version: 5,
      until: Date.now() + 60000,
      users: [{ info: { id: "a" }, data: { friends: ["b"], blocked: ["c"] } }],
      keys: [["private-session-digest", "a"]],
      spaces: [{
        id: "t", name: "Film", theme: "film-dizi", visibility: "public",
        members: ["a"], bans: ["b", "c"], savedBy: ["a"], memory: ["Soru"],
      }],
      tableReports: ["b", "c"].map(target => ({
        reporter: "a", target, reason: "Spam", table: "t", time: Date.now(),
      })),
    };
    const usersWithAge = old.users.map(guest => ({
      ...guest, data: { ...guest.data, adultDeclared: true },
    }));
    writeFileSync(file, JSON.stringify({ ...old, users: usersWithAge }));
    const state = loadSnapshot(file);
    assert.equal(state.version, 6);
    assert.deepEqual(state.users, old.users);
    assert.deepEqual(state.spaces, [{ ...old.spaces[0], theme: "oyun" }]);
    assert.deepEqual(state.keys, old.keys);
    const [first, second] = state.tableReports;
    assert(first.id && second.id && first.id !== second.id);
    assert.deepEqual(first, { ...old.tableReports[0], id: first.id });
    assert.deepEqual(loadSnapshot(file), state);
    writeFileSync(file, JSON.stringify({ ...state, users: usersWithAge }));
    assert.deepEqual(loadSnapshot(file), state);
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), state);
    const run = (...args: string[]) => spawnSync(process.execPath,
      ["--import", "tsx", "moderate.ts", file, ...args], { encoding: "utf8" });
    const before = readFileSync(file, "utf8");
    const list = run("list");
    assert.equal(list.status, 0, list.stderr);
    assert(!list.stdout.includes("private-session-digest"));
    assert.deepEqual(JSON.parse(list.stdout).bans, ["b", "c"].map(guest => ({
      guest, table: "t", name: "Film",
    })));
    assert.equal(run("clear-report", "missing").status, 1);
    assert.equal(run("clear-ban", "missing", "c").status, 1);
    assert.equal(readFileSync(file, "utf8"), before);
    assert.equal(run("clear-report", first.id).status, 0);
    assert.equal(run("clear-ban", "t", "b").status, 0);
    assert.deepEqual(loadSnapshot(file), {
      ...state, tableReports: [second], spaces: [{ ...state.spaces[0], bans: ["c"] }],
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("legacy topics disappear without losing custom titles or private history", () => {
  const dir = mkdtempSync(join(tmpdir(), "bimasa-topics-"));
  try {
    const file = join(dir, "state.json");
    const legacy = { theme: "muzik", members: [], name: "Müzik Masası" };
    writeFileSync(file, JSON.stringify({
      version: 6, until: Date.now() + 60000,
      spaces: [
        { ...legacy, system: true },
        { ...legacy, system: true, savedBy: ["a"] },
        { ...legacy, theme: "oyun", system: true, name: "Film ve dizi Masası #2", members: ["b"] },
        { ...legacy, name: "Müzik Masası #3" },
        { ...legacy, name: "Müzik Masası dostları" },
        { ...legacy, name: "Kitap Masası", memory: ["Soru"], prompt: { votes: {} } },
      ],
    }));
    assert.deepEqual(loadSnapshot(file).spaces, [
      { ...legacy, theme: "oyun", name: "Oyun Masası", system: true, temporary: true, savedBy: ["a"] },
      { ...legacy, theme: "oyun", system: true, name: "Oyun Masası #2", members: ["b"] },
      { ...legacy, theme: "oyun", name: "Oyun Masası #3" },
      { ...legacy, theme: "oyun", name: "Müzik Masası dostları" },
      { ...legacy, theme: "oyun", name: "Kitap Masası", memory: ["Soru"] },
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
