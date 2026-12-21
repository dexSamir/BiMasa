import type { Space } from "./publicTables";
import { games, type Room } from "./src/model";

export const continuationWindow = 10 * 60_000;

export function quickTable(room: Room, members: string[], now: number): Space {
  return {
    id: room.id,
    name: games[room.game].name + " Masası",
    theme: "oyun",
    visibility: "private",
    capacity: room.players.length > 6 ? 8 : 6,
    owner: "",
    members,
    lastActive: now,
    temporary: true,
    quick: { decisions: {} },
    activity: room,
    messages: room.messages,
    results: [],
    memory: [],
    pending: [],
    bans: [],
    savedBy: [],
  };
}

export function endActivity(s: Space, now: number, bots: number) {
  const room = s.activity!;
  if (room.config) s.lastGame = { game: room.game, config: room.config, bots };
  s.activity = undefined;
  s.lastActive = now;
  if (s.quick) s.quick.expires = now + continuationWindow;
}

// Keep choices private until everyone has answered or the window closes.
export function continuation(
  s: Space,
  now: number,
  allowed: (a: string, b: string) => boolean,
) {
  const vote = s.quick;
  if (!vote?.expires || s.activity) return;
  const expired = now >= vote.expires;
  if (!expired && s.members.some(id => vote.decisions[id] === undefined)) return;
  const members = s.members.filter(id => vote.decisions[id]);
  if (members.length >= 2 && members.every((id, i) =>
    members.slice(i + 1).every(other => allowed(id, other))
  )) return members;
  return expired ? [] : undefined;
}
