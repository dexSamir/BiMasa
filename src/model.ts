export const games = [
  {
    name: "UNO",
    count: 2,
    time: "2–4 dk",
    rule: "Yedi kartla başla. Renk, aynı sayı veya aynı eylem eşleşir. Jokerle renk seç. +4 yalnızca elinde aktif renk yoksa serbest. Çektiğin kartı oyna ya da pas geç. Son iki kartından birini oynarken UNO de. Sonraki hamleye kadar UNO demezsen otomatik olarak iki kart çekersin. Elini ilk bitiren eli kazanır.",
  },
  {
    name: "Okey",
    count: 4,
    time: "5–15 dk",
    rule: "14 taşı aynı renkte ardışık veya farklı renklerde eşit sayılı en az üçlü gruplara ayır. Yedi çift de geçerli. Göstergeyi izleyen taş joker, sahte okey onun sabit değeri. Bir taş çek, birini at. İlk oyuncu doğrudan atar. Kazanmak için son taşı bayrağa sürükle veya seçip Eli bitir düğmesine bas.",
  },
  {
    name: "Mafya",
    count: 5,
    time: "5–15 dk",
    rule: "Rolünü gizli tut. Gece mafya hedef seçer, doktor birini korur, komiser birini araştırır. Gündüz tartışıp oy verin. En çok oyu alan elenir, eşitlikte kimse elenmez. Tüm mafyalar elenirse şehir, mafya sayısı diğerlerine yetişirse mafya kazanır. Üç tur kimse elenmezse oyun berabere biter.",
  },
  {
    name: "Çizgi Zinciri",
    count: 3,
    time: "1–3 dk",
    rule: "Kısa bir cümle yaz. Başka bir oyuncunun fikrini çiz. Sonraki çizimi tahmin et. Zincirde tüm hikâyeleri birlikte izle. Puanlı oyunda doğru tahminlerle hedefe ulaş.",
  },
  {
    name: "Atlas",
    count: 2,
    time:"Sınırsız",
rule:"Şehir satın al, kira topla ve aynı ülkedeki tüm şehirleri edinerek ev kur. Dört evden sonra otel kurabilirsin. Mülklerini yönetmek için bir kareye dokun. Havalimanların arasında uç. Tüm ülkeleri gezerek $360 kazan. Başlangıçtan geçince $200, zarla tam üstüne gelince $300 kazan. Tatilde bir tur beklersin. Hapisten çift atarak ilerle veya $60 ödeyip sıranı bitir. Artan kira açıksa 12. turdan sonra kiralar kademeli artar. Son kalan kazanır.",
  },
];
export const phrases = [
  "Selam! 👋",
  "İyi oyunlar!",
  "Harika hamle!",
  "👏",
  "Çok eğlendim!",
  "Bir tur daha?",
  "Teşekkürler!",
  "Görüşürüz!",
];
export const names = [
  "Bulut",
  "Kiraz",
  "Mercan",
  "Mavi",
  "Yıldız",
  "Fındık",
  "Güneş",
  "Çimen",
];
export const bios = [
  "Yeni oyunlar keşfediyorum.",
  "Kısa bir oyun için buradayım.",
  "Birlikte oynamayı seviyorum.",
  "Strateji oyunları favorim.",
];
export type Person = {
  id: string;
  name: string;
  avatar: number;
  bio: number;
  online: boolean;
  discoverable?: boolean;
  game?: number;
  stats?: { count: number; rate: number | null; favorite?: string; results?: { name: string; wins: number; count: number }[] };
};
export type Result = {
  game: number;
  date: number;
  seconds: number;
  score: string;
  result: "Galibiyet" | "Beraberlik" | "Yenilgi" | "Tamamlandı";
};
export type Table = {
  id: string;
  game: number;
  host: string;
  seats: number;
  teams?: boolean;
  config?: import("./modes").Config;
  mode: "quick" | "open" | "private" | "bot";
};
export type TileMovement = { revision: number; actor: number } & (
  { kind: "draw" } | { kind: "take" | "discard" | "finish"; tile: number }
);
export type Board = {
  atlas?: import("./atlas/map").AtlasView;
  mafia?: import("./mafia").MafiaView;
  turn: number;
  hand: number[];
  counts: number[];
  stock: number;
  tops: number[];
  color: number;
  indicator: number;
  movements?: TileMovement[];
  claim?: boolean;
  scores: number[];
  step: number;
  deadline: number;
  duration: number;
  direction: number;
  uno?: import("./original/shared").RenkView;
  okey?: import("./original/core").OkeyView;
  scoring?: import("./original/shared").CizgiScoreView;
  roundNumber?: number;
  between?: boolean;
  roundWinners?: number[];
  done: boolean[];

  previousEntry?: import("./original/shared").CizgiEntry;
  art?: import("./original/shared").Drawing;
  draftVersion?: number;
  chains?: import("./original/shared").CizgiChain[];
  cheers?: Record<number, Record<string, string>>;
  cardEvent?: {
    actor: number;
    draws: number[];
    declared: boolean;
    missed?: number;
  };
  winners: number[];
  revision: number;
  last: string;
};
export const blank = (): Board => ({
  turn: 0,
  hand: [],
  counts: [],
  stock: 0,
  tops: [],
  color: 0,
  indicator: 0,
  scores: [],
  step: 0,
  deadline: 0,
  duration: 0,
  direction: 1,
  done: [],

  winners: [],
  revision: 0,
  last: "",
});
export type Move = {
  atlas?: import("./atlas/game").AtlasAction;
  text?: string;
  drawing?: import("./original/shared").Drawing;
  seq?: number;
  kind: string;
  card?: import("./original/shared").CardAction;
  n?: number;
  color?: number;
  revision: number;
  step: number;
};
export type Message = {
  id: string;
  from: string;
  index: number;
  text?: string;
  at: number;
  to?: string;
  reply?: string;
  icon?: string;
  reactions: Record<string, string>;
};
export type Room = Table & {
  inviteToken?: string;
  board: Board;
  winner: boolean;
  players: string[];
  ready: string[];
  messages: Message[];
  notice: string;
  round: number;
  replay: string[];
};
export type Social = {
  adultDeclared?: boolean;
  rulesRead?: boolean;
  following: string[];
  friends: string[];
  requests: string[];
  blocked: string[];
  hidden: boolean;
  quiet: boolean;
  history: Result[];
  mail: Message[];
};
export type View = Social & {
  followers?: string[];
  spaces?: import("./living").Summary[];
  live?: import("./living").Living;
  protocol?: number;
  onlineCount?: number;
  me: Person;
  people: Person[];
  sent: string[];
  tables: import("./tableThemes").PublicSummary[];
  gameRooms: Table[];
  invites: Table[];
  room?: Room;
};

export function mafiaMuted(
  game: Pick<import("./mafia").MafiaView, "phase" | "alive"> | undefined,
  seat: number,
  tableChat = false,
) {
  if (tableChat && game?.alive[seat] === false) return false;
  return (
    !!game &&
    game.phase !== "end" &&
    (game.phase === "night" || !game.alive[seat])
  );
}
export function chatAllowed(r: Room, quiet: boolean) {
  return !quiet && (r.mode !== "bot" || r.winner);
}
