import { expect, test } from "vitest";
import {
  ban,
  canVisit,
  createPublic,
  depart,
  directory,
  emptyLifetime,
  expireEmpty,
  expand,
  peek,
  seedTables,
  sit,
  throttle,
  type Space,
} from "../publicTables";

const allow = () => true;
const person = (id: string) => ({
  id,
  name: id,
  avatar: 2,
  bio: 0,
  online: true,
});
function setup() {
  const spaces = new Map<string, Space>();
  seedTables(spaces, 10);
  return { spaces, table: spaces.get("seed-oyun")! };
}

test("seed tables are unique, permanent and never acquire a guest owner", () => {
  const { spaces, table } = setup();
  seedTables(spaces, 20);
  expect(spaces.size).toBe(1);
  expect(expireEmpty(spaces, emptyLifetime + 100)).toBe(false);
  expect(sit(spaces, table, "a", allow, 30)).toBe(true);
  expect(sit(spaces, table, "b", allow, 31)).toBe(true);
  expect(ban(table, "a", "b")).toBe(false);
  depart(table, "a", 32);
  expect(table.owner).toBe("system");
});

test("only an eligible newcomer can take a seat and the last seat expands the theme", () => {
  const { spaces, table } = setup();
  expect(sit(spaces, table, "a", allow, 11)).toBe(true);
  expect(sit(spaces, table, "a", allow, 12)).toBe(false);
  for (const blocked of [
    ["a", "b"],
    ["b", "a"],
  ]) {
    const allowed = (i: string, j: string) =>
      !blocked.includes(i) || !blocked.includes(j);
    expect(sit(spaces, table, "b", allowed, 12)).toBe(false);
    expect(peek(table, "b", allowed, person, false)).toBeNull();
  }
  for (let i = 1; i < 5; i++) sit(spaces, table, "guest" + i, allow, 13);
  expect(spaces.size).toBe(1);
  expect(sit(spaces, table, "last", allow, 14)).toBe(true);
  expect(spaces.size).toBe(2);
  expect(sit(spaces, table, "overflow", allow, 15)).toBe(false);
  expect(expand(spaces, "oyun", 16)).toBeUndefined();
  expect([...spaces.values()].at(-1)?.name).toBe("Oyun Masası #2");
});

test("instances stop at five and empty automatic or custom tables expire after ten minutes", () => {
  const spaces = new Map<string, Space>();
  const first = createPublic(
    spaces,
    "a",
    { theme: "oyun", capacity: 4 },
    100,
  )!;
  for (let i = 0; i < 5; i++) {
    const table = [...spaces.values()].at(-1)!;
    while (table.members.length < table.capacity)
      sit(spaces, table, "p" + i + table.members.length, allow, 110);
  }
  expect(spaces.size).toBe(5);
  expect(
    createPublic(spaces, "owner", { theme: "oyun" }, 125),
  ).toBeUndefined();
  const last = [...spaces.values()].at(-1)!;
  for (const table of [first, last]) {
    for (const id of [...table.members]) depart(table, id, 150);
    table.savedBy.push("a");
  }
  expect(expireEmpty(spaces, 149 + emptyLifetime)).toBe(false);
  expect(expireEmpty(spaces, 150 + emptyLifetime)).toBe(true);
  expect(spaces.size).toBe(3);
});

test("the host can ban and ownership transfers without a saved seat", () => {
  const { spaces } = setup();
  const table = createPublic(
    spaces,
    "a",
    { theme: "oyun", title: "  Film  ", capacity: 8 },
    20,
  )!;
  expect(table.name).toBe("Film");
  for (const id of ["b", "c"]) sit(spaces, table, id, allow, 21);
  table.savedBy.push("c", "a");
  expect(ban(table, "b", "a")).toBe(false);
  expect(ban(table, "a", "c")).toBe(true);
  depart(table, "c", 22);
  expect(canVisit(table, "c", allow)).toBe(false);
  expect(sit(spaces, table, "c", allow, 23)).toBe(false);
  depart(table, "a", 24);
  expect(table.owner).toBe("b");
  expect(table.savedBy).toEqual(["a"]);
  expect(table.members).toEqual(["b"]);
});

test("peek is read-only, trims chat and never projects private tables or hidden state", () => {
  const { spaces, table } = setup();
  table.members = ["a"];
  table.messages = Array.from({ length: 7 }, (_, i) => ({
    id: String(i),
    from: "a",
    index: -1,
    text: String(i),
    at: 1,
    reactions: { private: "!" },
  }));
  const before = structuredClone(table);
  const preview = peek(table, "b", allow, person, false)!;
  expect(preview.members).toEqual([{ name: "a", avatar: 2 }]);
  expect(preview.messages).toEqual(
    ["2", "3", "4", "5", "6"].map((text) => ({ text, name: "a" })),
  );
  expect(peek(table, "b", allow, person, true)?.messages).toEqual([]);
  expect(table).toEqual(before);
  const summaries = directory(spaces, "b", allow, (s) => s.members);
  expect(summaries[0].id).toBe(table.id);
  expect(summaries[0]).not.toHaveProperty("messages");
  table.visibility = "private";
  expect(peek(table, "b", allow, person, false)).toBeNull();
  expect(sit(spaces, table, "b", allow, 1)).toBe(false);
  expect(
    directory(spaces, "b", allow, (s) => s.members).some(
      (row) => row.id === table.id,
    ),
  ).toBe(false);
});

test("public settings reject unknown themes, invalid capacities and unclean titles", () => {
  const spaces = new Map<string, Space>();
  for (const input of [
    { theme: "other" },
    { theme: "film-dizi" },
    { theme: "oyun", capacity: 5 },
    { theme: "oyun", title: "x".repeat(41) },
    { theme: "oyun", title: "a\nb" },
  ]) {
    expect(createPublic(spaces, "a", input, 1)).toBeUndefined();
  }
  const t = createPublic(spaces, "a", { theme: "oyun" }, 5)!;
  expect(t.capacity).toBe(6);
  expect(t.name).toBe("Oyun Masası");
});

test("command cooldowns are independent and enforced until the boundary", () => {
  const times = new Map<string, number>();
  for (const [key, delay] of [
    ["enter", 1000],
    ["peek", 500],
    ["saveTable", 500],
    ["createPublic", 5000],
    ["removeMember", 1000],
  ] as const) {
    expect(throttle(times, key, 0, delay)).toBe(true);
    expect(throttle(times, key, delay - 1, delay)).toBe(false);
    expect(throttle(times, key, delay, delay)).toBe(true);
  }
});

test("directory ranks present tables first, then recent activity, and hides blocked tables", () => {
  const { spaces, table } = setup();
  const offlineTable = createPublic(spaces, "b", { theme: "oyun" }, 11)!;
  const blockedTable = createPublic(spaces, "c", { theme: "oyun" }, 12)!;
  sit(spaces, table, "online", allow, 20);
  sit(spaces, offlineTable, "offline", allow, 30);
  sit(spaces, blockedTable, "blocked", allow, 40);
  const rows = directory(
    spaces,
    "visitor",
    (_, member) => member !== "blocked",
    (s) => s.members.filter((id) => id === "online"),
  );
  expect(rows.slice(0, 2).map((row) => row.id)).toEqual([table.id, offlineTable.id]);
  expect(rows.some((row) => row.id === blockedTable.id)).toBe(false);
});
