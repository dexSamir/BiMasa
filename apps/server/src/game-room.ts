import {advanceCizgi,assignedChain,cizgiSubmitted,cizgiDuration,cizgiPhase,type ActiveCizgiState,type CizgiState} from '../../../packages/game-cizgi/src/index';
import {advanceCizgiScore,cizgiScoreDuration,type CizgiScoreState} from '../../../packages/game-cizgi/src/score';
import {forfeitKelime, type KelimeState} from '../../../packages/game-kelime/src/index';
import { randomInt, randomUUID } from "node:crypto";
import {
  RuleError,
  type GameConfig,
  type GamePlugin,
} from "../../../packages/game-core/src/index";
import { prompts } from "../../../packages/i18n/src/prompts";
import { advanceGoygoy, goygoyBot, goygoyPhaseDuration, type GoygoyState, type GoygoyTiming } from "../../../packages/game-goygoy/src/index";
import { defaultKelimeSettings, kelimePartyRules, gameIds, goygoyCardsNeeded, goygoyMaxPlayers, goygoyMinPlayers, lobbyCanStart, seatCount, unoDeclarationMs } from "../../../packages/shared/src/index";
import type {
  Command,
  GameAction,
  GameId,
  KelimeView,
  GameResult,
  GameView,
  QueueOptions,
  RoomView,
  TableMove,
} from "../../../packages/shared/src/index";
import { Rooms, type Room } from "./rooms";
import type { Store } from "./store";
import { recordMatchProgress } from "./retention";
import {liveRarity} from '../../../packages/game-kelime/src/rarity';
import {KelimeTelemetry} from './kelime-telemetry';

export type ActiveGame = {
  state: unknown;
  version: number;
  turnVersion?: number;
  actionIds: Record<string, string[]>;
  botAt: number;
  declarationUntil?: number;
  move?: TableMove;
  moves?: TableMove[];
  rematch?: boolean;
  kelimeRoster?: Room["players"];
  answerAttempts?: Record<string,{turn:number; count:number; last:number}>;
  juryResumeDeadline?:number;
  goygoyReadyAt?:number;
  joinedRound?:Record<string,number>;
};

export function gameDriver<State>(plugin: GamePlugin<State, GameView> & {deckSize?: number}) {
  const expireDeclaration = plugin.expireDeclaration;
  return {
    deckSize: plugin.deckSize,
    start: (options: GameConfig) => plugin.start(options, randomInt),
    project: (state: unknown, player: string, version: number) =>
      plugin.project(state as State, player, version),
    apply: (state: unknown, player: string, action: GameAction) =>
      plugin.apply(state as State, player, action, randomInt),
    next: (state: unknown) => plugin.next(state as State, randomInt),
    bot: (state: unknown) => plugin.bot(state as State),
    timeout: (state: unknown) => plugin.timeout(state as State),
    expireDeclaration: expireDeclaration && ((state: unknown) => expireDeclaration(state as State, randomInt)),
    joinRound: plugin.joinRound && ((state:unknown,players:string[],humans:string[])=>plugin.joinRound!(state as State,players,humans)),
  };
}

const unoBotPaceMs = 1_000;
function unoBotDelay(move?: TableMove): number {
  if (move?.handTransfer) return 1_600;
  if (move?.card && move.card.kind !== 'number') return 1_350;
  if (move?.draws?.length) return 1_200;
  return unoBotPaceMs;
}
const okeyResultDurationMs = 60_000;

type GameDrivers = Partial<Record<GameId, ReturnType<typeof gameDriver>>>;
type RoomGameAction = GameAction | { type: "unoPenalty" };

export class GameRooms extends Rooms {
  private readonly kelimeTelemetry=new KelimeTelemetry();
  private telemetryFlushAt=0;
  constructor(
    store: Store,
    now: () => number,
    grace: number | undefined,
    private readonly games: GameDrivers,
    private readonly turnMs = 45_000,
    private readonly goygoyTiming: GoygoyTiming = goygoyPhaseDuration,
  ) {
    super(store, now, grace);
  }

  get goygoyDeckSize() {
    return this.games.goygoy?.deckSize ?? 0;
  }

  private goygoyAvailable(players: number, length: QueueOptions['length'] = "standard") {
    return this.goygoyDeckSize >= goygoyCardsNeeded(players, length);
  }

  protected override checkOptions(options: QueueOptions) {
    super.checkOptions(options);
    if (options.game === "goygoy" && options.goygoyMode!=='writing' && !this.goygoyAvailable(options.capacity ?? seatCount[options.mode], options.length)) {
      throw new RuleError("goygoy_deck");
    }
  }

  protected override startUnavailable(room: Room) {
    return super.startUnavailable(room) ?? (room.game === "goygoy" && room.goygoyMode!=='writing' && !this.goygoyAvailable(room.capacity, room.length) ? "goygoy_deck" : undefined);
  }

  protected override matchFinished(room:Room) {const board=room.match&&this.board(room,room.host);return Boolean(board&&(board.result || board.kind==='goygoy'&&board.round>=board.rounds || board.kind==='kelime'&&board.party&&board.round>=board.party.rounds));}

  protected override validateLateJoin(room:Room,id:string) {this.games[room.game]?.joinRound?.(room.match!.state,[id],[id]);}

  private turnDuration(room: Room) {
    if (room.game === "kelime" && (room.match?.state as KelimeState | undefined)?.party) {
      const state = room.match!.state as KelimeState;
      return state.party!.jury ? kelimePartyRules.jurySeconds*1000 : kelimePartyRules.turnSeconds[state.cycle-1]!*1000;
    }
    if (room.game === "kelime") return (room.kelime?.turnSeconds ?? (room.match?.state as KelimeState | undefined)?.settings.turnSeconds ?? defaultKelimeSettings.turnSeconds)*1000;
    return this.turnMs + (room.beginner ? 30_000 : 0);
  }

  override connect(id: string) {
    const room = this.roomFor(id);
    const activeBoard=room && this.board(room,id);
    const pendingSwap=activeBoard?.kind === "renk" && Boolean(activeBoard.swapPending);
    const wasActive = room?.status === "playing" && room.disconnected[id] !== undefined && this.board(room, id)?.turn === id;
    super.connect(id);
    if (room && room.game !== "cizgi" && room.game !== "kelime" && !pendingSwap && wasActive && this.roomFor(id) === room && room.deadline !== null) {
      room.deadline = Math.max(room.deadline, this.now() + Math.min(this.turnMs, 10_000));
    }
  }

  override view(room: Room, id: string): RoomView {
    const board = this.board(room, id);
    const pendingSwap=board?.kind === "renk" && Boolean(board.swapPending);
    const paused = room.game !== "cizgi" && room.game !== "kelime" && !pendingSwap && room.status === "playing" && !board?.roundResult && board?.turn && !this.members(room, board.turn)?.connected;
    const cizgi = board?.kind==='cizgi' ? room.match!.state as ActiveCizgiState : undefined;
    const turnDurationMs = cizgi ? cizgi.rule==='cizgi-2' ? cizgiScoreDuration(cizgi) : cizgiDuration(cizgi)
      : pendingSwap ? 10_000 : board?.kind === "goygoy" ? this.goygoyTiming[board.phase] : this.turnDuration(room);
    return { ...super.view(room, id), deadline: paused ? null : room.deadline, turnDurationMs, turnVersion: room.match?.turnVersion ?? (board ? 0 : undefined),
      ...(board?.kind === 'goygoy' && board.phase === 'results' && {resultReadyAt:this.goygoyReadyAt(room)}),
      ...(this.startUnavailable(room) && {goygoyUnavailable:true}),
      ...(room.status === "aftergame" && {switchGames: this.switchOptions(room)}),
      ...(board?.kind==='cizgi'&&{rackKey:room.matchId}),
      ...(board?.kind === "okey" && {rackKey: `${room.matchId}:${board.round}`}), board };
  }

  override command(id: string, command: Command) {
    switch (command.type) {
      case "cizgi.draft":
        return this.checkpointCizgi(id,command);
      case "game.action":
        return this.action(id, command);
      case "room.next":
        return this.requestNextRound(this.requireRoom(id), id, command.ready ?? true);
      case "cizgi.report":
        return this.reportCizgi(id,command.chain,command.step);
      case "goygoy.report":
        return this.reportMeme(id, command.card);
      case "room.switch":
        return this.switchGame(id, command);
      case "room.requeue":
        return this.requeue(id);
      case "room.continue":
        return this.vote(id, true, command.ready ?? true);
      case "room.rematch":
        return this.vote(id, false, command.ready ?? true);
      default:
        return super.command(id, command);
    }
  }

  protected board(room: Room, id: string) {
    if (!room.match || room.status === "waiting" || room.status === "ready") return null;
    const { state, version } = room.match;
    const view = this.games[room.game]!.project(state, id, version);
    if(view.kind==='cizgi'){
      const hidden=(player:string)=>this.blocked(id,player)||room.mutedBy[id]?.includes(player);
      const redact=(entry:import('../../../packages/shared/src/index').CizgiEntryView)=>hidden(entry.player)?{player:entry.player,step:entry.step,kind:'text' as const,text:'…',fallback:true as const}:entry;
      if(view.previous)view.previous=redact(view.previous);
      if(view.scoreGame?.phase==='guess' && hidden(view.scoreGame.drawer)) view.legal=[];
      if(view.chains)view.chains=view.chains.map(c=>({...c,entries:c.entries.map(redact)}));
      view.consent=view.consent.filter(player=>!hidden(player));
    }
    const projected = view.kind === "goygoy" ? view : { ...view, move: room.match.move };
    const declarationUntil = room.match.declarationUntil;
    if (projected.kind === "renk" && room.match.moves) projected.moves = room.match.moves;
    const board = projected.kind === "renk" && projected.vulnerable && declarationUntil !== undefined && !room.interrupted
      ? { ...projected, declarationUntil }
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
      cizgiPace:room.cizgiPace,cizgiMode:room.cizgiMode,cizgiTarget:room.cizgiTarget,language:room.language,goygoyMode:room.goygoyMode,
      capacity: room.capacity,
      humans: room.players.filter(player=>!player.bot).map(player=>player.id),
      teams: room.mode === "teams",
      stacking: room.stacking === true,
      circularSequences: room.circularSequences === true,
      sevenZero: room.game === "renk" && room.sevenZero === true,
      length: room.length ?? (room.game === "goygoy" ? "standard" : "quick"),
      recentSituations: room.recentGoygoySituations,
      recentMemes: room.recentGoygoyMemes,
      kelime:room.kelime, recentQuestions:room.recentKelimeQuestions,
      kelimeRarity:room.game==='kelime'?liveRarity(this.store.data.kelimeRarityStatistics??{}):undefined,
    });
    super.begin(room);
    room.interrupted = false;
    delete room.kelimeForfeited;
    delete room.partialParticipation;
    for(const seat of room.players)delete seat.pending;
    if (room.match || !room.matchId) room.matchId = randomUUID();
    room.match = {
      state,
      version: (room.match?.version ?? 0) + 1,
      turnVersion: (room.match?.version ?? 0) + 1,
      actionIds: {},
      ...(room.game === "kelime" && {kelimeRoster:structuredClone(room.players)}),
      botAt: 0,
      move: {version: (room.match?.version ?? 0) + 1, action: "deal"},
    };
    if (room.game === "kelime") room.recentKelimeQuestions = [...(room.recentKelimeQuestions ?? []), (state as KelimeState).questionId].slice(-160);
    room.rematch = [];
    room.groupRequeueVotes = [];
    room.switchVotes = {};
    delete room.switchPollUntil;
    delete room.switchPollGame;
    delete room.promptResponses;
    room.prompt = null;
    room.promptKind = null;
    room.awards = {};
    room.awarded = [];
    room.revengeVotes = {};
    room.revengeRepresentative = undefined;
    if (room.game === "goygoy") {
      const dealt = Object.values((state as GoygoyState).hands).flat();
      room.recentGoygoyMemes = [...(room.recentGoygoyMemes ?? []).filter(id => !dealt.includes(id)), ...dealt].slice(-208);
      this.openGoygoyPhase(room, state as GoygoyState);
    }
    else if (room.game==='cizgi') {
      const drawing = state as ActiveCizgiState;
      room.deadline = this.now() + (drawing.rule==='cizgi-2'?cizgiScoreDuration(drawing):cizgiDuration(drawing));
    } else room.deadline = this.now() + this.turnDuration(room);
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

  private checkpointCizgi(id:string,command:Extract<Command,{type:'cizgi.draft'}>) {
    const room=this.requireRoom(id),state=room.match?.state as ActiveCizgiState|undefined;
    if(room.game!=='cizgi'||room.id!==command.roomId||room.matchId!==command.matchId||room.status!=='playing'||room.interrupted||!state||this.members(room,id)?.pending)throw new RuleError('no_game');
    if(command.action.step!==state.step)return false;
    if(state.rule==='cizgi-2'){
      if(state.phase!=='draw'||state.drawer!==id||command.action.type!=='cizgi.drawing')return false;
    }else if(cizgiPhase(state)==='reveal'||cizgiSubmitted(state).includes(id))return false;
    if(room.deadline===null||room.deadline<=this.now())return false;
    const previous=state.drafts?.[id];
    if(previous&&command.revision<=previous.revision)return false;
    // Validate through the same game driver as manual submissions; empty drafts clear checkpoints.
    const action=command.action.type==='cizgi.text'?{...command.action,text:command.action.text.trim()?this.moderateAnswer(command.action.text):''}:command.action;
    const empty=action.type==='cizgi.text'?!action.text:action.drawing.strokes.length===0;
    if(!empty)this.games.cizgi!.apply(state,id,action);
    // Keep a revision tombstone for cleared drafts, preventing delayed packets resurrecting content.
    (state.drafts??={})[id]={revision:command.revision,action};
    return true;
  }

  private action(
    id: string,
    command: Extract<Command, { type: "game.action" }>,
  ) {
    const room = this.requireRoom(id);
    if (room.id !== command.roomId) throw new RuleError("stale_state");
    const match = room.match;
    if (!match) throw new RuleError("no_game");
    if(this.members(room,id)?.pending) throw new RuleError('round_in_progress');
    const actions = match.actionIds[id] ?? [];
    if (actions.includes(command.actionId)) return false;
    const drawing=room.game==='cizgi'?match.state as ActiveCizgiState:undefined;
    if(drawing?.rule==='cizgi-1'&&(command.action.type==='cizgi.text'||command.action.type==='cizgi.drawing')){
      const step=command.action.step;
      if(drawing.chains.some(c=>c.entries.some(e=>e.player===id&&e.step===step&&e.automatic)))return false;
    }
    const memoryConsent=drawing?.rule==='cizgi-1'&&cizgiPhase(drawing)==='reveal'&&command.action.type==='cizgi.consent';
    if ((room.status !== "playing" && !(room.status==='aftergame'&&memoryConsent)) || room.interrupted)
      throw new RuleError("no_game");
    if (command.version > match.version ||
        command.version < (room.game === "cizgi" || room.game === "goygoy" || room.game === 'kelime' && (match.state as KelimeState).party ? match.turnVersion ?? match.version : match.version)) {
      throw new RuleError("stale_state");
    }
    if (match.declarationUntil === undefined && room.deadline !== null && room.deadline <= this.now()) throw new RuleError("turn_expired");
    if (room.game === "kelime" && (command.action.type === 'kelime.answer' || command.action.type === 'kelime.skip')) {
      const state = match.state as KelimeState;
      if (command.action.type === 'kelime.answer' && state.party) {
        // Apply the same moderation at the transport boundary as table chat.
        command = {...command,action:{...command.action,text:this.moderateAnswer(command.action.text)}};
      }
      const turn = match.turnVersion ?? match.version;
      const attempts = match.answerAttempts ??= {};
      const entry = attempts[id];
      if (entry?.turn === turn && (entry.count >= 12 || this.now() - entry.last < 400)) throw new RuleError("rate_limit");
      attempts[id] = {turn, count:entry?.turn === turn ? entry.count + 1 : 1,last:this.now()};
    }
    if(command.action.type==='cizgi.guess' && drawing?.rule==='cizgi-2'){
      if(command.action.step!==drawing.step) throw new RuleError('stale_state');
      if(drawing.phase!=='guess' || id===drawing.drawer || drawing.correct.includes(id)) throw new RuleError('invalid_action');
      if(!this.members(room,id)?.connected || this.blocked(id,drawing.drawer) || room.mutedBy[id]?.includes(drawing.drawer))throw new RuleError('invalid_action');
      const attempts = match.answerAttempts ??= {};
      const previous = attempts[id];
      if (previous?.turn===drawing.step && (previous.count>=12 || this.now()-previous.last<500))throw new RuleError('rate_limit');
      attempts[id]={turn:drawing.step,count:previous?.turn===drawing.step?previous.count+1:1,last:this.now()};
    }
    if(command.action.type==='cizgi.text'||command.action.type==='cizgi.guess')command={...command,action:{...command.action,text:this.moderateAnswer(command.action.text)}};
    if(command.action.type==='goygoy.caption') command={...command,action:{...command.action,text:this.moderateAnswer(command.action.text)}};
    if (room.game === 'goygoy' && command.action.type === 'goygoy.ready' && this.now() < this.goygoyReadyAt(room)) throw new RuleError('goygoy_phase');
    if(drawing){
      const next=this.games.cizgi!.apply(drawing,id,command.action) as ActiveCizgiState;
      if(next.rule==='cizgi-2')this.applyCizgiScore(room,next);
      else this.applyCizgi(room,next);
    }
    else if (room.game === "goygoy") this.applyGoygoy(room, this.games.goygoy!.apply(match.state, id, command.action) as GoygoyState);
    else {
      try { this.apply(room, id, command.action, command.actionId); }
      catch(error) {
        const seat=this.members(room,id);
        if(room.game==='kelime' && command.action.type==='kelime.answer' && seat?.connected && !seat.bot && error instanceof RuleError && ['kelime_wrong','kelime_duplicate'].includes(error.code)) {
          this.kelimeTelemetry.reject((this.board(room,id) as KelimeView).question.id,error.code==='kelime_wrong'?'unlisted':'duplicate');
        }
        throw error;
      }
    }
    match.actionIds[id] = [...actions.slice(-63), command.actionId];
    return true;
  }

  private apply(room: Room, id: string, action: RoomGameAction, actionId?: string) {
    const match = room.match!;
    const engine = this.games[room.game]!;
    const before = this.board(room, id)!;
    const now = this.now();
    const bot = before.kind === "renk" && this.members(room, id)?.bot;
    if (action.type === "unoPenalty") {
      match.state = engine.expireDeclaration!(match.state);
    } else {
      if (before.kind === "renk" && action.type === "declare" &&
          before.declarationUntil !== undefined && now >= before.declarationUntil) {
        throw new RuleError("declaration_window");
      }
      const move = before.kind === "renk" && action.type === "play" && action.declare && !bot
        ? {...action, declare:false} : action;
      match.state = engine.apply(match.state, id, move);
    }
    match.version++;
    let after = this.board(room, id)!;
    if (after.kind === "renk" && after.vulnerable && this.members(room, after.vulnerable)?.bot) {
      match.state = engine.apply(match.state, after.vulnerable, {type:"declare"});
      after = this.board(room, id)!;
    }
    if (before.turn !== after.turn || action.type === 'play' || after.kind === 'kelime' && action.type !== 'kelime.predict' && !(action.type === 'kelime.jury' && after.party?.jury)) match.turnVersion = match.version;
    const transfer = after.kind === "renk" && before.kind === "renk" && !after.roundResult &&
      (action.type === "chooseSwap" || (action.type === "play" && after.sevenZero && after.top.kind === "number" &&
        (after.top.number === 0 || after.top.number === 7 && !after.swapPending)))
      ? {kind: action.type === "chooseSwap" || after.top.number === 7 ? "swap" as const : "rotate" as const,
          players: action.type === "chooseSwap" ? [id, action.player] : after.top.number === 7
            ? [id, room.players.find(player => player.id !== id)!.id] : room.players.map(player => player.id), direction:after.direction}
      : undefined;
    const draws = transfer ? [] : Object.entries(after.counts).flatMap(([player, count]) => {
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
    const unoPenaltyTarget = before.kind === "renk" && action.type === "unoPenalty"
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
      ...(room.game === "kelime" && action.type === "kelime.skip" && !actionId && {kelimeTimeout:true as const}),
      ...(draws.length > 0 && {draws}),
      ...(card && {card}),
      ...(transfer && {handTransfer:transfer}),
      ...(skipped && {skipped}),
      ...(penaltyTarget && {penaltyTarget}),
      ...(unoPenaltyTarget ? {penalty: "uno"} : resolvingPenalty && {penalty: resolvingPenalty}),
      ...(after.kind === "renk" && after.color && (action.type === "chooseColor" || card?.color === null || resolvingPenalty) && {activeColor: after.color}),
      ...(before.kind === "renk" && after.kind === "renk" && before.direction !== after.direction && {direction: after.direction}),
      ...(before.kind === "okey" && action.type === "take" && {fromDiscard: before.takingFrom}),
      ...((action.type === "declare" || (action.type === "play" && !transfer && action.declare && bot && after.counts[id] === 1)) && {declared: true}),
      ...((after.result || after.roundResult) && {completed: true}),
    };
    if (after.kind === "renk") {
      match.moves = [...(match.moves ?? []).slice(-7), match.move];
      if (!after.vulnerable) delete match.declarationUntil;
      else if (before.kind === "renk" && (action.type === "play" || !before.vulnerable)) {
        match.declarationUntil = now + unoDeclarationMs;
      }
    }
    if (after.kind === 'kelime' && before.kind === 'kelime' && after.question.id !== before.question.id) {
      room.recentKelimeQuestions = [...(room.recentKelimeQuestions ?? []), after.question.id].slice(-160);
    }
    room.updated = this.now();
    if(before.kind==='kelime'&&after.kind==='kelime'&& !this.members(room,before.turn)?.bot && this.members(room,before.turn)?.connected) this.kelimeTelemetry.record(before,{...after,move:match.move});
    if (after.result) {
      this.finish(room, after.result, now);
      if (after.kind === "okey") {
        // Record the authoritative result now; retain its board for inspection before the lounge.
        room.status = "playing";
        room.deadline = now + okeyResultDurationMs;
      }
      return;
    }
    if (after.kind === 'kelime' && before.kind === 'kelime' && after.party?.jury && !before.party?.jury) {
      match.juryResumeDeadline = room.deadline ?? now;
      room.deadline = now + kelimePartyRules.jurySeconds*1000;
    } else if (after.kind === 'kelime' && before.kind === 'kelime' && before.party?.jury && !after.party?.jury && after.turn === before.turn && after.used.length === before.used.length) {
      room.deadline = Math.max(now, match.juryResumeDeadline ?? now);
      delete match.juryResumeDeadline;
    } else if (after.roundResult) {
      this.suggestPrompt(room);
      room.deadline = this.now() + (after.kind === "okey" ? okeyResultDurationMs : 12_000);
    } else if (
      after.kind === "kelime" && action.type !== 'kelime.predict' && !(action.type === 'kelime.jury' && after.party?.jury) ||
      after.turn !== before.turn ||
      action.type === "play" ||
      action.type === "draw" ||
      action.type === "take" ||
      action.type === "accept" ||
      action.type === "challenge" ||
      action.type === "chooseColor" ||
      action.type === "chooseSwap"
    ) {
      room.deadline = this.now() + this.turnDuration(room);
    }
    if (after.kind === "renk" && after.swapPending && action.type === "play") room.deadline = now + 10_000;
    if (room.deadline !== null && match.declarationUntil !== undefined) {
      room.deadline = Math.max(room.deadline, match.declarationUntil);
    }
    match.botAt = this.now() + (room.game === "renk" ? unoBotDelay(match.move) : 550);
  }

  protected moderateAnswer(text:string) { return text; }

  private finish(room: Room, result: GameResult, now: number) {
    room.status = "aftergame";
    room.deadline = null;
    const participants = room.game === "kelime" ? room.match!.kelimeRoster ?? room.players : room.players;
    room.completedResult = {
      game: room.game,
      version: room.match!.version,
      result: structuredClone(result),
      players: participants.map(({ id, nickname, avatar, avatarStyle }) => ({ id, nickname, avatar, avatarStyle })),
    };
    this.matchCompleted(room, result);
    if (!room.practice && !room.casualRestart) {
      this.suggestPrompt(room);
      this.store.track("match_completed", now, room.matchId);
      const stagingTest = room.game === "goygoy" && ((room.match?.state as GoygoyState).contentReview ||
        (room.match?.state as GoygoyState).situations !== undefined &&
        Object.values((room.match!.state as GoygoyState).hands).flat().some(card => card.startsWith('staging-test-')));
      if (!stagingTest && !room.kelimeForfeited && !room.partialParticipation && result.reason !== "abandoned" && participants.every(seat => !seat.bot)) {
        recordMatchProgress(this.store.data, {...room,players:participants}, result, now);
      }
      this.recordRecent(room);
    }
  }

  private applyCizgi(room:Room,state:CizgiState) {
    const match=room.match!,before=match.state as CizgiState;
    match.state=state;match.version++;room.updated=this.now();
    if(before.step!==state.step){match.turnVersion=match.version;room.deadline=cizgiPhase(state)==='reveal'?null:this.now()+cizgiDuration(state);}
    if(cizgiPhase(state)==='reveal'&&cizgiPhase(before)!=='reveal'){
      this.finish(room,{winners:[],scores:{},reason:'finish'},this.now());
      room.status='playing'; // Participants control the stories' pacing before entering Aftergame.
    }
    if(cizgiPhase(state)==='reveal'&&room.players.filter(p=>!p.bot&&p.connected).every(p=>state.readiness.includes(p.id))){
      room.status='aftergame';room.deadline=null;
    }
  }

  private applyCizgiScore(room:Room,state:CizgiScoreState) {
    const match=room.match!,before=match.state as CizgiScoreState;
    match.state=state;
    match.version++;
    room.updated=this.now();
    if(state.step!==before.step){
      match.turnVersion=match.version;
      room.deadline=state.winner?null:room.updated+cizgiScoreDuration(state);
    }
    if(state.winner) this.finish(room,{winners:[state.winner],scores:state.scores,reason:'finish'},room.updated);
  }

  cizgiDrawing(id:string,roomId:string,matchId:string,chain:number,step:number,exporting=false) {
    const room=this.roomFor(id),sanction=this.store.data.suspensions[id];
    if(!room||room.id!==roomId||room.matchId!==matchId||room.game!=='cizgi'||!['playing','aftergame'].includes(room.status)||!room.match||room.interrupted||this.members(room,id)?.pending||sanction&&(sanction.until===null||sanction.until>this.now()))throw new RuleError('not_found');
    if(!Number.isSafeInteger(chain)||!Number.isSafeInteger(step)||chain<0||step<0||chain>9)throw new RuleError('not_found');
    const state=room.match.state as ActiveCizgiState;
    if(state.rule==='cizgi-2'){
      if(exporting || chain!==0 || step!==state.drawingStep || !state.drawing || !state.players.includes(id) ||
        (state.phase!=='guess' && state.phase!=='recap') || this.blocked(id,state.drawer) || room.mutedBy[id]?.includes(state.drawer))
        throw new RuleError('not_found');
      return structuredClone(state.drawing);
    }
    const entry=state.chains[chain]?.entries[step];
    if(!state.players.includes(id)||!entry||entry.kind!=='drawing'||entry.fallback||this.blocked(id,entry.player)||room.mutedBy[id]?.includes(entry.player))throw new RuleError('not_found');
    if(exporting&&(cizgiPhase(state)!=='reveal'||state.chains[chain]!.entries.some(e=>!state.consent.includes(e.player)||this.blocked(id,e.player)||room.mutedBy[id]?.includes(e.player))))throw new RuleError('not_found');
    if(cizgiPhase(state)!=='reveal'&&!(cizgiPhase(state)==='guess'&&step===state.step-1&&chain===assignedChain(state,id)))throw new RuleError('not_found');
    return structuredClone(entry.drawing);
  }

  private reportCizgi(id:string,chain:number,step:number) {
    const room=this.requireRoom(id),board=this.board(room,id);
    if(board?.kind!=='cizgi')throw new RuleError('no_game');
    const state=room.match!.state as ActiveCizgiState;
    const entry=state.rule==='cizgi-2'
      ? chain===0 && board.previous?.kind==='drawing' && board.previous.step===step && state.drawing &&
        {kind:'drawing',player:state.drawer,step,drawing:state.drawing}
      : (board.chains?.[chain]?.entries[step] ?? (board.previous?.step===step&&assignedChain(state,id)===chain?board.previous:undefined))
        && state.chains[chain]?.entries[step];
    if(!entry)throw new RuleError('invalid_action');
    const contentId=`${room.matchId}:${chain}:${step}`,reports=this.store.data.reports,now=this.now();
    const recent=reports.filter(r=>r.reporter===id&&r.created>now-86_400_000);
    if(recent.some(r=>r.contentId===contentId))return false;
    if(recent.length>=12)throw new RuleError('rate_limit');
    reports.push({id:randomUUID(),reporter:id,player:entry.player,contentId,reason:'cizgi_content',created:now,
      evidence:{id:contentId,text:JSON.stringify(entry),time:now}});
    return true;
  }

  private openGoygoyPhase(room: Room, state: GoygoyState) {
    room.deadline = this.now() + this.goygoyTiming[state.phase];
    if (state.phase === 'results') room.match!.goygoyReadyAt = this.now() + Math.min(state.result ? 12_000 : 0, this.goygoyTiming.results);
    if (state.phase === "selection") {
      const visible = Object.values(state.hands).flat();
      room.recentGoygoyMemes = [...(room.recentGoygoyMemes ?? []).filter(id => !visible.includes(id)), ...visible].slice(-208);
      const id = state.situations[state.history.length]!;
      room.recentGoygoySituations = [...(room.recentGoygoySituations ?? []).filter(previous => previous !== id), id].slice(-48);
    }
  }

  private applyGoygoy(room: Room, state: GoygoyState) {
    const match = room.match!;
    const before = match.state as GoygoyState;
    if(state.phase==='selection' && before.phase==='results') state=this.admitPending(room,state) as GoygoyState;
    match.state = state;
    match.version++;
    room.updated = this.now();
    if (state.phase !== before.phase) {
      match.turnVersion = match.version;
      match.botAt = room.updated + 500;
      this.openGoygoyPhase(room, state);
    }
    if (state.result && !before.result) {
      const deadline = room.deadline;
      this.finish(room, state.result, room.updated);
      room.status = 'playing';
      room.deadline = deadline;
    }
  }

  private tickGoygoy(room: Room, now: number) {
    const match = room.match!;
    const state = match.state as GoygoyState;
    if (state.phase === 'results') {
      if (now < this.goygoyReadyAt(room)) return false;
      const humans=room.players.filter(seat=>!seat.bot && !seat.pending && seat.connected);
      if (state.result && (humans.length > 0 && humans.every(seat=>state.readiness.includes(seat.id)) || room.deadline !== null && room.deadline <= now)) {
        room.status = 'aftergame'; room.deadline = null; room.updated = now; return true;
      }
      if (!state.result && humans.every(seat=>state.readiness.includes(seat.id))) {
        this.applyGoygoy(room, advanceGoygoy(state, randomInt));
        return true;
      }
    }
    if (room.deadline !== null && room.deadline <= now) {
      this.applyGoygoy(room, advanceGoygoy(state, randomInt));
      return true;
    }
    if (state.result || match.botAt > now) return false;
    for (const seat of room.players) {
      if (!seat.bot) continue;
      const action = goygoyBot(state, seat.id);
      if (!action) continue;
      this.applyGoygoy(room, this.games.goygoy!.apply(match.state, seat.id, action) as GoygoyState);
      return true;
    }
    return false;
  }

  private goygoyReadyAt(room:Room) {
    if (!(room.match?.state as GoygoyState)?.result) return 0;
    return room.match?.goygoyReadyAt ?? (room.deadline ?? this.now()) - this.goygoyTiming.results + Math.min(this.goygoyTiming.resultsMinimum ?? 5_000,this.goygoyTiming.results);
  }

  private reportMeme(id: string, card: string) {
    const room = this.requireRoom(id);
    const board = this.board(room, id);
    if (board?.kind !== "goygoy" || ![...board.hand, ...board.entries.map(entry => entry.meme),
      ...board.history.flatMap(round => round.entries.map(entry => entry.meme))].some(meme => meme.id === card)) {
      throw new RuleError("card_not_owned");
    }
    const {reports} = this.store.data;
    const state=room.match!.state as GoygoyState;
    const caption=state.rule==='goygoy-3'?[...state.entries,...state.history.flatMap(round=>round.entries)].find(entry=>entry.id===card):undefined;
    const contentId=caption?`${room.matchId??room.id}:${card}`:card;
    const now = this.now();
    const recent = reports.filter(report => report.reporter === id && report.created > now - 86_400_000);
    if (recent.some(report => report.contentId === contentId)) return false;
    if (recent.length >= 12) throw new RuleError("rate_limit");
    reports.push({id:randomUUID(), reporter:id, player:caption?.owner??`goygoy:${card}`, contentId, reason:"goygoy_content", created:now, evidence:caption?.caption?{id:contentId,text:caption.caption,time:now}:null});
    return true;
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
    delete room.promptResponses;
    room.prompt = prompt;
    room.promptKind = "icebreaker";
  }

  private requestNextRound(room: Room, id: string, ready: boolean) {
    if (room.game === "goygoy") throw new RuleError("goygoy_phase");
    if (room.status !== 'playing' || !this.board(room,id)?.roundResult) throw new RuleError('round_in_progress');
    room.rematch = room.rematch.filter(player => player !== id);
    if (ready) room.rematch.push(id);
    if (room.players.filter(seat => !seat.pending && !seat.bot && seat.connected).every(seat => room.rematch.includes(seat.id))) this.nextRound(room);
  }

  private nextRound(room: Room) {
    const match = room.match;
    if (
      !match ||
      room.status !== "playing" ||
      !this.board(room, room.host)?.roundResult
    )
      throw new RuleError("round_in_progress");
    if (room.game === "okey" && this.board(room, room.host)?.result) {
      // Completion was recorded at the winning move. Do not award statistics twice.
      room.rematch = [];
      room.status = "aftergame";
      room.deadline = null;
      room.updated = this.now();
      return;
    }
    room.rematch = [];
    match.state = this.games[room.game]!.next(this.admitPending(room,match.state));
    match.version++;
    match.turnVersion = match.version;
    match.move = {version: match.version, action: "deal"};
    if (room.game === "renk") match.moves = [...(match.moves ?? []).slice(-7), match.move];
    match.botAt = this.now() + (room.game === "renk" ? unoBotPaceMs : 500);
    room.deadline = this.now() + this.turnDuration(room);
    delete room.promptResponses;
    room.prompt = null;
    room.promptKind = null;
  }

  private admitPending(room:Room,state:unknown) {
    const pending=room.players.filter(seat=>seat.pending&&seat.connected);
    const join=this.games[room.game]?.joinRound;
    if(!pending.length||!join) return state;
    const next=join(state,pending.map(seat=>seat.id),pending.filter(seat=>!seat.bot).map(seat=>seat.id));
    const round=this.games[room.game]!.project(next,room.host,room.match!.version).round;
    for(const seat of pending) {delete seat.pending;(room.match!.joinedRound??={})[seat.id]=round;}
    if(room.game==='kelime') room.match!.kelimeRoster=[...(room.match!.kelimeRoster??[]),...structuredClone(pending)];
    room.partialParticipation=true;
    return next;
  }

  private switchOptions(room: Room): GameId[] {
    const humans = room.players.filter(player => !player.bot);
    if (room.status !== "aftergame" || room.practice || !humans.length ||
        humans.some(player => !player.connected) || !this.compatible(room)) return [];
    return gameIds.filter(game => game !== room.game && this.games[game] &&
      (game!=='kelime'||this.releaseFeatures.kelime) && (game!=='cizgi'||this.releaseFeatures.cizgi) &&
      (game !== "okey" || humans.length <= 4) && (game !== "goygoy" || humans.length <= goygoyMaxPlayers && this.goygoyAvailable(Math.max(humans.length, goygoyMinPlayers))));
  }

  private switchGame(id: string, {game, stay, poll}: Extract<Command, {type: "room.switch"}>) {
    const room = this.requireRoom(id);
    if (!this.switchOptions(room).includes(game)) throw new RuleError("rematch_unavailable");
    const humans = room.players.filter(player => !player.bot);
    const now = this.now();
    const activePoll = room.switchPollUntil !== undefined && room.switchPollUntil > now;
    if (activePoll ? poll !== room.switchPollUntil || game !== room.switchPollGame : poll !== undefined || stay) {
      throw new RuleError("stale_state");
    }
    if (!activePoll) {
      room.switchVotes = {};
      room.switchPollUntil = now + 90_000;
      room.switchPollGame = game;
    }
    const votes = room.switchVotes ??= {};
    const choice = stay ? room.game : game;
    if (votes[id] === choice) return;
    votes[id] = choice;
    room.updated = now;
    if (!humans.every(player => votes[player.id] === game)) return;
    if (room.interrupted) room.previousInterruption = {game: room.game, scores: this.board(room, id)?.scores ?? {}};
    room.game = game;
    if (game !== "renk") { delete room.sevenZero; delete room.stacking; }
    else if (room.stacking === undefined) room.stacking=true;
    if (game !== "okey") delete room.circularSequences;
    else if(room.circularSequences === undefined) room.circularSequences=true;
    if (game !== "goygoy") delete room.goygoyMode;
    if (game !== "cizgi") {
      delete room.cizgiPace;
      delete room.cizgiMode;
      delete room.cizgiTarget;
    }
    room.capacity = game === "okey" ? 4 : Math.max(humans.length, game === "cizgi" ? 3 : game === "goygoy" ? goygoyMinPlayers : 2);
    if (game === "kelime") { room.kelime ??= {...defaultKelimeSettings}; room.length="quick"; }
    if (game === "goygoy") {
      room.mode = "classic";
      room.length = "standard";
      delete room.beginner;
    } else {
      room.mode = room.capacity === 4 && room.mode === "teams" ? "teams" :
        room.capacity === 2 ? "duel" : room.capacity === 3 ? "trio" : "classic";
      if (room.length === "extended") room.length = "quick";
    }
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
    delete room.switchPollGame;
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

  private vote(id: string, continuation = false, ready = true) {
    const room = this.requireRoom(id);
    if (room.status === 'aftergame' && !ready) { room.rematch=room.rematch.filter(player=>player!==id); return; }
    if (
      room.status !== "aftergame" ||
      (continuation ? room.cizgiMode==='score' || !room.interrupted || room.players.length >= room.capacity : room.interrupted || !lobbyCanStart(room)) ||
      room.players.some(player => !player.bot && !player.connected) ||
      !this.compatible(room)
    )
      throw new RuleError("rematch_unavailable");
    const unavailable = this.startUnavailable(room);
    if (unavailable) throw new RuleError(unavailable);
    if (room.rematch.includes(id)) return;
    room.rematch.push(id);
    if (!room.practice) this.store.track('rematch_requested', this.now(), room.matchId);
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

  override leave(id: string) {
    const room = this.roomFor(id);
    if (room?.game === "kelime" && room.status === "playing" && room.match && ((room.match.state as KelimeState).lives[id]! > 0 || (room.match.state as KelimeState).party && (room.match.state as KelimeState).players.includes(id))) {
      const before = this.board(room,id)!;
      room.kelimeForfeited = true;
      room.match.state = forfeitKelime(room.match.state as KelimeState,id,randomInt);
      room.match.version++;
      room.match.turnVersion = room.match.version;
      const after = this.board(room,id)!;
      if (after.result) this.finish(room,after.result,this.now());
      else if (before.turn === id) room.deadline=this.now()+this.turnDuration(room);
    }
    return super.leave(id);
  }

  protected override abandon(room: Room) {
    if (room.game === "kelime") return;
    if (room.game === "okey" && room.match && this.board(room, room.host)?.result) {
      // A departure during the reveal cannot turn a completed match into an abandonment.
      super.abandon(room);
      return;
    }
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
      const board = this.board(room, room.host);
      if (board?.kind !== "renk" || board.roundResult) continue;
      const scheduled = declarationUntil ?? (this.members(room, board.turn)?.bot ? botAt
        : board.swapPending ? room.deadline ?? Infinity : Infinity);
      next = Math.min(next, scheduled);
    }
    return next;
  }

  override tick(onlyUnoActions = false) {
    let changed = !onlyUnoActions && super.tick();
    const now = this.now();
    if(!onlyUnoActions&&now>=this.telemetryFlushAt) {
      if(this.kelimeTelemetry.flush(this.store.data.kelimeRarityStatistics??={},this.store.data.kelimeAnswerFeedback??={}))changed=true;
      this.telemetryFlushAt=now+30_000;
    }
    for (const room of this.rooms.values()) {
      if (room.status !== "playing" || !room.match) continue;
      if(room.game==='cizgi'){
        if(onlyUnoActions)continue;
        const state=room.match.state as ActiveCizgiState;
        if(state.rule==='cizgi-2'){
          const connected=room.players.filter(seat=>seat.connected&&!seat.bot&&!seat.pending);
          const seatCount=room.players.filter(seat=>seat.connected || now-(room.disconnected[seat.id]??now)<this.grace).length;
          if(seatCount<2){
            if(connected.length) this.abandon(room);
            else this.deleteRoom(room);
            changed=true;
          }else if(room.deadline!==null&&room.deadline<=now){
            const available=connected.map(seat=>seat.id);
            this.applyCizgiScore(room,advanceCizgiScore(state,available,randomInt));changed=true;
          }
        }else if(room.deadline!==null&&room.deadline<=now){this.applyCizgi(room,advanceCizgi(state));changed=true;}
        else if(cizgiPhase(state)==='reveal'&&(room.players.every(p=>p.bot||!p.connected)||now-room.updated>=30*60_000)){room.status='aftergame';room.updated=now;changed=true;}
        continue;
      }
      if (room.game === "goygoy") {
        if (!onlyUnoActions && this.tickGoygoy(room, now)) changed = true;
        continue;
      }
      const { botAt, declarationUntil } = room.match;
      const board = this.board(room, room.host)!;
      if (board.kind === 'kelime' && board.party?.jury) {
        if (room.deadline !== null && room.deadline <= now) {
          this.apply(room, board.party.jury.submitter, {type:'kelime.jury.timeout'});
          changed = true;
        }
        continue;
      }
      const swapExpired = board.kind === "renk" && board.swapPending && room.deadline !== null && room.deadline <= now;
      if (onlyUnoActions && (room.game !== "renk" || (declarationUntil === undefined
        ? !swapExpired && (botAt > now || !this.members(room, board.turn)?.bot)
        : declarationUntil > now))) continue;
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
          if ((!seat || (!seat.bot && !seat.connected)) && room.game !== "kelime" && !(board.kind === "renk" && board.swapPending)) continue;
          if (seat?.bot && botAt > now) continue;
          const expired = room.deadline !== null && room.deadline <= now;
          const botTurn = seat?.bot && botAt <= now;
          if (!botTurn && (!expired || onlyUnoActions && !swapExpired)) continue;
          const engine = this.games[room.game]!;
          const action = botTurn ? engine.bot(room.match.state) : engine.timeout(room.match.state);
          if (!action) throw new RuleError("no_automatic_action");
          this.apply(room, board.turn, action);
        }
        if (
          room.status === "playing" &&
          !(board.kind === "renk" && board.swapPending) &&
          room.deadline !== null &&
          room.deadline <= now
        )
          room.deadline = now + this.turnDuration(room);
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
