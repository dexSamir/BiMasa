export const languages = ['tr', 'az', 'en'] as const;
export type Language = typeof languages[number];
export const avatars = ['fox', 'panda', 'owl', 'cat', 'bear', 'rabbit'] as const;
export type Avatar = typeof avatars[number];
export type GameId = 'renk' | 'okey';
export type ModeId = 'duel' | 'trio' | 'classic' | 'teams';
export type MatchLength = 'quick' | 'standard';
export type QueueOptions = {
  game: GameId;
  mode: ModeId;
  capacity?: number;
  chat: boolean;
  challenges?: boolean;
  language: Language;
  length?: MatchLength;
};
export const profileTones = ['forest', 'clay', 'slate'] as const;
export const playStyles = ['casual', 'competitive', 'social'] as const;
export type ProfileDetails = {
  bio: string;
  interests: string[];
  preferredLanguages: Language[];
  favorites: GameId[];
  playStyle?: typeof playStyles[number];
  tone: typeof profileTones[number];
  share: boolean;
  weeklyRanking?: boolean;
};
export type MatchStatistics = {played: number; wins: number};
export type PlayerStatistics = Partial<Record<GameId, MatchStatistics>>;
export type RecentMatchStats = {
  since: number;
  friendMatches: number;
  rematches: number;
  lastMatch: {game: GameId; result: 'win' | 'loss' | 'draw'; time: number};
};
export type DailyTask = GameId | 'friend' | 'human';
export type ActivityView = {
  serverNow: number;
  daily: {task: DailyTask; resetAt: number; completed: boolean};
  weekly: {
    start: number;
    enabled: boolean;
    rows: Array<{player: Pick<Profile, 'id' | 'nickname' | 'avatar'>; stats: MatchStatistics; games: PlayerStatistics; self: boolean}>;
  };
};
export type SocialProfile = Pick<Profile, 'id' | 'nickname' | 'avatar'> & {
  details?: ProfileDetails;
  statistics?: PlayerStatistics;
  recentStats?: RecentMatchStats;
  watchable?: true;
};
export type Profile = { id: string; nickname: string; avatar: Avatar; language: Language; recentAllowed?: boolean };
export type SessionResponse = {profile: Profile | null; authMode: 'local' | 'supabase'};
export type Seat = Pick<Profile, 'id' | 'nickname' | 'avatar'> & { bot: boolean; connected: boolean; ready: boolean; reconnectUntil?: number };
export type Message = {
  id: string;
  author: Pick<Profile, 'id' | 'nickname' | 'avatar'>;
  text: string;
  time: number;
  replyTo?: string;
  prompt?: number;
  challenge?: {id: string; promptId: string; choice?: number; prediction?: {peer: string; role: 'guess' | 'preference'}};
  reactions: Record<string, string[]>;
};
export const tableReactions = ['😄', '👏', '🔥', '😮', '❤️', '😂'] as const;
export type TableReaction = {
  id: string;
  from: string;
  to: string;
  reaction: typeof tableReactions[number];
  time: number;
};
export type SocialMoments = {
  targets: string[];
  commonGround?: {player: string; kind: 'interest' | 'language' | 'game'; value: string};
  reactions: TableReaction[];
};
export const challengeCategories = ['get-to-know', 'fun', 'dilemma', 'prediction', 'dare'] as const;
export type ChallengeCategory = typeof challengeCategories[number];
export const challengeEmojis = ['😄', '😂', '😮', '😎', '🤔', '👏', '🔥', '🎉', '💚', '✨', '🙈', '🤝'] as const;
export type ChallengeAnswer = {text: string} | {choice: number} | {emojis: readonly typeof challengeEmojis[number][]};
export type AftergameChallenge = {
  matchId: string;
  stage: 'available' | 'active' | 'shared' | 'skipped';
  sharedTable: boolean;
  optedIn: boolean;
  canVolunteer: boolean;
  volunteered: boolean;
  controller?: string;
  nextController?: string;
  responder?: string;
  challengeId?: string;
  promptId?: string;
  messageId?: string;
  canAnswer: boolean;
  canSkip?: boolean;
  canReroll?: boolean;
  submitted?: boolean;
  participants?: string[];
  reveal?: {guess: number; preference: number};
  choiceCounts?: number[];
};
export type Friend = Pick<Profile, 'id' | 'nickname' | 'avatar'> & { connected: boolean };
export type FriendRequest = { player: Friend; incoming: boolean };
export type Color = 'red' | 'yellow' | 'green' | 'blue';
export type TileColor = 'red' | 'yellow' | 'blue' | 'black';
export type Card = { id: string; color: Color | null; kind: 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'; number?: number };
export type Tile = { id: string; color: TileColor | null; number: number | null; joker?: boolean };
export type GameResult = { winners: string[]; scores: Record<string, number>; reason: 'finish' | 'draw' | 'abandoned'; roundWinner?: string };
export type CardAction =
  | {type:'play'; id:string; color?:Color; declare?:boolean}
  | {type:'chooseColor'; color:Color}
  | {type:'draw'|'pass'|'declare'|'catch'|'accept'|'challenge'};
export type TileAction = {type:'draw'|'take'} | {type:'discard'|'finish'; id:string} | {type:'indicator'};
export type GameAction = CardAction | TileAction;
export type TableMove = {
  version: number;
  action: GameAction['type'] | 'deal' | 'unoPenalty';
  actionId?: string;
  actor?: string;
  draws?: Array<{player: string; count: number}>;
  fromDiscard?: string;
  skipped?: string;
  penaltyTarget?: string;
  penalty?: "draw2" | "wild4" | "uno";
  activeColor?: Color;
  direction?: 1 | -1;
  card?: Pick<Card, 'kind' | 'color' | 'number'>;
  declared?: boolean;
  completed?: boolean;
};

type GameBase = {
  move?: TableMove;
  version: number;
  rule: string;
  turn: string;
  counts: Record<string, number>;
  stock: number;
  round: number;
  result: GameResult | null;
  scores: Record<string, number>;
  roundResult: GameResult | null;
  legal: string[];
};
export type RenkView = GameBase & {
  kind: 'renk';
  moves?: TableMove[];
  hand: Card[];
  top: Card;
  color: Color | null;
  direction: 1 | -1;
  drawn: string | null;
  penalty: boolean;
  vulnerable: string | null;
  catchOpensAt?: number;
  declarationUntil?: number;
  playable: string[];
  lastChallenge?: {by:string; against:string; succeeded:boolean} | null;
};
export type OkeyWinningHand = {
  player: string;
  kind: 'melds' | 'pairs';
  groups: Array<{
    kind: 'set' | 'run' | 'pair';
    tiles: Array<{ tile: Tile; as: { color: TileColor; number: number } }>;
  }>;
  discard: Tile;
  jokerDiscard: boolean;
  debit: number;
  charged: string[];
  before: Record<string, number>;
};
export type OkeyView = GameBase & {
  kind: 'okey';
  hand: Tile[];
  indicator: Tile;
  joker: Pick<Tile, 'number' | 'color'>;
  discards: Record<string, Tile[]>;
  takingFrom: string;
  revealed?: Record<string, Tile[]>;
  winningHand?: OkeyWinningHand;
  drawCause?: 'empty_stock' | 'no_stock_progress';
};
export type GameView = RenkView | OkeyView;
export type SpectatorView = {
  game: GameId;
  players: Array<Pick<Seat, 'id' | 'nickname' | 'avatar' | 'bot'>>;
  turn: string | null;
  result: Pick<GameResult, 'winners' | 'reason'> | null;
  roundComplete?: true;
  lastMove?: Pick<TableMove, 'action'> & {actor: string};
  board: {top: Pick<Card, 'kind' | 'color' | 'number'>} |
    {indicator: Pick<Tile, 'color' | 'number'>; discards: Record<string, Pick<Tile, 'color' | 'number'>>};
};
export type RoomView = QueueOptions & {
  id: string;
  code: string | null;
  capacity: number;
  matchmaking?: boolean;
  host: string;
  practice: boolean;
  casualRestart?: boolean;
  canContinue?: boolean;
  groupRequeueVotes?: string[];
  switchVotes?: Record<string, GameId>;
  switchPollUntil?: number;
  previousInterruption?: {game: GameId; scores: Record<string, number>};
  promptHidden?: boolean;
  status: 'waiting' | 'ready' | 'playing' | 'aftergame';
  players: Seat[];
  board: GameView | null;
  messages: Message[];
  hiddenMessageAuthors?: string[];
  socialMoments?: SocialMoments;
  aftergameChallenge?: AftergameChallenge;
  spectatorsAllowedByYou?: boolean;
  typing: string[];
  deadline: number | null;
  turnDurationMs?: number;
  rackKey?: string;
  rematch: string[];
  prompt: number | null;
  promptKind: 'icebreaker' | 'winner' | 'revenge' | null;
  liked: string[];
  connectionUnavailable?: string[];
  revengeRepresentative?: string;
  revengeVote?: string;
  awards: Record<string, number>;
};
export type SessionView = {
  serverNow: number;
  profile: Profile;
  online: number;
  queue: (QueueOptions & { since: number }) | null;
  room: RoomView | null;
  friends: Friend[];
  requests: FriendRequest[];
  recent: Friend[];
  unread: Record<string, number>;
  mutedDirect?: string[];
};
export type Command =
  | ({ type: 'queue.join' | 'room.create' | 'room.practice' } & QueueOptions)
  | { type: 'queue.cancel' | 'room.leave' | 'room.ready' | 'room.start' | 'room.bot.add' | 'room.bot.fill' | 'room.rematch' | 'room.next' | 'chat.typing' | 'prompt.dismiss' | 'prompt.clear' | 'room.continue' | 'room.requeue' | 'room.stay' }
  | { type: 'room.bot.remove'; bot: string }
  | { type: 'room.challenges'; enabled: boolean }
  | { type: 'room.spectators'; roomId: string; enabled: boolean }
  | { type: 'room.join'; code: string; viaLink?: boolean; inviteRoom?: string }
  | { type: 'room.switch'; game: GameId; stay?: boolean; poll?: number }
  | { type: 'game.action'; roomId: string; version: number; actionId: string; action: GameAction }
  | { type: 'chat.send'; text: string; replyTo?: string; prompt?: number }
  | { type: 'chat.react'; message: string; reaction: string }
  | { type: 'social.react'; player: string; reaction: TableReaction['reaction'] }
  | { type: 'social.like' | 'friend.request' | 'friend.accept' | 'friend.remove' | 'social.block' | 'social.mute' | 'dm.hide' | 'friend.invite'; player: string }
  | { type: 'dm.read'; player: string; message: string }
  | { type: 'dm.mute'; player: string; muted: boolean }
  | { type: 'social.report'; player: string; reason: string; message?: string }
  | { type: 'prompt.choose'; prompt: number; kind: 'icebreaker' | 'winner' | 'revenge' }
  | { type: 'challenge.opt'; matchId: string; participating: boolean; volunteer?: boolean }
  | { type: 'challenge.select'; matchId: string; category: ChallengeCategory | 'surprise' | 'confession' | 'thoughtful'; after?: string }
  | { type: 'challenge.reroll' | 'challenge.skip'; matchId: string; challengeId: string }
  | ({ type: 'challenge.answer'; matchId: string; challengeId: string } & ChallengeAnswer)
  | { type: 'revenge.nominate'; player: string }
  | { type: 'award.send'; player: string; award: number }
  | { type: 'dm.send'; player: string; text: string; replyTo?: string }
  | { type: 'analytics'; name: 'landing_visit' | 'game_selected' };
export type Ack = { ok: true } | { ok: false; error: string };
export type DirectView = { player: string; messages: Message[] };
export type DirectNotice = Pick<Message, 'id' | 'author' | 'text'>;
export type Invite = { by: string; nickname: string; code: string };
export const seatCount: Record<ModeId, number> = {duel: 2, trio: 3, classic: 4, teams: 4};

export function lobbyCanStart(room: Pick<RoomView, 'game' | 'mode' | 'capacity' | 'players'>) {
  const fixed = room.game === 'okey' || room.mode === 'teams'
  return room.players.length >= (fixed ? room.capacity : 2) && room.players.length <= room.capacity &&
    room.players.every(player => player.connected)
}
