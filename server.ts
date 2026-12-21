import { reportable, watch } from "./spectator";
import { continuation, endActivity, quickTable } from "./quickTable";
import { summary } from "./src/metrics";
import {journey} from "./src/atlas/journey";
import { cleanText, limit, emoji, type Payload } from "./src/messages";
import { createServer } from "node:http";
import type { Living } from "./src/living";
import {
  type Space, type TableReport, ban, createPublic, depart, directory,
  expireEmpty, peek, seedTables, sit, throttle,
} from "./publicTables";
import { capacities, themeKeys, themes, type Theme } from "./src/tableThemes";
import { prompts, nextPrompt } from "./src/prompts";
import { loadSnapshot, storageVersion, writeSnapshot } from "./snapshot";
import { existsSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { Server, type Socket } from "socket.io";
import {
  games,
  chatAllowed,
  mafiaMuted,
  bios,
  names,
  phrases,
  blank,
  type Person,
  type Room,
  type Social,
  type View,
  type Table,
} from "./src/model";
import { configFor, specFor, type Config } from "./src/modes";
import { Match } from "./engine";
import { indicator, physical } from "./src/original/numbers";
const production = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
const qa = process.env.FAMILY_QA === "1";
const port = production ? Number(process.env.PORT ?? 10000) : qa ? Number(process.env.BM_TEST_PORT ?? 4292) : 4292;
const host = production
  ? process.env.RENDER_EXTERNAL_HOSTNAME
  : `127.0.0.1:${port}`;
if (
  production &&
  (!host ||
    !/^[a-z0-9-]+\.onrender\.com$/.test(host) ||
    process.env.FAMILY_QA === "1" ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535)
) {
  throw Error("Invalid Render hostname, QA mode or port");
}
const origin = (production ? "https://" : "http://") + host;
const socketCookie = "__Host-bimasa-test=" + randomUUID();
const cookieFlags = "; Path=/; Secure; HttpOnly; SameSite=Strict";
const app = createServer(async (req, res) => {
  if (production && req.url === "/api/ready" && (req.method === "GET" || req.method === "HEAD")) {
    res.writeHead(existsSync("dist/index.html") ? 200 : 503, {
      "Cache-Control": "no-store",
    }).end();
    return;
  }
  const path = req.url === "/" ? "/index.html" : req.url || "";
  if (
    req.headers.host !== host ||
    !/^\/(theme\.js|favicon\.svg|index\.html|assets\/[\w.-]+|atlas\/[a-z]{2}\.png)$/.test(path)
  ) {
    res.writeHead(404).end();
    return;
  }
  if (production && path === "/index.html") {
    res.setHeader("Set-Cookie", socketCookie + cookieFlags);
  }
  if (qa) res.setHeader("X-BiMasa-Fixture", "isolated");
  const types: Record<string, string> = {
    ".js": "text/javascript",
    ".webp": "image/webp",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".css": "text/css",
    ".html": "text/html",
    ".woff2": "font/woff2",
  };
  try {
    const file = await readFile("dist" + path);
    res
      .writeHead(200, {
        "Content-Type": types[extname(path)],
        "Content-Security-Policy":
          "default-src 'self'; connect-src 'self' " +
          (production ? "wss://" : "ws://") +
          host +
          "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'",
        "Cache-Control":
          !production && path.startsWith("/assets/")
            ? "max-age=31536000, immutable"
            : "no-store",
      })
      .end(file);
  } catch {
    res.writeHead(404).end();
  }
});
const io = new Server(app, {
  serveClient: false,
  ...(production ? { transports: ["websocket" as const] } : {}),
  maxHttpBufferSize: 52_000,
  allowRequest: (req, cb) =>
    cb(
      null,
      req.headers.host === host &&
        req.headers.origin === origin &&
        (!production ||
          !!req.headers.cookie?.split(/;\s*/).includes(socketCookie)),
    ),
});
type Player = {
  info: Person;
  data: Social;
  links?: Set<Socket>;
  socket?: Socket;
  room?: Room;
  last: number;
  space?: Space;
  proposed?: number;
  tableTimes?: Map<string, number>;
  prompted?: number;
  puzzleStarted?: number;
};
const users = new Map<string, Player>(),
  sessions = new Map<string, string>(),
  rooms = new Set<Room>(),
  invites = new Map<Room, Set<string>>();
const puzzles = [
  {
    clues: [
      "Hareket edince iz bırakmam.",
      "Güneşle boyum değişir.",
      "Işığı kesince ortaya çıkarım.",
    ],
    options: ["Rüzgâr", "Gölge", "Yankı"],
    answer: 1,
  },
  {
    clues: [
      "Bir yolculuktan doğarım.",
      "Duyduğumu sana geri veririm.",
      "Dağlarda sesim daha belirgindir.",
    ],
    options: ["Yankı", "Pusula", "Dalga"],
    answer: 0,
  },
  {
    clues: [
      "Gece de çalışırım.",
      "Dönsem bile yönümü bulurum.",
      "İğnem kuzeyi gösterir.",
    ],
    options: ["Saat", "Teleskop", "Pusula"],
    answer: 2,
  },
  {
    clues: [
      "Birden çok rengim var.",
      "Beni görebilmek için arkana güneşi al.",
      "Yağmurun ardından gökyüzünde bir yay çizerim.",
    ],
    options: ["Gökkuşağı", "Uçurtma", "Kutup ışığı"],
    answer: 0,
  },
];
const spaces = new Map<string, Space>();
const acceptedProposal = new WeakMap<Room, string>();
const tableReports: TableReport[] = [];
function permit(p: Player, name: string, ms: number) {
  return throttle(p.tableTimes ??= new Map(), name, Date.now(), ms);
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const file = production
  ? process.env.BIMASA_SNAPSHOT_PATH || ".family-render.json"
  : qa
    ? process.env.BM_TEST_FILE
    : ".family31.json";
if (file && existsSync(file)) {
  const state = loadSnapshot(file);
  if (state) {
    for (const p of state.users) users.set(p.info.id, p);
    for (const [k, v] of state.keys) sessions.set(k, v);
    for (const report of state.tableReports) tableReports.push(report);
    for (const s of state.spaces) {
      spaces.set(s.id, s);
      if (s.visibility === "public") {
        for (const id of s.members) {
          const p = users.get(id)!;
          p.space = s;
          // Give sessions present at shutdown the normal reconnect window.
          setTimeout(() => {
            if (p.space === s && !p.socket && p.last === 0) {
              removeMember(s, id);
              save();
              broadcast();
            }
          }, 60000).unref();
        }
      }
    }
  }
}
seedTables(spaces, Date.now());
expireEmpty(spaces, Date.now());
setInterval(() => {
  let changed = expireEmpty(spaces, Date.now());
  for (const s of spaces.values())
    if (s.quick && settle(s)) changed = true;
  if (changed) {
    save();
    broadcast();
  }
}, 1000).unref();
function save() {
  if (!file) return;
  const snapshot = {
    version: storageVersion,
    tableReports,
    until: Date.now() + 7 * 86400000,
    keys: [...sessions],
    users: [...users.values()].map(({ info, data }) => ({
      info: { ...info, online: false },
      data: { ...data, mail: [], history: data.history.slice(0, 50) },
      last: 0,
    })),
    spaces: [...spaces.values()].filter(s => !s.quick).map(
      ({ lastGame, activity, proposal, prompt, puzzle, messages, ...s }) => ({
        ...s,
        messages: [],
      }),
    ),
  };
  writeSnapshot(file, snapshot);
}
const present = (s: Space) =>
  s.members.filter((i) => user(i).space === s && user(i).info.online);
const eligible = (s: Space, i: string) =>
  s.pending.includes(i) &&
  user(i).data.friends.includes(s.owner) &&
  s.members.every((j) => allowed(i, j));
function describe(s: Space, i: string) {
  const g = s.activity?.game ?? s.proposal?.game;
  const invited = !s.members.includes(i);
  return {
    id: s.id,
    name: s.name,
    visibility: s.visibility,
    theme: s.theme,
    capacity: s.capacity,
    saved: s.savedBy.includes(i),
    duo: s.duo,
    partner: s.duo && i === s.owner ? s.pending[0] : undefined,
    when: s.when,
    promptText: user(i).data.quiet ? undefined : s.prompt?.card.text,
    names: invited
      ? [user(s.owner).info.name]
      : s.members.map((j) => user(j).info.name),
    invited,
    members: invited ? [s.owner] : s.members,
    present: invited ? [] : present(s),
    status: invited
      ? "Davet"
      : g === undefined
        ? "Sohbet"
        : games[g].name + (s.proposal ? " önerisi" : ""),
  };
}
function projection(s: Space, p: Player): Living {
  const i = p.info.id,
    prompt = s.prompt,
    a = s.activity,
    q = s.proposal,
    match = a && matches.get(a);
  const publicChat = s.visibility === "public";
  const messages = p.data.quiet ? [] : publicChat
    ? s.messages.filter(m => allowed(i, m.from)) : s.messages;
  const puzzle = s.puzzle,
    entry = puzzle && puzzles[puzzle.number];
  return {
    ...describe(s, i),
    continuation: s.quick && { expires: s.quick.expires, mine: s.quick.decisions[i] },
    repeatable: !!s.lastGame,
    pending: s.owner === i ? s.pending : [],
    owner: s.owner,
    memory: s.memory,
    results: s.results,
    messages,
    authors: publicChat ? Object.fromEntries([...new Set(messages.map(m=>m.from))]
      .filter(id=>!s.members.includes(id)).map(id=>{
        const {name,avatar} = user(id).info;
        return [id,{name,avatar}];
      })) : undefined,
    prompt: prompt && !p.data.quiet ? {
      id: prompt.id,
      card: prompt.card,
      mine: prompt.votes[i],
      counts: (prompt.card.choices ?? []).map((_, n) =>
        Object.values(prompt.votes).filter(v => v === n).length),
    } : undefined,
    puzzle: puzzle && entry && !p.data.quiet ? {
      id: puzzle.id,
      clues: entry.clues.slice(0, puzzle.shown),
      options: entry.options,
      misses: puzzle.misses,
      solved: puzzle.solved ? entry.options[entry.answer] : undefined,
    } : undefined,
    proposal: q && { ...q, ready: q.ready.length, mine: q.ready.includes(i) },
    playing: a && {
      names: a.players.map(playerName),
      round: match?.b.roundNumber ?? a.round,
      match: a.id,
      attempt: a.round,
      view: match && !a.players.includes(i) ? watch(match) : undefined,
    },
  };
}
function refresh(s: Space) {
  for (const i of s.members) if (user(i).space === s) sync(user(i));
}
function settle(s: Space) {
  const keep = continuation(s, Date.now(), allowed);
  if (!keep) return false;
  for (const id of [...s.members])
    if (!keep.includes(id)) removeMember(s, id);
  if (keep.length) {
    delete s.quick;
    delete s.temporary;
    s.owner = keep[0];
  }
  return true;
}

function finish(s: Space, result: string) {
  const a = s.activity!;
  s.results = [games[a.game].name + " · " + result, ...s.results].slice(0, 5);
  for (const i of a.players) if (!robot(i)) user(i).room = undefined;
  rooms.delete(a);
  invites.delete(a);
  endActivity(s, Date.now(), a.players.filter(robot).length);
  save();
  broadcast();
}
function withdraw(p: Player) {
  const s = p.space;
  if (!s) return;
  const q = s.proposal;
  if (q?.by === p.info.id) s.proposal = undefined;
  else if (q) q.ready = q.ready.filter((i) => i !== p.info.id);
}
function removeMember(s: Space, i: string) {
  const p = user(i);
  if (p.space === s) {
    leave(p);
    withdraw(p);
    p.space = undefined;
  }
  if (s.prompt) delete s.prompt.votes[i];
  if (s.visibility === "public") {
    depart(s, i, Date.now());
    return;
  }
  s.members = s.members.filter((j) => j !== i);
  if (!s.quick) s.results = [];
  s.messages = s.messages.filter((m) => m.from !== i);
  for (const m of s.messages) delete m.reactions[i];
  if (s.duo) {
    for (const j of s.members)
      if (user(j).space === s) user(j).space = undefined;
    spaces.delete(s.id);
  } else if (!s.members.length) spaces.delete(s.id);
  else if (s.owner === i) {
    s.owner = s.members[0];
    s.pending = [];
  }
}
function doublyLinked(i: string, j: string) {
  return (
    user(i).data.friends.includes(j) &&
    user(j).data.friends.includes(i) &&
    allowed(i, j)
  );
}
function social(p: Player, cmd: string, x: any, y: any, z: any) {
  const i = p.info.id,
    s = p.space,
    now = Date.now();
  if (!s) {
    if (p.room) return false;
    if (cmd === "createPublic") {
      if (!permit(p, "createPublic", 5000) ||
          [...spaces.values()].filter(t => t.owner === i).length >= 10) return false;
      const created = createPublic(spaces, i, x, now);
      if (!created) return false;
      p.space = created;
      save();
      broadcast();
      return true;
    }
    if (cmd === "meet") {
      if (!doublyLinked(i, x) || p.data.quiet || user(x).data.quiet)
        return false;
      const incoming = [...spaces.values()].find(
        (t) => t.duo && t.owner === x && eligible(t, i),
      );
      if (incoming) {
        incoming.pending = [];
        incoming.members.push(i);
        p.space = incoming;
        save();
        broadcast();
        return true;
      }
      const pair = [...spaces.values()].find(
        (t) =>
          t.duo &&
          t.members.includes(i) &&
          (t.members.includes(x) || t.pending.includes(x)),
      );
      if (pair) {
        p.space = pair;
        broadcast();
        return true;
      }
      z = { guest: x };
      x =
        p.info.name.split(" ")[0] +
        " ve " +
        user(z.guest).info.name.split(" ")[0];
      y = null;
    }
    if (cmd === "create" || cmd === "meet") {
      const duo = cmd === "meet";
      const theme: Theme = duo ? "sohbet" : z?.theme ?? "sohbet";
      const seats = duo ? 2 : z?.capacity ?? 6;
      if (!themeKeys.includes(theme) || (!duo && !capacities.includes(seats))) return false;
      const name = x === "" ? themes[theme] + " Masası" : cleanText(x);
      if (
        !name ||
        [...name].length > 40 ||
        [...spaces.values()].filter((t) => t.owner === i).length >= 10
      )
        return false;
      if (
        y != null &&
        (!Number.isSafeInteger(y) || y <= now || y > now + 365 * 86400000)
      )
        return false;
      const t: Space = {
        id: randomUUID(),
        name,
        when: y,
        owner: i,
        members: [i],
        visibility: "private", theme, capacity: seats,
        lastActive: now, bans: [], savedBy: [],
        pending: duo ? [z.guest] : [],
        duo,

        messages: [],
        results: [],
        memory: [],
      };
      spaces.set(t.id, t);
      p.space = t;
    } else {
      const t = spaces.get(x);
      if (!t || t.quick) return false;
      if (cmd === "ignore" && t.pending.includes(i)) {
        t.pending = t.pending.filter((j) => j !== i);
        if (t.duo && cmd === "ignore") removeMember(t, t.owner);
      } else if (cmd === "enter") {
        if (t.visibility === "public") {
          if (!permit(p, "enter", 1000) || !sit(spaces, t, i, allowed, now)) return false;
        } else if (!t.members.includes(i)) {
          if (!eligible(t, i) || t.members.length >= t.capacity) return false;
          t.pending = t.pending.filter((j) => j !== i);
          t.members.push(i);
          if (t.members.length === t.capacity) t.pending = [];
        }
        p.space = t;
      } else return false;
    }
  } else {
    if (x !== s.id) return false;
    const q = s.proposal;
    // A retry from the final seat can arrive just after the match starts.
    if (cmd === "yes" && typeof y === "string" && p.room &&
        acceptedProposal.get(p.room) === y) return true;
    if (s.quick?.expires && now >= s.quick.expires) return false;
    if (cmd === "continueTable" && s.quick?.expires && typeof y === "boolean" &&
        permit(p, "continueTable", 500)) {
      s.quick.decisions[i] = y;
      settle(s);
    } else if (cmd === "removeMember" && permit(p, "removeMember", 1000) && ban(s, i, y)) {
      removeMember(s, y);
      for (const link of user(y).links ?? []) link.emit("notice", "Masa sahibi seni masadan çıkardı.");
    } else if (cmd === "back" && (s.quick || s.visibility === "public")) {
      removeMember(s, i);
    } else if (cmd === "back") {
      leave(p);
      withdraw(p);
      p.space = undefined;
    } else if (cmd === "forget") removeMember(s, i);
    else if (cmd === "delete" && s.visibility === "private" && s.owner === i) {
      for (const j of [...s.members]) removeMember(s, j);
    } else if (
      cmd === "offer" && s.visibility === "private" &&
      !s.duo &&
      s.owner === i &&
      p.data.friends.includes(y) &&
      !s.members.includes(y) &&
      s.members.length < s.capacity &&
      !s.pending.includes(y) &&
      s.members.every((j) => allowed(j, y))
    )
      s.pending.push(y);
    else if (
      cmd === "suggest" &&
      !q &&
      !s.activity &&
      (valid(y, games.length) || (y === "repeat" && s.lastGame)) &&
      now - (p.proposed ?? 0) >= 5000
    ) {
      const repeat = y === "repeat" ? s.lastGame : undefined;
      const game = repeat?.game ?? y;
      const config = repeat?.config ?? configFor(game, z);
      if (!config || config.count > s.capacity) return false;
      p.proposed = now;
      const id = randomUUID();
      s.proposal = {
        id,
        by: i,
        game,
        bots: repeat?.bots,
        config,
        expires: now + 90000,
        ready: [],
      };
      setTimeout(() => {
        if (s.proposal?.id === id) {
          s.proposal = undefined;
          for (const j of present(s))
            user(j).socket?.emit("notice", "Önerinin süresi doldu.");
          broadcast();
        }
      }, 90000).unref();
    } else if (q && q.id === y && now < q.expires) {
      if (cmd === "cancel" && q.by === i) s.proposal = undefined;
      else if (cmd === "pass") q.ready = q.ready.filter((j) => j !== i);
      else if (cmd === "yes") {
        if (q.ready.includes(i)) return true;
        q.ready.push(i);
        if (q.ready.length + (q.bots ?? 0) === q.config.count) {
          const [first, ...rest] = q.ready;
          start(user(first), q.game, "private", q.config);
          const a = (s.activity = user(first).room!);
          for (const j of rest) join(user(j), a);
          for (const b of bots.slice(0, q.bots ?? 0)) a.players.push(b.id);
          a.ready = [...a.players];
          acceptedProposal.set(a, q.id);
          if (s.quick) delete s.quick.expires;
          s.proposal = undefined;
          const m = new Match(a.game, a.config);
          matches.set(a, m);
          scheduleTick(a, m);
        }
      } else return false;
    } else if (!p.data.quiet && (cmd === "prompt" || cmd === "nextPrompt")) {
      if (now - (p.prompted ?? 0) <= 2000) return false;
      const card = cmd === "prompt"
        ? prompts.find(item => item.id === y)
        : s.prompt && s.prompt.id === y ? nextPrompt(s.prompt.card) : undefined;
      if (!card) return false;
      p.prompted = now;
      s.prompt = { id: randomUUID(), card, votes: {} };
    } else if (!p.data.quiet && cmd === "puzzle" && !s.puzzle) {
      if (now - (p.puzzleStarted ?? 0) <= 2000) return false;
      p.puzzleStarted = now;
      s.puzzle = {
        id: randomUUID(),
        number: Math.floor(Math.random() * puzzles.length),
        shown: 1,
        misses: [],
        solved: false,
      };
    } else if (!p.data.quiet && s.puzzle && s.puzzle.id === y) {
      const puzzle = s.puzzle;
      if (cmd === "closePuzzle") s.puzzle = undefined;
      else if (!puzzle.solved && cmd === "hint" && z === puzzle.shown && z < 3)
        puzzle.shown++;
      else if (!puzzle.solved && cmd === "guess" && valid(z, 3) &&
               !puzzle.misses.includes(z)) {
        if (puzzles[puzzle.number].answer === z) puzzle.solved = true;
        else {
          puzzle.misses.push(z);
          puzzle.shown = Math.min(3, puzzle.shown + 1);
        }
      } else return false;
    } else if (!p.data.quiet && s.prompt && s.prompt.id === y) {
      const { card, votes } = s.prompt;
      if (cmd === "vote" && valid(z, card.choices?.length ?? 0)) votes[i] = z;
      else if (cmd === "pin" && !s.memory.includes(card.text)) s.memory.push(card.text);
      else if (cmd === "close") s.prompt = undefined;
      else return false;
    } else if (cmd === "unpin" && s.memory.includes(y))
      s.memory = s.memory.filter((n) => n !== y);
    else return false;
  }
  if (s?.visibility === "public") s.lastActive = now;
  if (s && ["vote", "guess", "hint", "pass"].includes(cmd)) {
    if (s.visibility === "public") broadcast();
    else refresh(s);
    return true;
  }
  if (!["prompt", "nextPrompt", "puzzle", "closePuzzle", "close", "suggest", "cancel", "yes"].includes(cmd)) save();
  broadcast();
  return true;
}

const inviteTokens = new WeakMap<Room, string>();
const bot: Person = {
  id: "bot",
  name: "Pati · Bot",
  online: true,
  bio: 0,
  avatar: 3,
};
const bots = [
  bot,
  { ...bot, id: "bot2", name: "Boncuk · Bot", avatar: 1 },
  { ...bot, id: "bot3", name: "Fıstık · Bot", avatar: 2 },
  ...["Ada", "Deniz", "Mavi", "Limon", "Pati", "Nane"].map((name, i) => ({
    ...bot,
    name: name + " · Bot",
    avatar: (i + 3) % 5,
    id: "bot" + (i + 4),
  })),
];
const robot = (id: string) => bots.some((b) => b.id === id);
const playerName = (id: string) => bots.find(b => b.id === id)?.name ?? user(id).info.name;
const matches = new WeakMap<Room, Match>();
const capacity = (r: Room) => r.config?.count ?? games[r.game].count;
const full = (r: Room) => r.players.length === capacity(r);
const connected = (r: Room) =>
  r.players.every((id) => robot(id) || user(id).info.online);
const user = (id: string) => users.get(id)!;
function allowed(a: string, b: string) {
  return robot(b) || !user(a).data.blocked.includes(b) && !user(b).data.blocked.includes(a);
}
function visible(a: string, b: string) {
  const p = user(b);
  return (
    a === b ||
    (allowed(a, b) &&
      (!p.data.hidden ||
        (p.room?.mode === "open" && !full(p.room) && p.room.host === b) ||
        p.data.friends.includes(a) ||
        user(a).space?.members.includes(b) ||
        p.room?.players.includes(a) ||
        p.data.following.includes(a) ||
        user(a).data.following.includes(b) ||
        user(a).data.requests.includes(b)))
  );
}
function table({ game, host, mode, id, players, teams, config }: Room): Table {
  return { game, host, mode, id, teams, config, seats: players.length };
}
function available(r: Room, id: string, token?: unknown) {
  return (
    !full(r) &&
    !r.players.includes(id) &&
    connected(r) &&
    r.players.every((x) => allowed(id, x)) &&
    (r.mode === "open" || (!r.config?.linkOnly && invites.get(r)?.has(id)) || (typeof token === "string" && inviteTokens.get(r) === token))
  );
}
function publicStats(history: Social["history"]) {
  const { count, rate, favorite, byGame } = summary(history);
  return {
    count, rate, favorite: favorite?.name,
    results: byGame.filter(game => game.count).map(({name, wins, count}) => ({name, wins, count})),
  };
}
function sync(p: Player) {
  if (!p.socket) return;
  const me = p.info,
    id = me.id;
  const people = [...users.values()]
    .filter((q) => visible(id, q.info.id))
    .map((q) => ({
      ...q.info,
      discoverable: !q.data.hidden,
      stats:
        p.room?.players.includes(q.info.id)
          ? publicStats(q.data.history)
          : undefined,
      game:
        q.data.friends.includes(id) && q.room?.mode === "open"
          ? q.room.game
          : undefined,
    }));
  const open = [...rooms].filter((r) => available(r, id));
  const view: View = {
    ...p.data,
    protocol: 31,
    followers: people.filter(q => user(q.id).data.following.includes(id)).map(q => q.id),
    onlineCount: [...users.values()].filter(
      (u) => u.links?.size && !robot(u.info.id),
    ).length,
    spaces: [...spaces.values()]
      .filter((s) => !s.quick && s.visibility === "private" && (s.members.includes(id) || eligible(s, id)))
      .map((s) => describe(s, id)),
    live: p.space && projection(p.space, p),
    mail: p.data.quiet ? [] : p.data.mail,
    me,
    people,
    sent: people
      .filter((q) => user(q.id).data.requests.includes(id))
      .map((q) => q.id),
    room: p.room && {
      ...p.room,
      inviteToken: p.room.host === id && !full(p.room) ? inviteTokens.get(p.room) : undefined,
      messages: p.data.quiet ? [] : p.room.mode === "quick" && p.space ? p.space.messages : p.room.messages,
      board: matches.get(p.room)?.view(p.room.players.indexOf(id)) ?? blank(),
    },
    tables: directory(spaces, id, allowed, present),
    gameRooms: open.filter((r) => r.mode === "open").map(table),
    invites: open.filter((r) => invites.get(r)?.has(id)).map(table),
  };
  if (p.room)
    view.people.push(...bots.filter((b) => p.room!.players.includes(b.id)));
  for (const client of p.links ?? []) client.emit("view", view);
}
function broadcast() {
  for (const p of users.values()) sync(p);
}
function local(r: Room) {
  for (const id of r.players) if (!robot(id)) sync(user(id));
}
function leave(p: Player, disconnected = false) {
  const r = p.room;
  if (!r) return;
  if (p.space?.activity === r)
    return finish(p.space, r.winner ? "Tamamlandı" : "Etkinlik sona erdi");
  for (const id of r.players)
    if (!robot(id)) {
      const q = user(id);
      q.room = undefined;
      if (q !== p)
        q.socket?.emit(
          "notice",
          r.winner
            ? "Diğer oyuncu ayrıldı."
            : r.ready.length === capacity(r)
              ? disconnected
                ? "Bağlantı sona erdi. Maç sayılmadı."
                : "Oyuncu ayrıldı. Maç sayılmadı."
              : "Eşleşme iptal edildi.",
        );
    }
  rooms.delete(r);
  invites.delete(r);
}
function join(p: Player, r: Room) {
  r.players.push(p.info.id);
  p.room = r;
  invites.get(r)?.delete(p.info.id);
  if (full(r)) invites.get(r)?.clear();
  r.notice = "";
}
function start(p: Player, game: number, mode: Table["mode"], config: Config) {
  const host = p.info.id;
  const match = [...rooms].find(
    (r) =>
      mode === "quick" &&
      r.mode === "quick" &&
      r.game === game &&
      JSON.stringify(r.config) === JSON.stringify(config) &&
      !full(r) &&
      connected(r) &&
      r.players.every((x) => allowed(host, x)),
  );
  if (match) {
    join(p, match);
    return;
  }
  const r: Room = {
    board: blank(),
    winner: false,
    seats: 1,
    config,
    teams: specFor(config).teams,
    game,
    mode,
    host,
    id: randomUUID(),
    players: [host],
    messages: [],
    ready: [],
    notice: "",
    round: 1,
    replay: [],
  };
  if (mode === "bot") {
    for (const b of bots.slice(0, capacity(r) - 1)) {
      r.players.push(b.id);
      r.ready.push(b.id);
    }
  }
  if (mode === "private" || mode === "open") inviteTokens.set(r, randomUUID());
  rooms.add(r);
  p.room = r;
  invites.set(r, new Set());
}
function update(r: Room, m: Match, previousStep?: number) {
  if (m.finished && !r.winner) {
    r.winner = true;
    const date = Date.now(),
      { winners, scores, revision } = m.b;
    r.players.forEach((id, i) => {
      if (robot(id)) return;
      user(id).data.history.unshift({
        game: r.game,
        date,
        seconds: Math.round((date - m.started) / 1000),
        score:
          r.config?.id === "chain"
            ? m.chains.filter((c) => c.every((entry) => !entry.fallback))
                .length + " hikâye"
            : r.game === 1
              ? scores[i] + " puan · " + m.b.roundNumber + " el"
              : m.atlas ? "$" + scores[i] : m.mafia ? m.mafia.day + " tur" : scores[i] + " puan",
        result:
          r.config?.id === "chain"
            ? "Tamamlandı"
            : !winners.length
              ? "Beraberlik"
              : winners.includes(i)
                ? "Galibiyet"
                : "Yenilgi",
      });
    });
    const space = user(r.host).space;
    if (space?.activity === r) {
      const result =
        r.config?.id === "chain"
          ? "Hikâye tamamlandı"
          : winners.length
            ? "Kazanan · " +
              winners.map((n) => playerName(r.players[n])).join(", ")
            : "Beraberlik";
      setTimeout(
        () => {
          if (space.activity === r) finish(space, result);
        },
        r.game === 3 ? 12000 : 4000,
      ).unref();
    }
  }
  local(r);
  // Do not signal individual night choices or private chain submissions to spectators.
  if (previousStep === m.b.step && (m.mafia || m.drawing?.rule === "cizgi-1")) return;
  const table = user(r.host).space;
  if (table?.activity === r)
    for (const i of present(table)) if (!r.players.includes(i)) sync(user(i));
}
function botDelay(r: Room) {
  const v=matches.get(r)?.atlas?.v;
  if(v?.path.length)return journey(v).duration+550;
  return r.game === 0 ? 1600 : 1000;
}
function scheduleTick(r: Room, m: Match) {
  const remaining = m.b.deadline ? m.b.deadline - Date.now() : Infinity;
  setTimeout(() => tick(r, m), Math.min(botDelay(r), Math.max(0, remaining))).unref();
}
function tick(r: Room, m: Match) {
  if (!rooms.has(r) || matches.get(r) !== m || m.finished) return;
  const b = m.b;
  if (b.deadline && Date.now() >= b.deadline) {
    m.advance();
    update(r, m);
  } else if (!b.between && r.players.some(robot) && connected(r)) {
    // A human move can land just before a scheduled tick.
    const wait = b.deadline - b.duration + botDelay(r) - Date.now();
    if (wait > 0) {
      setTimeout(() => tick(r, m), wait).unref();
      return;
    }
    const pending=m.atlas?.v.trades.find(t=>robot(r.players[t.deal.to]));
    if(pending&&m.atlas&&!["auction","debt"].includes(m.atlas.v.phase)){
      if(m.act(pending.deal.to,{kind:"atlas",step:b.step,revision:b.revision,atlas:m.atlas.botReply(pending)}))update(r,m);
      scheduleTick(r,m);
      return;
    }
    const seat =
      r.game < 2
        ? b.turn
        : b.done.findIndex((done, i) => robot(r.players[i]) && !done);
    const previousStep = b.step;
    if (seat >= 0 && robot(r.players[seat]) && m.auto(seat)) update(r, m, previousStep);
  }
  if (!m.finished) scheduleTick(r, m);
}
function unlink(a: string, b: string) {
  for (const [id, target] of [
    [a, b],
    [b, a],
  ]) {
    const p = user(id),
      d = p.data;
    d.friends = d.friends.filter((x) => x !== target);
    d.requests = d.requests.filter((x) => x !== target);
    if (!d.following.includes(target) || !user(target).data.following.includes(id))
      d.mail = d.mail.filter((x) => x.from !== target && x.to !== target);
    if (p.room) invites.get(p.room)?.delete(target);
    for (const s of spaces.values())
      if (
        s.duo &&
        s.members.includes(id) &&
        (s.members.includes(target) || s.pending.includes(target))
      )
        removeMember(s, id);
      else if (s.owner === id)
        s.pending = s.pending.filter((j) => j !== target);
  }
}
const valid = (n: unknown, len: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n < len;
io.on("connection", (socket) => {
  const key = socket.handshake.auth.key;
  let p = user(sessions.get(typeof key === "string" ? digest(key) : "") ?? "");
  // Do not replace an existing pilot credential during in-memory QA.
  if (qa && key && !p) {
    socket.disconnect(true);
    return;
  }
  if (!p) {
    const id = randomUUID(),
      token = randomUUID();
    p = {
      info: {
        id,
        name: names[users.size % 8] + " " + (users.size + 1),
        avatar: users.size % 5,
        bio: 0,
        online: false,
      },
      data: {
        friends: [],
        following: [],
        requests: [],
        blocked: [],
        history: [],
        hidden: true,
        quiet: false,
        mail: [],
      },
      last: 0,
    };
    users.set(id, p);
    sessions.set(digest(token), id);
    save();
    socket.emit("key", token);
  }
  if (p.data.adultDeclared === true) return activateGuest(socket, p);
  const guest = p;
  socket.emit("ageRequired", { fixture: qa });
  socket.on("declareAdult", (answer) => {
    if (answer !== true || !socket.connected) return;
    socket.removeAllListeners("declareAdult");
    guest.data.adultDeclared = true;
    save();
    activateGuest(socket, guest);
  });
});

function activateGuest(socket: Socket, p: Player) {
  p.info.online = true;
  (p.links ??= new Set()).add(socket);
  p.socket = socket;
  broadcast();
  const { info, data: d } = p,
    id = info.id;
  const fail = () => socket.emit("notice", "Bu işlem şu anda yapılamıyor.");
  function message(x: Payload) {
    if (!x || typeof x !== "object" || d.quiet || !p.links?.has(socket))
      return false;
    const r = p.space ?? p.room,
      now = Date.now();
    const peer = x.to && users.get(x.to);
    if (peer) {
      if (
        x.room !== undefined ||
        !(doublyLinked(id, peer.info.id) ||
          (d.following.includes(peer.info.id) && peer.data.following.includes(id))) ||
        peer.data.quiet ||
        !allowed(id, peer.info.id)
      )
        return false;
    } else if (
      x.to !== undefined ||
      !r ||
      r.id !== x.room ||
      !("members" in r
        ? r.members.includes(id)
        : r.players.includes(id) && chatAllowed(r, d.quiet))
    )
      return false;
    if(!peer && p.room && mafiaMuted(matches.get(p.room)?.mafia, p.room.players.indexOf(id), !!p.space))return false;
    const history = peer
      ? d.mail.filter((m) => m.from === x.to || m.to === x.to)
      : r!.messages;
    const ref = (key: string) =>
      history.find(
        (m) => m.id === key && (!peer || peer.data.mail.includes(m)),
      );
    if (x.icon !== undefined && !emoji.includes(x.icon)) return false;
    const text = cleanText(x.text);
    if (
      x.text !== undefined &&
      (!text ||
        x.react !== undefined ||
        x.index !== undefined ||
        [...text].length + (x.icon ? 1 + [...x.icon].length : 0) > limit)
    )
      return false;
    if (x.react !== undefined) {
      const m = ref(x.react);
      if (
        !m ||
        x.reply !== undefined ||
        x.index !== undefined ||
        m.reactions[id] === x.icon ||
        now - lastReaction < 250
      )
        return false;
      if (x.icon) m.reactions[id] = x.icon;
      else delete m.reactions[id];
      lastReaction = now;
    } else {
      const index = x.index ?? -1;
      if (
        now - p.last <= 600 ||
        !(valid(index, phrases.length) || (index === -1 && (x.icon || text))) ||
        (x.reply !== undefined && !ref(x.reply))
      )
        return false;
      const m = {
        id: randomUUID(),
        from: id,
        to: x.to,
        index,
        text,
        at: now,
        icon: x.icon,
        reply: x.reply,
        reactions: {},
      };
      p.last = now;
      if (peer)
        for (const u of [peer, p])
          u.data.mail = [m, ...u.data.mail].slice(0, 80);
      else {
        r!.messages = [...history, m].slice(-80);
        if(p.room)matches.get(p.room)?.atlas?.message();
      }
    }
    if (peer) {
      sync(peer);
      sync(p);
    } else if (p.space?.visibility === "public") {
      p.space.lastActive = now;
      broadcast();
    } else if (p.space) refresh(p.space);
    else local(p.room!);
    return true;
  }
  let lastReaction = 0;
  socket.on("message23", (x, ack) => {
    if (typeof ack === "function") ack(message(x));
  });
  let recent: number[] = [];
  socket.on("living", (cmd, x, y, z) => {
    const now = Date.now();
    recent = recent.filter((t) => now - t < 2000);
    if (recent.length >= 16 || !p.links?.has(socket)) {
      if (cmd === "peek" && typeof y === "function") y(null);
      return fail();
    }
    recent.push(now);
    if (cmd === "readRules") {
      if (p.space?.visibility !== "public" || p.space.id !== x ||
          d.rulesRead || !permit(p, "readRules", 1000)) return fail();
      d.rulesRead = true;
      save();
      sync(p);
      return;
    }
    if (cmd === "peek") {
      if (typeof y !== "function") return fail();
      if (!permit(p, "peek", 500)) return y(null);
      return y(peek(spaces.get(x), id, allowed, member => user(member).info, d.quiet));
    }
    if (cmd === "saveTable") {
      const t = spaces.get(x);
      if (!permit(p, "saveTable", 500) || t?.visibility !== "public" ||
          typeof y !== "boolean" || (y && p.space !== t)) return fail();
      t.savedBy = t.savedBy.filter(member => member !== id);
      if (y) t.savedBy.push(id);
      save();
      sync(p);
      return;
    }
    if (!social(p, cmd, x, y, z)) fail();
  });
  let lastInk = 0,
    lastGuess = 0;
  socket.on("action", (cmd, x, y, z, ack) => {
    const r = p.room;
    if (
      p.space &&
      ["start", "join", "again", "ready", "fill", "addBot", "kick", "invite"].includes(cmd)
    )
      return fail();
    if (cmd === "artReport") {
      const activity = r ?? p.space?.activity;
      const match = activity && matches.get(activity);
      const player = z?.player;
      if (!activity || !match || activity.game !== 3 ||
          activity.id !== x || activity.round !== y ||
          typeof player !== "string" || !/^\d$/.test(player) ||
          !activity.players[+player] || !Number.isSafeInteger(z.step) ||
          !permit(p, "artReport", 500) ||
          !reportable(match, activity.players.indexOf(id), player, z.step))
        return fail();
      const target = activity.players[+player];
      const entry = [x, y, player, z.step].join(":");
      if (!tableReports.some(a =>
        a.reporter === id && a.entry === entry && Date.now() - a.time < 60000
      )) {
        tableReports.push({
          id: randomUUID(), reporter: id, target, entry,
          table: p.space?.id ?? activity.id, time: Date.now(),
          reason: "Çizgi Zinciri içeriği",
        });
        save();
      }
      socket.emit(
        "notice",
        "Şikâyet kaydedildi. İçerik gizlendi.",
      );
      return;
    }
    if (cmd === "chat" || cmd === "mail") {
      if (
        !message(
          cmd === "chat" ? { room: r?.id, index: x } : { to: x, index: y },
        )
      )
        fail();
      return;
    }
    if (cmd === "leave") {
      leave(p);
    } else if (
      cmd === "edit" &&
      valid(x, 8) &&
      valid(y, 5) &&
      valid(z, bios.length)
    ) {
      info.name = names[x] + " " + info.name.split(" ")[1];
      info.avatar = y;
      info.bio = z;
    } else if (cmd === "hidden") {
      d.hidden = !d.hidden;
      if (d.hidden) {
        for (const q of users.values()) {
          q.data.requests = q.data.requests.filter((a) => a !== id);
          if (!d.friends.includes(q.info.id))
            q.data.following = q.data.following.filter((a) => a !== id);
        }
      }
    } else if (cmd === "quiet") {
      d.quiet = !d.quiet;
      save();
      sync(p);
      return;
    } else if (
      cmd === "start" &&
      valid(x, games.length) &&
      ["bot", "open", "private", "quick"].includes(y) &&
      (!r || r.players.length === 1)
    ) {
      const config = configFor(x, z);
      if (!config || (config.linkOnly && y!=="private") || (y === "bot" && (!specFor(config).bots||config.allowBots===false))) return fail();
      leave(p);
      start(p, x, y, config);
    } else if (
      (cmd === "fill" || cmd === "addBot") &&
      r &&
      r.config &&
      specFor(r.config).bots && r.config.allowBots!==false &&
      r.host === id &&
      !full(r) &&
      r.id === x &&
      connected(r)
    ) {
      const count = cmd === "addBot" ? 1 : capacity(r) - r.players.length;
      for (const b of bots.filter(b => !r.players.includes(b.id)).slice(0, count)) {
        r.players.push(b.id);
        r.ready.push(b.id);
      }
      if (full(r)) invites.get(r)?.clear();
    } else if (cmd === "kick" && r && r.id === x && r.host === id &&
      y !== id && r.players.includes(y) && !matches.has(r)) {
      r.players = r.players.filter(seat => seat !== y);
      r.ready = r.players.filter(robot);
      if (!robot(y)) {
        const removed = user(y);
        removed.room = undefined;
        for (const link of removed.links ?? []) link.emit("notice", "Masa sahibi seni masadan çıkardı.");
      }
      r.notice = "";
    } else if (cmd === "join" && !r) {
      const t = [...rooms].find((t) => t.id === x && available(t, id, y));
      if (!t && typeof y === "string")
        return socket.emit("notice", "Davet geçersiz veya masa artık müsait değil.");
      if (!t) return fail();
      join(p, t);
    } else if (cmd === "decline") {
      const t = [...rooms].find((t) => t.id === x);
      if (t && invites.get(t)?.delete(id)) t.notice = "Davet reddedildi.";
      else return fail();
    } else if (cmd === "unblock") {
      d.blocked = d.blocked.filter((a) => a !== x);
    } else if (users.has(x) && x !== id && visible(id, x)) {
      const q = user(x);
      if (
        cmd === "follow" &&
        (!q.data.hidden || p.space?.members.includes(x) || r?.players.includes(x) || q.data.following.includes(id) || d.friends.includes(x) || d.following.includes(x))
      )
        d.following = d.following.includes(x)
          ? d.following.filter((a) => a !== x)
          : [...d.following, x];
      else if (
        cmd === "request" &&
        (!q.data.hidden || p.space?.members.includes(x) || r?.players.includes(x)) &&
        !d.friends.includes(x) &&
        !d.requests.includes(x) &&
        !q.data.requests.includes(id)
      )
        q.data.requests.push(id);
      else if (cmd === "accept" && d.requests.includes(x)) {
        d.requests = d.requests.filter(a => a !== x);
        d.friends.push(x);
        q.data.friends.push(id);
      } else if (cmd === "remove") unlink(id, x);
      else if (cmd === "block" || cmd === "report") {
        if (cmd === "report") {
          const table = p.space;
          const reason = y === undefined ? "Oyuncu davranışı" : cleanText(y);
          if (!reason || [...reason].length > 120 || !permit(p, "report", 1000)) return fail();
          tableReports.push({
            id: randomUUID(), reporter: id, target: x, reason, time: Date.now(),
            table: table?.members.includes(x) ? table.id : r?.players.includes(x) ? r.id : null,
          });
          socket.emit("notice", "Şikâyet kaydedildi ve oyuncu engellendi.");
        }
        d.following = d.following.filter((a) => a !== x);
        q.data.following = q.data.following.filter((a) => a !== id);
        unlink(id, x);
        d.blocked.push(x);
        for (const s of spaces.values())
          if (s.members.includes(id) && s.members.includes(x))
            removeMember(s, s.owner === id ? x : id);
        if (p.room?.players.includes(x)) leave(p);
      } else if (
        cmd === "invite" &&
        r &&
        !full(r) &&
        r.host === id &&
        ["private", "open"].includes(r.mode) && !r.config?.linkOnly &&
        d.friends.includes(x) &&
        q.info.online
      ) {
        invites.get(r)!.add(x);
        r.notice = "Davet gönderildi.";
      } else return fail();
    } else if (r && full(r)) {
      if (!connected(r)) return fail();
      else if (cmd === "ready" && !r.ready.includes(id)) {
        r.ready.push(id);
        if (r.ready.length === capacity(r)) {
          // Reproducible shuffle only in the isolated motion regression process.
          let seed = 5;
          const deterministic =
            qa && process.env.OKEY_MOTION === "1" && r.game === 1;
          const m = new Match(
            r.game,
            r.config,
            deterministic
              ? (n) => {
                  if (r.round === 2) return n - 1; // Seven pairs replay fixture
                  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
                  return Math.floor((seed / 4294967296) * n);
                }
              : undefined,
          );
          if (deterministic && r.round === 3 && m.tiles) {
            // Third replay in the isolated motion suite reproduces the photographed rack.
            const fixed = [
              92, 104, 42, 23, 10, 36, 49, 45, 46, 47, 6, 7, 8, 9, 34,
            ];
            const pool = Array.from({ length: 106 }, (_, i) => i)
              .filter((i) => i !== 40 && !fixed.includes(i))
              .map(physical);
            m.tiles.indicator = indicator(40);
            m.tiles.hands["0"] = fixed.map(physical);
            for (const seat of ["1", "2", "3"])
              m.tiles.hands[seat] = pool.splice(0, 14);
            m.tiles.stock = pool;
            m.syncTiles(m.tiles);
          }
          if (r.mode === "quick") {
            const s = quickTable(r, r.players.filter(id => !robot(id)), Date.now());
            spaces.set(s.id, s);
            for (const member of s.members) user(member).space = s;
          }
          matches.set(r, m);
          scheduleTick(r, m);
        }
      } else if (cmd === "again" && r.winner) {
        if (!r.replay.includes(id)) r.replay.push(id);
        if (r.players.every((a) => robot(a) || r.replay.includes(a))) {
          matches.delete(r);
          r.winner = false;
          r.round++;
          r.ready = r.players.filter(robot);
          r.replay = [];
          r.board = blank();
        }
      } else if (cmd === "move" && r.id === y && r.round === z) {
        const m = matches.get(r);
        const previousStep = m?.b.step;
        if (r.game === 3) {
          if (
            x?.kind === "pick" &&
            !(m?.drawing?.rule === "cizgi-2" && m.drawing.phase === "choose")
          )
            return fail();
          if (x?.kind === "ink") {
            if (Date.now() - lastInk < 65) return;
            lastInk = Date.now();
          }
          if (x?.kind === "guess") {
            if (Date.now() - lastGuess < 220) return;
            lastGuess = Date.now();
          }
        }
        if (
          !m ||
          (m.b.deadline && Date.now() >= m.b.deadline) ||
          !m.act(r.players.indexOf(id), x)
        ) {
          if (typeof ack === "function") ack(false);
          if (
            r.game === 1 &&
            x?.kind === "finish" &&
            m &&
            m.b.revision === x.revision &&
            m.b.turn === r.players.indexOf(id)
          )
            return socket.emit(
              "notice",
              "El bitmedi. Kalan 14 taşı seri, farklı renkli aynı sayılar veya yedi çift olarak tamamla. ★ yalnızca göstergenin bir üstünü temsil eder.",
            );
          if (r.game === 3 && x?.kind === "guess")
            return socket.emit("notice", "Tahmin doğru değil veya süre doldu.");
          return fail();
        }
        if (typeof ack === "function") ack(true);
        if (x.kind === "ink" && m.drawing?.rule === "cizgi-1") sync(p);
        else if (x.kind === "ink") local(r);
        else update(r, m, previousStep);
        return;
      } else return fail();
      local(r);
      return;
    } else return fail();
    save();
    broadcast();
  });
  socket.on("disconnect", () => {
    p.links?.delete(socket);
    p.socket = p.links?.values().next().value;
    if (p.socket) return;
    withdraw(p);
    p.info.online = false;
    broadcast();
    const since = Date.now();
    p.last = since;
    setTimeout(() => {
      if (!p.socket && p.last === since) {
        if (p.space?.quick || p.space?.visibility === "public") {
          removeMember(p.space, id);
          save();
        } else {
          leave(p, true);
          p.space = undefined;
        }
        broadcast();
      }
    }, 60000).unref();
  });
}
app.listen(port, production ? "0.0.0.0" : "127.0.0.1", () =>
  console.log(origin),
);
