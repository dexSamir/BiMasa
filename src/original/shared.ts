export const languages = ['tr', 'az', 'en'] as const;
export type Language = typeof languages[number];
export const avatarCategories = {
  starters: ['fox', 'panda', 'owl', 'cat', 'bear', 'rabbit'],
  animals: ['dog', 'raccoon', 'koala', 'sloth', 'otter', 'tiger', 'lion', 'zebra', 'giraffe', 'elephant', 'hippo', 'cow', 'pig', 'sheep', 'goat', 'deer', 'hedgehog', 'squirrel'],
  birds: ['penguin', 'duck', 'chick', 'parrot', 'flamingo', 'eagle', 'toucan', 'peacock'],
  water: ['frog', 'turtle', 'octopus', 'whale', 'shark', 'seahorse', 'jellyfish', 'crab'],
  fantasy: ['dragon', 'unicorn', 'ghost', 'yeti', 'mushroom', 'slime', 'cyclops', 'bat'],
  food: ['apple', 'avocado', 'strawberry', 'orange', 'lemon', 'peach', 'donut', 'cupcake'],
  space: ['robot', 'antenna', 'rover', 'astronaut', 'alien', 'moon', 'planet', 'star'],
} as const;
export const avatars = [...avatarCategories.starters, ...avatarCategories.animals, ...avatarCategories.birds,
  ...avatarCategories.water, ...avatarCategories.fantasy, ...avatarCategories.food, ...avatarCategories.space] as const;
export type Avatar = typeof avatars[number];
export const avatarStyleOptions = {
  background: ['natural', 'forest', 'clay', 'ocean', 'lavender', 'night', 'gold'],
  pattern: ['plain', 'dots', 'rings'],
  expression: ['classic', 'happy', 'wink', 'surprised'],
  accessory: ['none', 'glasses', 'flower', 'bow', 'cap'],
  frame: ['none', 'cream', 'lime', 'copper', 'silver'],
} as const;
export type AvatarStyle = {[Field in keyof typeof avatarStyleOptions]?: typeof avatarStyleOptions[Field][number]};
export const profileBanners = ['none', 'linen', 'sunset', 'coast', 'night'] as const;
export const profileBadges = ['firstMatch', 'firstWin', 'regular', 'goygoyStar', 'wordsmith'] as const;
export const gameIds = ['renk', 'okey', 'goygoy', 'kelime', 'cizgi'] as const;
export type GameId = typeof gameIds[number];
export const goygoyMinPlayers = 3;
export const goygoyMaxPlayers = 8;
export const goygoyHandSize = 7;
export function goygoyHandSizeFor(length: MatchLength) {
  void length;
  return goygoyHandSize;
}
export const goygoyRounds = {quick:3, standard:5, extended:7} as const;
export function goygoyCardsNeeded(players: number, length: MatchLength) {
  return players * (goygoyHandSizeFor(length) + goygoyRounds[length] - 1);
}
export type ModeId = 'duel' | 'trio' | 'classic' | 'teams';
export type MatchLength = 'quick' | 'standard' | 'extended';
export type KelimeSettings = {mode?:'classic'|'party'; lives: number; turnSeconds: 5 | 10 | 15 | 20 | 30; difficulty: 'easy' | 'medium' | 'hard' | 'mixed'};
export const rarityTiers = ['common','uncommon','rare','legendary'] as const;
export type RarityTier = typeof rarityTiers[number];
export const kelimePartyRules = {rounds:5, points:{common:10,uncommon:25,rare:50,legendary:100}, survivorBonus:50, predictionBonus:5, turnSeconds:[12,8], jurySeconds:5, juryQuorum:2} as const;
export type KelimeAnswer = {id:string; text:string; player:string; tier?:RarityTier; points?:number; total?:number; jury?:true};
export type DailyKelimeView = {date:string; serverNow:number; resetAt:number; started:boolean; complete:boolean; index:number; total:number; deadline:number|null; question?:{text:string}; results:Array<{tier:RarityTier|null;points:number}>};
export const defaultKelimeSettings: KelimeSettings = {lives:3, turnSeconds:20, difficulty:'mixed'};
export const cizgiScoreTargets = [50, 100, 150] as const;
export const defaultCizgiScoreTarget = 100;
export type CizgiMode = 'chain' | 'score';
export type CizgiScoreTarget = typeof cizgiScoreTargets[number];
export type QueueOptions = {
  cizgiPace?: 'relaxed' | 'normal' | 'quick';
  cizgiMode?: CizgiMode;
  cizgiTarget?: CizgiScoreTarget;
  goygoyMode?:'cards'|'writing';
  stacking?: boolean; circularSequences?: boolean; sevenZero?: boolean;
  kelime?: KelimeSettings;
  game: GameId;
  mode: ModeId;
  capacity?: number;
  chat: boolean;
  challenges?: boolean;
  language: Language;
  length?: MatchLength;
  beginner?: boolean;
};
export const profileTones = ['forest', 'clay', 'slate'] as const;
export const playStyles = ['casual', 'competitive', 'social'] as const;
export const chatThemePresets = ['bimasa', 'night', 'lavender', 'sunset', 'ocean', 'coffee', 'cherry', 'minimal'] as const;
export const chatThemePatterns = ['plain', 'dots', 'lines'] as const;
export const chatBubbleStyles = ['rounded', 'compact'] as const;
export type ChatTheme = {
  preset: typeof chatThemePresets[number];
  background?: string;
  incoming?: string;
  outgoing?: string;
  accent?: string;
  pattern?: typeof chatThemePatterns[number];
  bubble?: typeof chatBubbleStyles[number];
};
export type ProfileDetails = {
  bio: string;
  interests: string[];
  preferredLanguages: Language[];
  favorites: GameId[];
  playStyle?: typeof playStyles[number];
  tone: typeof profileTones[number];
  share: boolean;
  showFollowCounts?: boolean;
  banner?: typeof profileBanners[number];
  badge?: typeof profileBadges[number];
  weeklyRanking?: boolean;
};
export type MatchStatistics = {played: number; wins: number; draws?: number; losses?: number};
export type PlayerStatistics = Partial<Record<GameId, MatchStatistics>>;
export function earnedProfileBadges(stats?: PlayerStatistics): typeof profileBadges[number][] {
  const rows = Object.values(stats ?? {});
  return [
    ...(rows.some(game => game.played > 0) ? ['firstMatch'] as const : []),
    ...(rows.some(game => game.wins > 0) ? ['firstWin'] as const : []),
    ...(rows.reduce((total,game)=>total+game.played,0)>=10 ? ['regular'] as const : []),
    ...((stats?.goygoy?.wins??0)>=3 ? ['goygoyStar'] as const : []),
    ...((stats?.kelime?.wins??0)>=3 ? ['wordsmith'] as const : []),
  ];
}
export type RecentMatchStats = {
  since: number;
  friendMatches: number;
  rematches: number;
  winningStreak?: {count: number; exact: boolean};
  lastMatch: {game: GameId; result: 'win' | 'loss' | 'draw' | 'completed'; time: number};
};
export type DailyTask = GameId | 'friend' | 'human';
export type ActivityView = {
  serverNow: number;
  daily: {task: DailyTask; resetAt: number; completed: boolean};
  weekly: {
    start: number;
    enabled: boolean;
    rows: Array<{player: PlayerIdentity; stats: MatchStatistics; games: PlayerStatistics; self: boolean}>;
  };
};
export type SocialProfile = PlayerIdentity & {
  username?:string;
  details?: ProfileDetails;
  statistics?: PlayerStatistics;
  recentStats?: RecentMatchStats;
  watchable?: true;
  relationship?: {following: boolean; canFollow: boolean; canRequestFriend: boolean};
  followCounts?: {followers: number; following: number};
};
export type PublicProfileSettings={username:string;visible:boolean;title?:typeof profileBadges[number]};
export type PushPreferences={enabled:boolean;follows:boolean;invites:boolean;activity:boolean;quietStart:number;quietEnd:number;timeZone:string};
export type PublicPlayerProfile=Pick<Profile,'nickname'|'avatar'|'avatarStyle'> & {canBlock?:boolean;username:string;bio:string;interests:string[];favorites:GameId[];badges:typeof profileBadges[number][];title?:typeof profileBadges[number];banner?:typeof profileBanners[number]};
export type Profile = { id: string; nickname: string; avatar: Avatar; avatarStyle?: AvatarStyle; language: Language; recentAllowed?: boolean; chatTheme?: ChatTheme };
export type PlayerIdentity = Pick<Profile, 'id' | 'nickname' | 'avatar' | 'avatarStyle'>;
export type SessionResponse = {profile: Profile | null; authMode: 'local' | 'supabase'; googleLinked?: boolean};
export type Seat = PlayerIdentity & { bot: boolean; connected: boolean; ready: boolean; reconnectUntil?: number; pending?:true };
export type Message = {
  id: string;
  author: PlayerIdentity;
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
export type Friend = PlayerIdentity & { connected: boolean };
export type FriendRequest = { player: Friend; incoming: boolean };
export type FollowNotification = {
  id: string;
  follower: PlayerIdentity;
  time: number;
  read: boolean;
  following: boolean;
  canFollow: boolean;
};
export type Color = 'red' | 'yellow' | 'green' | 'blue';
export type TileColor = 'red' | 'yellow' | 'blue' | 'black';
export type Card = { id: string; color: Color | null; kind: 'number' | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4'; number?: number };
export const unoDeclarationMs = 2_000;
export type Tile = { id: string; color: TileColor | null; number: number | null; joker?: boolean };
export type GameResult = { winners: string[]; scores: Record<string, number>; reason: 'finish' | 'draw' | 'abandoned'; roundWinner?: string };
export type CompletedTableResult = { game: GameId; version: number; result: GameResult; players: PlayerIdentity[] };
export type CardAction =
  | {type:'play'; id:string; color?:Color; declare?:boolean; bluff?:boolean}
  | {type:'chooseColor'; color:Color}
  | {type:'chooseSwap'; player:string}
  | {type:'draw'|'pass'|'declare'|'catch'|'accept'|'challenge'};
export type TileAction = {type:'draw'|'take'} | {type:'discard'|'finish'; id:string} | {type:'indicator'};
export type GoygoyRating = {entry: string; rating: number | null};
export type GoygoyAction =
  | {type:'goygoy.caption';text:string}
  | {type: 'goygoy.submit'; card: string}
  | {type: 'goygoy.favorite'; entry: string | null}
  | {type: 'goygoy.vote'; ratings: GoygoyRating[]}
  | {type: 'goygoy.ready'; ready?: boolean};
export type KelimeAction = {type:'kelime.answer'; text:string} | {type:'kelime.skip'} | {type:'kelime.jury'; approve:boolean} | {type:'kelime.predict'; tier:RarityTier} | {type:'kelime.jury.timeout'};
export type GameAction = CardAction | TileAction | GoygoyAction | KelimeAction | CizgiAction;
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
  handTransfer?: {kind: 'swap' | 'rotate'; players: string[]; direction: 1 | -1};
  kelimeTimeout?: true;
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
  stacking?: boolean; circularSequences?: boolean; sevenZero?: boolean;
  teammate?: {player: string; hand: Card[]};
  swapPending?: {actor:string; targets:string[]} | null;
  moves?: TableMove[];
  hand: Card[];
  top: Card;
  color: Color | null;
  direction: 1 | -1;
  drawn: string | null;
  penalty: boolean;
  penaltyCount?: number;
  vulnerable: string | null;
  declarationUntil?: number;
  playable: string[];
  challengeProof?:Card[];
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
  circularSequences?: boolean;
  hand: Tile[];
  indicator: Tile;
  joker: Pick<Tile, 'number' | 'color'>;
  discards: Record<string, Tile[]>;
  takingFrom: string;
  revealed?: Record<string, Tile[]>;
  winningHand?: OkeyWinningHand;
  drawCause?: 'empty_stock' | 'no_stock_progress';
};
export type GoygoyText = {tr: string; en: string; az?: string};
export type GoygoyMeme = {id: string; asset: string; caption: GoygoyText; originalCaption?:true; credit?: {text: string; url: string}};
export type GoygoyEntry = {id: string; meme: GoygoyMeme};
export type GoygoyScoredEntry = GoygoyEntry & {owner: string; score: number; votes: number; qualified: boolean};
export type GoygoyView = GameBase & {
  kind: 'goygoy';
  phase: 'selection' | 'voting' | 'results';
  rounds: number;
  situation: {id: string; text: GoygoyText};
  hand: GoygoyMeme[];
  entries: GoygoyEntry[];
  eligible: string[];
  completed: string[];
  history: Array<{situation: {id: string; text: GoygoyText}; entries: GoygoyScoredEntry[]}>;
};
export type KelimeView = GameBase & {
  kind:'kelime'; hand:never[]; question:{id:string; text:string; category:string}; cycle:1|2;
  lives:Record<string,number>; excluded:string[]; eliminated:string[];
  used:KelimeAnswer[]; ranking:string[];
  party?: {upcoming?:string[]; rounds:number; lastAnswer?:KelimeAnswer; jury?:{text:string; submitter:string; eligible:string[]; voted:string[]; ownVote?:boolean}; prediction?:RarityTier; bonus?:{player:string;points:number;round:number}};
};
export type GameView = RenkView | OkeyView | GoygoyView | KelimeView | CizgiView;
export type SpectatorView = {
  game: GameId;
  players: Array<PlayerIdentity & Pick<Seat, 'bot'>>;
  turn: string | null;
  result: Pick<GameResult, 'winners' | 'reason'> | null;
  roundComplete?: true;
  lastMove?: Pick<TableMove, 'action'> & {actor: string};
  board: {top: Pick<Card, 'kind' | 'color' | 'number'>} |
    {indicator: Pick<Tile, 'color' | 'number'>; discards: Record<string, Pick<Tile, 'color' | 'number'>>} |
    {situation: GoygoyText; phase: GoygoyView['phase']} |
    {question:string; cycle:1|2; lives:Record<string,number>; used:string[]};
};
export type RoomView = QueueOptions & {
  settingsRevision?: number;
  directChallenge?: boolean;
  id: string;
  code: string | null;
  capacity: number;
  matchmaking?: boolean;
  searchSince?: number;
  host: string;
  practice: boolean;
  casualRestart?: boolean;
  canContinue?: boolean;
  groupRequeueVotes?: string[];
  switchVotes?: Record<string, GameId>;
  switchPollUntil?: number;
  switchPollGame?: GameId;
  goygoyUnavailable?: boolean;
  switchGames?: GameId[];
  idleMinutes?: number;
  completedResult?: CompletedTableResult;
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
  turnVersion?: number;
  rackKey?: string;
  resultReadyAt?:number;
  rematch: string[];
  prompt: number | null;
  promptKind: 'icebreaker' | 'winner' | 'revenge' | null;
  liked: string[];
  connectionUnavailable?: string[];
  revengeRepresentative?: string;
  revengeVote?: string;
  awards: Record<string, number>;
};
export type ChallengePreview = { game: GameId; openSeats: number };

export type PublicTable = { id: string; game: GameId; capacity?: number; hostName?: string; beginner?: boolean; humans: number; openSeats: number; status: 'waiting' | 'ready' | 'playing' };
export type SessionView = {
  serverNow: number;
  sequence?: number;
  publicWatches?: Record<string, string>;
  profile: Profile;
  online: number;
  queue: (QueueOptions & { since: number }) | null;
  practiceSearch?: { available: boolean };
  liveTables?: PublicTable[];
  friendActivityEnabled?: boolean;
  room: RoomView | null;
  friends: Friend[];
  requests: FriendRequest[];
  recent: Friend[];
  unread: Record<string, number>;
  readReceiptsEnabled?: boolean;
  directPreviews?: Record<string, Pick<Message, 'text' | 'time'>>;
  mutedDirect?: string[];
  followNotifications?: FollowNotification[];
};
export type Command =
  | {type: 'room.ready' | 'room.rematch' | 'room.next' | 'room.continue'; ready?: boolean}
  | ({ type: 'queue.join' | 'room.create' | 'room.practice' | 'room.challenge' } & QueueOptions)
  | { type: 'queue.cancel' | 'room.leave' | 'room.start' | 'room.bot.add' | 'room.bot.fill' | 'chat.typing' | 'prompt.dismiss' | 'prompt.clear' | 'room.requeue' | 'room.stay' }
  | { type: 'queue.practice'; keepSearching: boolean }
  | { type: 'queue.resume' | 'queue.standard' }
  | { type: 'room.public.join'; roomId: string }
  | { type: 'room.settings'; roomId: string; revision: number; options: QueueOptions }
  | { type: 'room.bot.remove'; bot: string }
  | { type: 'room.challenges' | 'friend.activity'; enabled: boolean }
  | { type: 'room.spectators'; roomId: string; enabled: boolean }
  | { type: 'room.join'; code: string; viaLink?: boolean; inviteRoom?: string; directChallenge?: boolean }
  | { type: 'room.switch'; game: GameId; stay?: boolean; poll?: number }
  | {type:'cizgi.draft';roomId:string;matchId:string;revision:number;action:CizgiDraftAction}
  | { type: 'game.action'; roomId: string; version: number; actionId: string; action: GameAction }
  | { type: 'goygoy.report'; card: string }
  | { type: 'cizgi.report'; chain: number; step: number }
  | { type: 'chat.send'; text: string; replyTo?: string; prompt?: number }
  | { type: 'chat.react'; message: string; reaction: string }
  | { type: 'social.react'; player: string; reaction: TableReaction['reaction'] }
  | { type: 'social.follow' | 'social.unfollow'; player: string }
  | { type: 'social.notification.read'; notification: string }
  | { type: 'social.like' | 'friend.request' | 'friend.accept' | 'friend.remove' | 'social.block' | 'social.mute' | 'dm.hide' | 'friend.invite'; player: string }
  | { type: 'dm.react'; player: string; message: string; reaction: string }
  | { type: 'dm.receipts'; enabled: boolean }
  | { type: 'dm.delivered'; player: string; message: string }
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
  | { type: 'analytics'; name: 'landing_visit' | 'game_selected' | 'invitation_shared' | 'pwa_install_accepted' | 'first_match_started' | 'first_match_completed' };
export type Ack = { ok: true } | { ok: false; error: string };
export type DirectReceipts = { delivered: number; read: number };
export type DirectView = { player: string; messages: Message[]; receipts?: DirectReceipts };
export type DirectNotice = Pick<Message, 'id' | 'author' | 'text'>;
export type Invite = { by: string; nickname: string; code: string; roomId: string };
export type FriendActivity = { player: string; game: GameId; expires: number };
export const seatCount: Record<ModeId, number> = {duel: 2, trio: 3, classic: 4, teams: 4};

export function roomResultPlayers(room: Pick<RoomView, 'board' | 'completedResult' | 'players'>) {
  const { board, completedResult } = room;
  return board && completedResult?.game === board.kind && completedResult.version === board.version ? completedResult.players : room.players;
}

export function lobbyCanStart(room: Pick<RoomView, 'game' | 'mode' | 'capacity' | 'players' | 'kelime'>) {
  const fixed = room.game === 'okey' || room.mode === 'teams'
  const minimum = fixed ? room.capacity : room.game === 'cizgi' ? 3 : room.game === 'goygoy' ? goygoyMinPlayers : room.game === 'kelime' && room.kelime?.mode === 'party' ? 3 : 2
  return room.players.length >= minimum && room.players.length <= room.capacity &&
    room.players.every(player => player.connected)
}

/** Private, normalized drawing data. No media URLs or external assets. */
export type DrawingStroke = {color:string; size:number; tool:'pencil'|'eraser'|'brush'|'bucket'; points:Array<[number,number]>};
export type ShapeTool='line'|'square'|'rectangle'|'circle'|'ellipse'|'triangle';
export type DrawingShape={tool:ShapeTool;color:string;size:number;from:[number,number];to:[number,number];fill:boolean};
export type DrawingMark=DrawingStroke|DrawingShape;
export type Drawing = {strokes:DrawingMark[]};
export type CizgiEntry = {player:string; step:number; fallback?:true; automatic?:true} & ({kind:'text'; text:string}|{kind:'drawing'; drawing:Drawing});
export type CizgiChain = {author:string; entries:CizgiEntry[]};
export type CizgiEntryView=Exclude<CizgiEntry,{kind:'drawing'}>|{kind:'drawing';player:string;step:number;fallback?:true;ref:{chain:number;step:number}};
export type CizgiChainView={author:string;entries:CizgiEntryView[]};
export type CizgiAction = {type:'cizgi.text'; text:string; step:number}|{type:'cizgi.drawing'; drawing:Drawing; step:number}|{type:'cizgi.choose'; choice:0|1; step:number}|{type:'cizgi.guess'; text:string; step:number}|{type:'cizgi.revealReady'; ready:boolean}|{type:'cizgi.consent'; allowed:boolean}|{type:'cizgi.react'; chain:number; reaction:'😂'|'❤️'|'👏'};
export type CizgiDraftAction = Extract<CizgiAction,{type:'cizgi.text'|'cizgi.drawing'}>;
export type CizgiDraft = {revision:number;action:CizgiDraftAction};
export type CizgiScoreView = {
 phase:'choose'|'draw'|'guess'|'recap'|'finished'; target:CizgiScoreTarget; drawer:string;
 choices?:readonly [string,string]; answer?:string; correct:string[];
 last?:{drawer:string; reason:'choiceExpired'|'drawingExpired'|'guessesClosed'; correct:number};
};
export type CizgiView = GameBase & {
 draft?:CizgiDraft; autoSubmitted?:{step:number;kind:'text'|'drawing'};
 kind:'cizgi'; phase:'write'|'draw'|'guess'|'reveal'; step:number; phases:number; hand:never[];
 roster:string[]; submitted:string[]; submittedByYou:boolean; previous?:CizgiEntryView;
 chains?:CizgiChainView[]; consent:string[]; readiness:string[]; reactions:Record<string,Record<string,string>>;
 scoreGame?:CizgiScoreView;
};
export type PortfolioFeatures = {kelime:boolean; cizgi:boolean};
export function availableGames(features:Partial<PortfolioFeatures> = {}):GameId[] {
 return (['goygoy','cizgi','renk','okey','kelime'] as const).filter(game => game==='kelime'?features.kelime===true:game==='cizgi'?features.cizgi===true:true);
}
