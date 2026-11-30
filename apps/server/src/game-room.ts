import { randomInt, randomUUID } from "node:crypto";
import {
  RuleError,
  type GameConfig,
  type GamePlugin,
} from "../../../packages/game-core/src/index";
import { prompts } from "../../../packages/i18n/src/prompts";
import { lobbyCanStart } from "../../../packages/shared/src/index";
import type {
  Command,
  GameAction,
  GameId,
  GameResult,
  GameView,
  RoomView,
  TableMove,
} from "../../../packages/shared/src/index";
import { Rooms, type Room } from "./rooms";
import type { Store } from "./store";
import { recordMatchProgress } from "./retention";

export type ActiveGame = {
  state: unknown;
  version: number;
  actionIds: Record<string, string[]>;
  botAt: number;
  declarationUntil?: number;
  move?: TableMove;
  moves?: TableMove[];
  rematch?: boolean;
};

export function gameDriver<State>(plugin: GamePlugin<State, GameView>) {
  const expireDeclaration = plugin.expireDeclaration;
  return {
    start: (options: GameConfig) => plugin.start(options, randomInt),
    project: (state: unknown, player: string, version: number) =>
      plugin.project(state as State, player, version),
    apply: (state: unknown, player: string, action: GameAction) =>
      plugin.apply(state as State, player, action, randomInt),
    next: (state: unknown) => plugin.next(state as State, randomInt),
    bot: (state: unknown) => plugin.bot(state as State),
    timeout: (state: unknown) => plugin.timeout(state as State),
    expireDeclaration: expireDeclaration && ((state: unknown) => expireDeclaration(state as State, randomInt)),
  };
}

const unoBotPaceMs = 180;
const declarationLeadMs = 2_400;
const declarationWindowMs = 3_000;

type GameDrivers = Partial<Record<GameId, ReturnType<typeof gameDriver>>>;
type RoomGameAction = GameAction | { type: "unoPenalty" };

export class GameRooms extends Rooms {
  constructor(
    store: Store,
    now: () => number,
    grace: number | undefined,
    private readonly games: GameDrivers,
    private readonly turnMs = 45_000,
  ) {
    super(store, now, grace);
  }

  override connect(id: string) {
    const room = this.roomFor(id);
    const wasActive = room?.status === "playing" && room.disconnected[id] !== undefined && this.board(room, id)?.turn === id;
    super.connect(id);
    if (room && wasActive && this.roomFor(id) === room && room.deadline !== null) {
      room.deadline = Math.max(room.deadline, this.now() + Math.min(this.turnMs, 10_000));
    }
  }

  override view(room: Room, id: string): RoomView {
    const board = this.board(room, id);
    const paused = room.status === "playing" && !board?.roundResult && board?.turn && !this.members(room, board.turn)?.connected;
    return { ...super.view(room, id), deadline: paused ? null : room.deadline, turnDurationMs: this.turnMs,
      ...(board?.kind === "okey" && {rackKey: `${room.matchId}:${board.round}`}), board };
  }

  override command(id: string, command: Command) {
    switch (command.type) {
      case "game.action":
        return this.action(id, command);
      case "room.next":
        return this.nextRound(this.requireRoom(id));
      case "room.switch":
        return this.switchGame(id, command);
      case "room.requeue":
        return this.requeue(id);
      case "room.continue":
        return this.vote(id, true);
      case "room.rematch":
        return this.vote(id);
      default:
        return super.command(id, command);
    }
  }

  protected board(room: Room, id: string) {
    if (!room.match || room.status === "waiting" || room.status === "ready") return null;
    const { state, version } = room.match;
    const projected = { ...this.games[room.game]!.project(state, id, version), move: room.match.move };
    const declarationUntil = room.match.declarationUntil;
    if (projected.kind === "renk" && room.match.moves) projected.moves = room.match.moves;
    const board = projected.kind === "renk" && projected.vulnerable && declarationUntil !== undefined && !room.interrupted
      ? {
          ...projected,
          declarationUntil,
          catchOpensAt: declarationUntil - (declarationWindowMs - declarationLeadMs),
        }
      : projected;
    if (!room.interrupted) return board;
    return {
      ...board,
      legal: [],
      result: {
        winners: [],
        scores: board.scores,
        reason: "abandoned" as const,
      },
    };
  }

  protected requireRoom(id: string) {
    const room = this.roomFor(id);
    if (!room) throw new RuleError("no_room");
    return room;
  }

  protected override begin(room: Room) {
    const game = this.games[room.game];
    if (!game) throw new RuleError("unavailable");
    const state = game.start({
      players: room.players.map((player) => player.id),
      teams: room.mode === "teams",
      length: room.length ?? "quick",
    });
    super.begin(room);
    room.interrupted = false;
    if (room.match || !room.matchId) room.matchId = randomUUID();
    room.match = {
      state,
      version: (room.match?.version ?? 0) + 1,
      actionIds: {},
      botAt: 0,
      move: {version: (room.match?.version ?? 0) + 1, action: "deal"},
    };
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    delete room.switchPollUntil;
    room.prompt = null;
    room.promptKind = null;
    room.awards = {};
    room.awarded = [];
    room.revengeVotes = {};
    room.revengeRepresentative = undefined;
    room.deadline = this.now() + this.turnMs;
    room.match.botAt = this.now() + (room.game === "renk" ? unoBotPaceMs : 500);
    if (!room.practice && !room.casualRestart) {
      this.store.track("match_started", this.now(), room.matchId);
      const day = Math.floor(this.now() / 86_400_000);
      const lastDays = this.store.data.lastHumanPlayDay ??= {};
      for (const player of room.players) {
        if (player.bot) continue;
        const previous = lastDays[player.id];
        if (previous !== undefined && previous < day) this.store.track("repeat_play_another_day", this.now(), room.matchId);
        lastDays[player.id] = day;
      }
    }
  }

  private action(
    id: string,
    command: Extract<Command, { type: "game.action" }>,
  ) {
    const room = this.requireRoom(id);
    if (room.id !== command.roomId) throw new RuleError("stale_state");
    const match = room.match;
    if (!match) throw new RuleError("no_game");
    const actions = match.actionIds[id] ?? [];
    if (actions.includes(command.actionId)) return false;
    if (room.status !== "playing" || room.interrupted)
      throw new RuleError("no_game");
    if (match.version !== command.version) throw new RuleError("stale_state");
    if (match.declarationUntil === undefined && room.deadline !== null && room.deadline <= this.now()) throw new RuleError("turn_expired");
    this.apply(room, id, command.action, command.actionId);
    match.actionIds[id] = [...actions.slice(-63), command.actionId];
    return true;
  }

  private apply(room: Room, id: string, action: RoomGameAction, actionId?: string) {
    const match = room.match!;
    const engine = this.games[room.game]!;
    const before = this.board(room, id)!;
    const now = this.now();
    if (action.type === "unoPenalty") {
      match.state = engine.expireDeclaration!(match.state);
    } else {
      if (before.kind === "renk" && before.declarationUntil !== undefined) {
        const allowed = now < before.declarationUntil && (action.type === "declare" ||
          (action.type === "catch" && now >= before.catchOpensAt!));
        if (!allowed) throw new RuleError("declaration_window");
      }
      match.state = engine.apply(match.state, id, action);
    }
    match.version++;
    const after = this.board(room, id)!;
    const draws = Object.entries(after.counts).flatMap(([player, count]) => {
      const amount = count - (before.counts[player] ?? count);
      return amount > 0 ? [{player, count: amount}] : [];
    });
    const card = after.kind === "renk" && action.type === "play"
      ? {kind: after.top.kind, color: after.top.color, number: after.top.number}
      : undefined;
    const actorIndex = room.players.findIndex(player => player.id === id);
    const skipped = card?.kind === "skip" && !after.roundResult && !after.result && before.kind === "renk" && actorIndex !== -1
      ? room.players[(actorIndex + before.direction + room.players.length) % room.players.length]?.id
      : undefined;
    const unoPenaltyTarget = before.kind === "renk" && (action.type === "catch" || action.type === "unoPenalty")
      ? before.vulnerable
      : null;
    const resolvingPenalty = before.kind === "renk" && before.penalty && (action.type === "accept" || action.type === "challenge") &&
      (before.top.kind === "draw2" || before.top.kind === "wild4") ? before.top.kind : undefined;
    const penaltyTarget = unoPenaltyTarget ?? (resolvingPenalty ? draws[0]?.player : after.kind === "renk" && (card?.kind === "draw2" || card?.kind === "wild4")
      ? after.penalty ? after.turn : draws[0]?.player
      : undefined);
    match.move = {
      version: match.version, actor: id, action: action.type,
      ...(actionId && {actionId}),
      ...(draws.length > 0 && {draws}),
      ...(card && {card}),
      ...(skipped && {skipped}),
      ...(penaltyTarget && {penaltyTarget}),
      ...(unoPenaltyTarget ? {penalty: "uno"} : resolvingPenalty && {penalty: resolvingPenalty}),
      ...(after.kind === "renk" && after.color && (action.type === "chooseColor" || card?.color === null || resolvingPenalty) && {activeColor: after.color}),
      ...(before.kind === "renk" && after.kind === "renk" && before.direction !== after.direction && {direction: after.direction}),
      ...(before.kind === "okey" && action.type === "take" && {fromDiscard: before.takingFrom}),
      ...((action.type === "declare" || (action.type === "play" && action.declare && after.counts[id] === 1)) && {declared: true}),
      ...((after.result || after.roundResult) && {completed: true}),
    };
    if (after.kind === "renk") {
      match.moves = [...(match.moves ?? []).slice(-7), match.move];
      if (!after.vulnerable) delete match.declarationUntil;
      else if (before.kind === "renk" && (action.type === "play" || !before.vulnerable)) {
        match.declarationUntil = now + declarationWindowMs;
      }
    }
    room.updated = this.now();
    if (after.result) {
      room.status = "aftergame";
      room.deadline = null;
      this.matchCompleted(room, after.result);
      if (!room.practice && !room.casualRestart) {
        this.suggestPrompt(room);
        this.store.track("match_completed", this.now(), room.matchId);
        if (after.result.reason !== 'abandoned' && room.players.every(seat => !seat.bot)) {
          recordMatchProgress(this.store.data, room, after.result, now);
        }
        this.recordRecent(room);
      }
      return;
    }
    if (after.roundResult) {
      this.suggestPrompt(room);
      room.deadline = this.now() + 12_000;
    } else if (
      after.turn !== before.turn ||
      action.type === "play" ||
      action.type === "draw" ||
      action.type === "take" ||
      action.type === "accept" ||
      action.type === "challenge" ||
      action.type === "chooseColor"
    ) {
      room.deadline = this.now() + this.turnMs;
    }
    if (room.deadline !== null && match.declarationUntil !== undefined) {
      room.deadline = Math.max(room.deadline, match.declarationUntil);
    }
    match.botAt = this.now() + (room.game === "renk" ? unoBotPaceMs : 550);
  }

  private suggestPrompt(room: Room) {
    if (
      !room.chat ||
      room.practice ||
      room.prompt !== null ||
      randomInt(3) !== 0
    )
      return;
    const options = prompts.map(({id}) => id).filter(
      (index) => !room.usedPrompts.includes(index),
    );
    if (!options.length) return;
    const prompt = options[randomInt(options.length)]!;
    room.usedPrompts.push(prompt);
    room.prompt = prompt;
    room.promptKind = "icebreaker";
  }

  private nextRound(room: Room) {
    const match = room.match;
    if (
      !match ||
      room.status !== "playing" ||
      !this.board(room, room.host)?.roundResult
    )
      throw new RuleError("round_in_progress");
    match.state = this.games[room.game]!.next(match.state);
    match.version++;
    match.move = {version: match.version, action: "deal"};
    if (room.game === "renk") match.moves = [...(match.moves ?? []).slice(-7), match.move];
    match.botAt = this.now() + (room.game === "renk" ? unoBotPaceMs : 500);
    room.deadline = this.now() + this.turnMs;
    room.prompt = null;
    room.promptKind = null;
  }

  private switchGame(id: string, {game, stay, poll}: Extract<Command, {type: "room.switch"}>) {
    const room = this.requireRoom(id);
    if (room.status !== "aftergame" || room.practice || room.game === game || !this.compatible(room)) {
      throw new RuleError("rematch_unavailable");
    }
    const humans = room.players.filter(player => !player.bot);
    if (humans.length < 2 || (game === "okey" && humans.length > 4) || humans.some(player => !player.connected)) throw new RuleError("rematch_unavailable");
    const now = this.now();
    const activePoll = room.switchPollUntil !== undefined && room.switchPollUntil > now;
    if (poll !== undefined && (!activePoll || poll !== room.switchPollUntil)) throw new RuleError("stale_state");
    if (!activePoll) {
      if (stay) throw new RuleError("stale_state");
      room.switchVotes = {};
      room.switchPollUntil = now + 90_000;
    }
    const votes = room.switchVotes ??= {};
    const choice = stay ? room.game : game;
    if (votes[id] === choice) return;
    votes[id] = choice;
    room.updated = now;
    if (!humans.every(player => votes[player.id] === game)) return;
    room.game = game;
    room.capacity = game === "okey" ? 4 : humans.length;
    room.mode = room.capacity === 4 ? room.mode === "teams" ? "teams" : "classic" : room.capacity === 3 ? "trio" : room.capacity === 2 ? "duel" : "classic";
    room.players = humans.map(player => ({...player, ready: false}));
    room.code ??= this.uniqueCode();
    delete room.searchSince;
    room.status = "waiting";
    room.deadline = null;
    room.casualRestart = false;
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    delete room.switchPollUntil;
  }

  private requeue(id: string) {
    const room = this.requireRoom(id);
    if (room.status !== "aftergame" || !room.interrupted || room.players.some(player => !player.bot && !player.connected) || !this.compatible(room)) {
      throw new RuleError("rematch_unavailable");
    }
    room.groupRequeueVotes = [...new Set([...(room.groupRequeueVotes ?? []), id])];
    if (!room.players.every(player => player.bot || room.groupRequeueVotes!.includes(player.id))) return;
    room.previousInterruption = {game: room.game, scores: this.board(room, id)?.scores ?? {}};
    // A replacement table keeps the chat group. The next start continues the room version monotonically.
    room.players = room.players.filter(player => !player.bot).map(player => ({...player, ready: false}));
    room.code ??= this.uniqueCode();
    delete room.searchSince;
    room.status = "waiting";
    room.casualRestart = false;
    room.deadline = null;
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.updated = this.now();
  }

  private vote(id: string, continuation = false) {
    const room = this.requireRoom(id);
    if (
      room.status !== "aftergame" ||
      (continuation ? !room.interrupted || room.players.length >= room.capacity : room.interrupted || !lobbyCanStart(room)) ||
      room.players.some(player => !player.bot && !player.connected) ||
      !this.compatible(room)
    )
      throw new RuleError("rematch_unavailable");
    if (!room.rematch.includes(id)) room.rematch.push(id);
    if (
      room.players.every(
        (player) => player.bot || room.rematch.includes(player.id),
      )
    ) {
      if (continuation) {
        // Start a fresh casual match. A departed seat's concealed state stays in the interrupted match.
        room.previousInterruption = {game: room.game, scores: this.board(room, id)?.scores ?? {}};
        room.casualRestart = true;
        while (room.players.length < room.capacity) {
          room.players.push({id: randomUUID(), nickname: 'BiMasa Bot', avatar: 'owl', bot: true, connected: true, ready: true});
        }
      } else if (!room.practice)
        this.store.track("rematch_accepted", this.now(), room.matchId);
      this.begin(room);
      if (room.match && !continuation && !room.practice) room.match.rematch = true;
    } else if (!room.practice) {
      this.store.track("aftergame_participation", this.now(), room.matchId);
    }
  }

  protected override abandon(room: Room) {
    room.interrupted = true;
    if (room.match) room.match.version++;
    super.abandon(room);
  }

  protected matchCompleted(_room: Room, _result: GameResult) {}

  protected recordRecent(room: Room) {
    const { profiles, recent } = this.store.data;
    for (const { id, bot } of room.players) {
      if (bot) continue;
      const ids = room.players
        .filter(
          (player) =>
            player.id !== id &&
            !player.bot &&
            profiles[player.id]?.recentAllowed &&
            !this.blocked(id, player.id),
        )
        .map((player) => player.id);
      recent[id] = [...new Set([...ids, ...(recent[id] ?? [])])].slice(0, 16);
    }
  }

  nextUnoActionAt() {
    let next = Infinity;
    for (const room of this.rooms.values()) {
      if (room.game !== "renk" || room.status !== "playing" || !room.match) continue;
      const { botAt, declarationUntil } = room.match;
      const scheduled = declarationUntil ?? botAt;
      if (scheduled >= next || (declarationUntil === undefined && !room.players.some(seat => seat.bot))) continue;
      const board = this.board(room, room.host);
      if (board?.kind !== "renk" || board.roundResult) continue;
      if (board.declarationUntil !== undefined || this.members(room, board.turn)?.bot) next = scheduled;
    }
    return next;
  }

  override tick(onlyUnoActions = false) {
    let changed = !onlyUnoActions && super.tick();
    const now = this.now();
    for (const room of this.rooms.values()) {
      if (room.status !== "playing" || !room.match) continue;
      const { botAt, declarationUntil } = room.match;
      if (onlyUnoActions && (room.game !== "renk" || (declarationUntil === undefined
        ? botAt > now || !room.players.some(seat => seat.bot)
        : declarationUntil > now))) continue;
      const board = this.board(room, room.host)!;
      if (board.roundResult) {
        if (onlyUnoActions) continue;
        if (room.deadline !== null && room.deadline <= now) {
          this.nextRound(room);
          changed = true;
        }
        continue;
      }
      try {
        if (board.kind === "renk" && board.vulnerable && board.declarationUntil !== undefined) {
          if (now < board.declarationUntil) continue;
          this.apply(room, board.vulnerable, { type: "unoPenalty" });
        } else {
          const seat = this.members(room, board.turn);
          if (!seat || (!seat.bot && !seat.connected)) continue;
          const expired = room.deadline !== null && room.deadline <= now;
          const botTurn = seat.bot && botAt <= now;
          if (!botTurn && (onlyUnoActions || !expired)) continue;
          const engine = this.games[room.game]!;
          const action = botTurn ? engine.bot(room.match.state) : engine.timeout(room.match.state);
          if (!action) throw new RuleError("no_automatic_action");
          this.apply(room, board.turn, action);
        }
        if (
          room.status === "playing" &&
          room.deadline !== null &&
          room.deadline <= now
        )
          room.deadline = now + this.turnMs;
      } catch (error) {
        console.error(
          "BiMasa automated turn failed",
          room.game,
          error instanceof Error ? error.message : "unknown",
        );
        this.abandon(room);
      }
      changed = true;
    }
    return changed;
  }
}
