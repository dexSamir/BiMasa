import { expect, test } from "vitest";
import { continuation, endActivity, quickTable } from "../quickTable";
import { blank, type Room } from "../src/model";
import { defaults } from "../src/modes";

const allow = () => true;
const finished = 25_000;
const deadline = finished + 600_000;
function setup() {
  const players = ["a", "b", "c", "bot"];
  const room: Room = {
    id: "match", game: 1, host: "a", seats: 4, mode: "quick",
    config: defaults(1), board: blank(), players, ready: [...players],
    messages: [], notice: "", winner: false, round: 1, replay: [],
  };
  return quickTable(room, players.slice(0, 3), 0);
}

test("quick seats carry the same chat and activity, only humans can continue", () => {
  const s = setup();
  expect(s.messages).toBe(s.activity!.messages);
  expect(s.members).toEqual(["a", "b", "c"]);
  expect(s.quick?.expires).toBeUndefined();
  expect(continuation(s, deadline, allow)).toBeUndefined();
  endActivity(s, finished, 1);
  expect(s.activity).toBeUndefined();
  expect(s.lastGame).toEqual({ game: 1, config: defaults(1), bots: 1 });
  expect(s.quick?.expires).toBe(deadline);
});

test("one confirmation cannot keep an expired table even with a bot", () => {
  const s = setup();
  endActivity(s, finished, 1);
  s.quick!.decisions.a = true;
  expect(continuation(s, deadline - 1, allow)).toBeUndefined();
  expect(continuation(s, deadline, allow)).toEqual([]);
});

test("silence and a negative response exclude only the non-confirming member", () => {
  const s = setup();
  endActivity(s, finished, 1);
  s.quick!.decisions = { a: true, c: true };
  expect(continuation(s, finished, allow)).toBeUndefined();
  expect(continuation(s, deadline, allow)).toEqual(["a", "c"]);
  s.quick!.decisions.b = false;
  expect(continuation(s, finished, allow)).toEqual(["a", "c"]);
});

test("conversion rechecks every pair including two non-owners", () => {
  const s = setup();
  endActivity(s, finished, 1);
  s.quick!.decisions = { a: true, b: true, c: true };
  const blocked = (a: string, b: string) => !(a === "b" && b === "c");
  expect(continuation(s, finished, blocked)).toBeUndefined();
  expect(continuation(s, deadline, blocked)).toEqual([]);
  expect(continuation(s, finished, allow)).toEqual(["a", "b", "c"]);
});
