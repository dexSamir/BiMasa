import { physical, indicator } from "./src/original/numbers";
import { test } from "node:test";
import assert from "node:assert/strict";
import { Match } from "./engine";
import { wins } from "./okey";
import { summary } from "./src/metrics";
import { games, type Result } from "./src/model";
import { joker } from "./src/pieces";
const move = { step: 0, revision: 0, kind: "pick" };
test("registry and seats", () =>
  assert.deepEqual(
    games.map((g) => g.count),
    [2, 4, 5, 3, 2],
  ));
test("Okey deal, privacy, invalid actions, discard and take", () => {
  const m = new Match(1);
  assert.equal(
    new Set([...m.hands.flat(), ...m.deck, m.b.indicator]).size,
    106,
  );
  assert.equal(m.view(1).stock, 48);
  assert(!("hands" in m.view(1)));
  assert(!m.act(0, { ...move, kind: "draw" }));
  assert(!m.act(0, { ...move, kind: "discard", n: m.hands[1][0] }));
  const n = m.hands[0][0];
  assert(m.act(0, { ...move, kind: "discard", n }));
  assert(m.act(1, { ...move, revision: 1, kind: "take" }));
  assert(m.hands[1].includes(n));
});
test("runs, pairs, joker, false joker and illegal wraps", () => {
  assert.equal(joker(12), 0);
  const tail = [14, 15, 16, 17, 27, 28, 29, 30, 41, 42, 43];
  assert(wins([11, 12, 0, ...tail], 50));
  assert(!wins([12, 0, 1, ...tail], 50));
  assert(wins([0, 1, 51, ...tail], 50));
  assert(wins([0, 1, 104, ...tail], 1));
  assert(!wins([0, 1, 104, ...tail], 50));
  assert(wins([0, 52, 1, 53, 2, 54, 3, 55, 4, 56, 5, 57, 6, 58], 50));
});
test("Okey winning discard", () => {
  const m = new Match(1);
  m.tiles!.indicator = indicator(50);
  m.hands[0] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 51, 43];
  m.tiles!.hands[0] = m.hands[0].map(physical);
  assert(m.act(0, { ...move, kind: "finish", n: 43 }));
  assert(m.finished);
});
test("Mafia conceals role assignments and other players' night actions", () => {
  const m = new Match(2, undefined, (n) => n - 1);
  assert.equal(m.view(0).mafia?.role, "mafia");
  assert.deepEqual(m.view(1).mafia?.known, [null, "doctor", null, null, null]);
  assert(!m.act(0, { ...move, n: 4 }));
  m.advance();
  assert(!m.act(0, { ...move, n: 3 }));
  assert(m.act(0, { ...move, step: 1, n: 3 }));
  assert(!m.act(0, { ...move, step: 1, n: 4 }));
  assert.equal(m.view(3).done[0], false);
  assert.equal(m.view(3).mafia?.choice, null);
  assert(!m.act(4, { ...move, step: 1, n: 3 }));
  assert(m.act(1, { ...move, step: 1, n: 3 }));
  assert(m.act(2, { ...move, step: 1, n: 0 }));
  m.advance();
  assert.equal(m.view(2).mafia?.dawn, -1);
  assert.deepEqual(m.view(2).mafia?.checks, [{ seat: 0, mafia: true }]);
  assert.deepEqual(m.view(1).mafia?.checks, []);
  m.advance();
  assert(!m.act(1, { ...move, step: 3, n: 1 }));
  for (const n of [1, 2, 3]) assert(m.act(n, { ...move, step: 3, n: 0 }));
  m.advance();
  assert.deepEqual(m.b.winners, [1, 2, 3, 4]);
  assert(m.view(3).mafia!.known.every(Boolean));
});
const art = {
  strokes: [
    {
      tool: "pencil" as const,
      color: "#1632ac",
      size: 5,
      points: [
        [0.1, 0.4],
        [0.6, 0.5],
      ] as [number, number][],
    },
  ],
};
test("rotating private stories and expiry", () => {
  const m = new Match(3);
  for (let i = 0; i < 3; i++)
    assert(m.act(i, { ...move, kind: "sentence", text: "Ev " + i }));
  assert.equal(m.view(1).previousEntry?.player, "0");
  assert(!m.act(1, { ...move, step: 1, n: 7 }));
  assert(m.act(1, { ...move, step: 1, kind: "painting", drawing: art }));
  m.advance();
  assert.deepEqual(m.view(2).previousEntry, {
    kind: "drawing",
    drawing: art,
    step: 1,
    player: "1",
  });
  assert.equal(m.view(2).chains, undefined);
  m.advance();
  assert(m.view(1).chains![0].entries[2].fallback);
});
for (let g = 0; g < 4; g++)
  test(games[g].name + " complete simulation", () => {
    for (let j = 0; j < 5; j++) {
      const m = new Match(g);
      for (let k = 0; k < 300 && !m.finished; k++)
        assert(m.auto(g < 2 ? m.b.turn : m.b.done.indexOf(false)));
      assert(m.finished);
      assert(!m.act(0, move));
    }
  });
test("participation, draws and insufficient stats", () => {
  const result = (result: Result["result"], game = 0) => ({
    game,
    date: 0,
    score: "",
    seconds: 0,
    result,
  });
  assert.equal(summary([]).rate, null);
  assert.equal(summary([result("Yenilgi")]).rate, 0);
  const s = summary([
    result("Galibiyet"),
    result("Beraberlik"),
    result("Yenilgi"),
    result("Tamamlandı", 3),
  ]);
  assert.equal(s.rate, 1 / 3);
  assert.equal(s.count, 4);
  assert.equal(s.best.name, games[0].name);
});
import { cues } from "./src/cues";
import { blank, type View, chatAllowed } from "./src/model";
function sample(game: number): View {
  const players = Array.from({ length: games[game].count }, (_, i) =>
    String(i),
  );
  return {
    me: { name: "Mavi", id: "0", online: true, bio: 0, avatar: 0 },
    people: [],
    quiet: false,
    hidden: true,
    tables: [],
    gameRooms: [],
    invites: [],
    following: [],
    friends: [],
    blocked: [],
    mail: [],
    sent: [],
    requests: [],
    history: [],
    room: {
      id: "r",
      game,
      mode: "open",
      host: "0",
      players,
      ready: [...players],
      winner: false,
      board: { ...blank(), done: players.map(() => false) },
      messages: [],
      notice: "",
      round: 1,
      seats: players.length,
      replay: [],
    },
  };
}
test("room mode and communication preference, independent of roster", () => {
  for (const g of [0, 1, 2, 3]) {
    const r = sample(g).room!;
    r.players[1] = "bot";
    for (const mode of ["open", "private", "quick", "bot"] as const) {
      r.mode = mode;
      r.winner = false;
      assert.equal(chatAllowed(r, false), mode !== "bot");
      assert(!chatAllowed(r, true));
      r.winner = true;
      assert(chatAllowed(r, false));
      assert(!chatAllowed(r, true));
    }
  }
});
test("one cue per state transition, no replay on resync", () => {
  for (const [game, start] of ["deal", "rack", "prompt", "subject"].entries()) {
    const a = sample(game),
      b = structuredClone(a);
    a.room!.ready.pop();
    assert.deepEqual(cues(a, b), [start]);
    assert.deepEqual(cues(undefined, b), []);
    assert.deepEqual(cues(b, structuredClone(b)), []);
    const c = structuredClone(b);
    c.room!.winner = true;
    c.room!.board.winners = [0];
    assert.deepEqual(cues(b, c), [["win", "handWin", "win", "story"][game]]);
    assert.deepEqual(cues(c, structuredClone(c)), []);
  }
});
test("private audio, bot turns, round and drawing progression", () => {
  for (const [g, key] of ["play", "discard", "ready", "choose"].entries()) {
    const a = sample(g),
      b = structuredClone(a);
    b.room!.board.done[0] = true;
    b.room!.board.revision = 1;
    b.room!.board.turn = 1;
    assert.deepEqual(cues(a, b), [key]);
    const c = structuredClone(b);
    c.room!.messages.push({
      id: "abc",
      from: "1",
      index: 0,
      at: 1,
      reactions: {},
    });
    assert.deepEqual(cues(b, c), ["message"]);
    assert.deepEqual(cues(c, structuredClone(c)), []);
    c.quiet = true;
    assert.deepEqual(cues(b, c), []);
  }
  const a = sample(2),
    b = structuredClone(a);
  const mafia = new Match(2);
  mafia.advance();
  b.room!.board = mafia.view(0);
  assert.deepEqual(cues(a, b), ["deal"]);
  const c = structuredClone(b);
  mafia.advance();
  mafia.advance();
  c.room!.board = mafia.view(0);
  assert.deepEqual(cues(b, c), ["voteOpen"]);
  const d = sample(3),
    e = structuredClone(d);
  e.room!.board.step = 1;
  assert.deepEqual(cues(d, e), ["canvas"]);
});

test("Mafia elimination, tied votes and parity", () => {
  const m = new Match(2, undefined, (n) => n - 1);
  m.advance();
  assert(m.act(0, { ...move, step: 1, n: 4 }));
  m.advance();
  assert(!m.auto(4));
  m.advance();
  assert(m.act(0, { ...move, step: 3, n: 1 }));
  assert(m.act(1, { ...move, step: 3, n: 0 }));
  m.advance();
  assert.equal(m.view(1).mafia?.verdict, -1);
  assert(m.act(0, { ...move, step: 4, n: 1 }));
  m.advance();
  m.advance();
  assert(m.act(2, { ...move, step: 6, n: 3 }));
  m.advance();
  assert.deepEqual(m.b.winners, [0]);
});
test("Mafia empty sessions end after three inactive rounds", () => {
  const m = new Match(2);
  for (let i = 0; i < 10; i++) m.advance();
  assert(m.finished);
  assert.deepEqual(m.b.winners, []);
});
test("Okey claim and finish validation are authoritative", () => {
  const m = new Match(1);
  assert(!m.act(0, { ...move, kind: "finish", n: 200 }));
  const who = m.tiles!.indicatorEligible[0];
  if (who) {
    assert(m.act(+who, { ...move, kind: "indicator" }));
    assert(!m.act(+who, { ...move, kind: "indicator", revision: 1 }));
  }
  assert(!m.act(1, { ...move, kind: "discard", n: m.hands[1][0] }));
});
test("private drafts, stale updates, safety and expiry", () => {
  const m = new Match(3);
  assert(!m.act(0, { ...move, kind: "sentence", text: "https://example.com" }));
  for (let i = 0; i < 3; i++) assert(m.auto(i));
  const ink = { ...move, step: 1, kind: "ink", drawing: art, seq: 1 };
  assert(
    !m.act(0, {
      ...ink,
      drawing: { strokes: Array(121).fill(art.strokes[0]) },
    }),
  );
  assert(m.act(0, ink));
  assert(!m.act(0, ink));
  assert.deepEqual(m.view(0).art, art);
  assert(!m.view(1).art);
  m.advance();
  assert.equal(m.view(1).previousEntry?.automatic, true);
});
import { cleanText, limit } from "./src/messages";
test("single-line Unicode messages reject invalid or invisible content", () => {
  assert.equal(cleanText("  salam ✨  "), "salam ✨");
  assert.equal(cleanText("🙂".repeat(limit))?.length, 480);
  for (const x of [
    "",
    "  ",
    "\u200b",
    1,
    {},
    null,
    "\u202ex",
    "hi\nthere",
    "🙂".repeat(limit + 1),
  ])
    assert.equal(cleanText(x), undefined);
});
test("turn deadlines and timeout actions, no stale ring after end", () => {
  for (const g of [0, 1, 2, 3]) {
    const m = new Match(g);
    assert(m.b.deadline > Date.now() && m.b.duration > 0);
    if (g < 2) {
      assert.equal(m.b.duration, 45000);
      m.b.deadline = 1;
      m.advance();
      if (g === 1) assert.equal(m.b.turn, 1);
      else assert.equal(m.b.revision, 1);
      assert(m.b.deadline > Date.now());
      if (g === 1) {
        m.advance();
        assert.equal(m.hands[1].length, 15);
        m.advance();
        assert.equal(m.b.turn, 2);
      }
    }
    m.end([]);
    assert.equal(m.b.deadline, 0);
  }
});

test("Okey public movement journal rejects stale moves and conceals draws", () => {
  const m = new Match(1);
  for (let k = 0; k < 12; k++) {
    const i = k % 4;
    if (k) {
      const draw = {
        ...move,
        kind: k === 1 ? "take" : "draw",
        revision: m.b.revision,
      };
      assert(m.act(i, draw));
      assert(!m.act(i, draw));
      if (k > 1)
        assert.deepEqual(m.view((i + 1) % 4).movements!.at(-1), {
          actor: i,
          revision: m.b.revision,
          kind: "draw",
        });
    }
    const discard = {
      ...move,
      kind: "discard",
      n: m.hands[i][0],
      revision: m.b.revision,
    };
    assert(m.act(i, discard));
    assert(!m.act(i, discard));
    assert.equal(m.view((i + 1) % 4).tops[i], discard.n);
  }
  assert.equal(m.b.movements!.length, 8);
});

import { normalizeAnswer } from "./src/original/drawing/normalize";
import { defaults } from "./src/modes";
import { mafiaMuted } from "./src/model";
test("pictured hand: black 2, false 3, black 4; blue 9 finishes", () => {
  for (const circular of [true, false])
    for (const middle of [104, 105, 41]) {
      const m = new Match(1, { ...defaults(1), circular });
      const state = m.tiles!;
      state.indicator = indicator(40);
      state.hands["0"] = [
        92,
        middle,
        42,
        23,
        10,
        36,
        49,
        45,
        46,
        47,
        6,
        7,
        8,
        9,
        34,
      ].map(physical);
      m.syncTiles(state);
      assert(!m.act(0, { ...move, kind: "finish", n: 92 }));
      assert.equal(m.b.revision, 0);
      assert(m.act(0, { ...move, kind: "finish", n: 34 }));
      assert.equal(m.view(2).okey?.winningHand?.discard.id, "34");
      assert.equal(
        m.view(2).okey?.winningHand?.groups.flatMap((g) => g.tiles).length,
        14,
      );
    }
});
test("Turkish guess normalization stays exact", () => {
  for (const [a, b] of [
    ["ağaç", "AGAC"],
    ["şemsiye", "SEMSIYE"],
    ["gözlük", "gozlük"],
    ["GÖZLÜK", "gozluk"],
    ["IŞIK", "isik"],
    ["çiçek", "cicek"],
    ["  Deniz   Feneri ", "deniz feneri"],
  ])
    assert.equal(normalizeAnswer(a), normalizeAnswer(b));
  assert.notEqual(normalizeAnswer("çiçek"), "cice");
});
test("AFK rotation, bounded game and ten-second choices", () => {
  const m = new Match(3, defaults(3, "score"));
  for (let i = 0; i < 3; i++) {
    assert.equal(m.b.duration, 10000);
    assert.equal(m.b.turn, i);
    m.advance();
  }
  assert(m.finished);
  assert.deepEqual(m.b.winners, []);
});
test("live ink is restricted, answer private, no repeat points, tied cycle", () => {
  const m = new Match(3, defaults(3, "score"));
  assert.equal(m.view(0).scoring!.target, 100);
  for (let i = 0; i < 3; i++) {
    const act = (id: number, kind: string) =>
      m.act(id, {
        ...move,
        kind,
        step: m.b.step,
        n: 0,
        drawing: art,
        seq: 1,
        text: m.view(i).scoring!.answer,
      });
    assert.equal(m.b.turn, i);
    assert(act(i, "pick"));
    const a = (i + 1) % 3,
      c = (i + 2) % 3;
    assert(!act(a, "ink"));
    assert(act(i, "ink"));
    assert.deepEqual(m.view(a).art, art);
    assert(!m.view(a).scoring!.answer);
    if (i === 0 && m.drawing?.rule === "cizgi-2")
      m.drawing.scores = { "0": 99, "1": 99, "2": 99 };
    assert(act(a, "guess"));
    assert(!act(a, "guess"));
    assert(act(c, "guess"));
    assert(!m.finished);
    m.advance();
  }
  assert(m.finished);
  assert.deepEqual(m.b.winners, [0, 1, 2]);
});
test("Mafia keeps eliminated players in table chat and preserves standalone restrictions", () => {
  const m = new Match(2, undefined, (n) => n - 1);
  m.advance();
  assert(mafiaMuted(m.mafia, 0));
  m.act(0, { ...move, step: 1, n: 3 });
  m.advance();
  assert(mafiaMuted(m.mafia, 3));
  assert(!mafiaMuted(m.mafia, 3, true));
  m.advance();
  m.advance();
  assert.equal(m.mafia!.phase, "night");
  assert(!mafiaMuted(m.mafia, 3, true));
  assert(mafiaMuted(m.mafia, 4, true));
  m.advance();
  assert(!mafiaMuted(m.mafia, 4));
});
