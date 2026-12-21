import { randomUUID } from "node:crypto";
import type { Prompt } from "./src/prompts";
import type { Config } from "./src/modes";
import { body, cleanText } from "./src/messages";
import { games, type Person, type Room } from "./src/model";
import {
  capacities,
  themes,
  themeKeys,
  type Theme,
  type Preview,
  type PublicSummary,
} from "./src/tableThemes";

export type Space = {
  id: string;
  visibility: "private" | "public";
  theme: Theme;
  capacity: 2 | 4 | 6 | 8;
  lastActive: number;
  temporary?: boolean;
  quick?: { expires?: number; decisions: Record<string, boolean> };
  lastGame?: { game: number; config: Config; bots: number };
  bans: string[];
  savedBy: string[];
  system?: boolean;
  name: string;
  owner: string;
  members: string[];
  pending: string[];
  duo?: boolean;
  when?: number;
  messages: Room["messages"];
  memory: string[];
  results: string[];
  prompt?: {
    id: string;
    card: Prompt;
    votes: Record<string, number>;
  };
  puzzle?: {
    id: string;
    number: number;
    shown: number;
    misses: number[];
    solved: boolean;
  };
  proposal?: {
    id: string;
    by: string;
    game: number;
    config: Config;
    expires: number;
    bots?: number;
    ready: string[];
  };
  activity?: Room;
};

export type TableReport = {
  id: string;
  entry?: string;
  reporter: string;
  target: string;
  table: string | null;
  time: number;
  reason: string;
};
type Directory = Map<string, Space>;
type Allowed = (a: string, b: string) => boolean;
export const emptyLifetime = 10 * 60_000;
const seedThemes: Theme[] = [
  "sohbet",
  "film-dizi",
  "muzik",
  "oyun",
  "kitap",
  "seyahat",
  "gece-sohbeti",
  "yeni-tanisanlar",
];

export function publicSpace(
  theme: Theme,
  name: string,
  now: number,
  owner?: string,
): Space {
  return {
    id: randomUUID(),
    name,
    theme,
    owner: owner ?? "system",
    visibility: "public",
    capacity: 6,
    lastActive: now,
    system: !owner,
    temporary: true,
    members: owner ? [owner] : [],
    pending: [],
    messages: [],
    results: [],
    memory: [],
    bans: [],
    savedBy: [],
  };
}

export function createPublic(
  spaces: Directory,
  id: string,
  input: unknown,
  now: number,
) {
  if (!input || typeof input !== "object") return;
  const {
    theme,
    capacity = 6,
    title,
  } = input as Partial<{ theme: Theme; capacity: 4 | 6 | 8; title: string }>;
  if (!theme || !themeKeys.includes(theme) || !capacities.includes(capacity))
    return;
  const name =
    title === undefined || title === ""
      ? themes[theme] + " Masası"
      : cleanText(title);
  if (!name || [...name].length > 40 || group(spaces, theme).length >= 5)
    return;
  const space = publicSpace(theme, name, now, id);
  space.capacity = capacity;
  spaces.set(space.id, space);
  return space;
}

function group(spaces: Directory, theme: Theme) {
  return [...spaces.values()].filter(
    (s) => s.visibility === "public" && s.theme === theme,
  );
}

export function seedTables(spaces: Directory, now: number) {
  for (const theme of seedThemes) {
    const id = "seed-" + theme;
    if (spaces.has(id)) continue;
    const s = publicSpace(theme, themes[theme] + " Masası", now);
    spaces.set(id, { ...s, id, temporary: false });
  }
}

export function expand(spaces: Directory, theme: Theme, now: number) {
  const tables = group(spaces, theme);
  if (
    !tables.length ||
    tables.length >= 5 ||
    tables.some((t) => t.members.length < t.capacity)
  )
    return;
  const title = themes[theme] + " Masası #";
  let n = 2;
  while (tables.some((t) => t.name === title + n)) n++;
  const s = publicSpace(theme, title + n, now);
  spaces.set(s.id, s);
  return s;
}

export function expireEmpty(spaces: Directory, now: number) {
  let changed = false;
  for (const [id, s] of spaces) {
    if (
      s.visibility === "public" &&
      s.temporary &&
      !s.members.length &&
      now - s.lastActive >= emptyLifetime
    ) {
      spaces.delete(id);
      changed = true;
    }
  }
  return changed;
}

export function canVisit(s: Space, id: string, allowed: Allowed) {
  return (
    s.visibility === "public" &&
    !s.bans.includes(id) &&
    s.members.every((member) => member === id || allowed(id, member))
  );
}

export function sit(
  spaces: Directory,
  s: Space,
  id: string,
  allowed: Allowed,
  now: number,
) {
  if (
    !canVisit(s, id, allowed) ||
    s.members.includes(id) ||
    s.members.length >= s.capacity
  )
    return false;
  if (!s.system && !s.members.length) s.owner = id;
  s.members.push(id);
  s.lastActive = now;
  if (s.members.length === s.capacity) expand(spaces, s.theme, now);
  return true;
}

export function depart(s: Space, id: string, now: number) {
  s.members = s.members.filter((member) => member !== id);
  s.lastActive = now;
  if (!s.system && s.owner === id) s.owner = s.members[0] ?? "";
  if (!s.members.length) {
    s.prompt = undefined;
    s.puzzle = undefined;
    s.proposal = undefined;
  }
}

export function ban(s: Space, by: string, target: string) {
  if (
    s.visibility !== "public" ||
    s.system ||
    s.owner !== by ||
    target === by ||
    !s.members.includes(target)
  )
    return false;
  s.bans.push(target);
  s.savedBy = s.savedBy.filter((id) => id !== target);
  return true;
}

export function peek(
  s: Space | undefined,
  id: string,
  allowed: Allowed,
  person: (id: string) => Person,
  quiet: boolean,
): Preview | null {
  if (!s || !canVisit(s, id, allowed)) return null;
  return {
    members: s.members.map((member) => {
      const { name, avatar } = person(member);
      return { name, avatar };
    }),
    messages: quiet
      ? []
      : s.messages
          .filter((m) => allowed(id, m.from))
          .slice(-5)
          .map((m) => ({ name: person(m.from).name, text: body(m) })),
  };
}

export function directory(
  spaces: Directory,
  id: string,
  allowed: Allowed,
  present: (s: Space) => string[],
): PublicSummary[] {
  return [...spaces.values()]
    .filter((s) => canVisit(s, id, allowed))
    .map((s) => {
      const a = s.activity,
        q = s.proposal;
      return {
        id: s.id,
        name: s.name,
        theme: s.theme,
        members: s.members.length,
        present: present(s).length,
        capacity: s.capacity,
        lastActive: s.lastActive,
        saved: s.savedBy.includes(id),
        joinable: !s.members.includes(id) && s.members.length < s.capacity,
        activity: a
          ? games[a.game].name +
            " oynanıyor · " +
            a.players.length +
            "/" +
            a.players.length
          : q
            ? games[q.game].name +
              " önerisi · " +
              q.ready.length +
              "/" +
              q.config.count
            : "Sohbet",
      };
    })
    .sort(
      (a, b) =>
        Number(!!b.present) - Number(!!a.present) ||
        b.lastActive - a.lastActive ||
        a.name.localeCompare(b.name, "tr"),
    );
}

export function throttle(
  times: Map<string, number>,
  key: string,
  now: number,
  delay: number,
) {
  if (now - (times.get(key) ?? -Infinity) < delay) return false;
  times.set(key, now);
  return true;
}
