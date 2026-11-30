import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { languages, type Language } from "@bimasa/shared";
import { tableCopy } from "./table-copy";
import { retentionCopy } from "./retention-copy";

const copy = {
  ...tableCopy,
  ...retentionCopy,
  home: ["Ana sayfa", "Ana səhifə", "Home"],
  games: ["Oyunlar", "Oyunlar", "Games"],
  how: ["Nasıl oynanır?", "Necə oynanır?", "How to play"],
  friends: ["Arkadaşlar", "Dostlar", "Friends"],
  recent: ["Son oyuncular", "Son oyunçular", "Recent players"],
  emptyFriends: [
    "Arkadaşların burada görünecek.",
    "Dostların burada görünəcək.",
    "Your friends will appear here.",
  ],
  emptyRecent: [
    "Birlikte oynadığın kişiler burada görünecek.",
    "Birlikdə oynadığın oyunçular burada görünəcək.",
    "People you play with will appear here.",
  ],
  skip: ["Ana içeriğe geç", "Əsas məzmuna keç", "Skip to content"],
  profile: ["Profil", "Profil", "Profile"],
  language: ["Dil", "Dil", "Language"],
  light: ["Açık temaya geç", "Açıq temaya keç", "Switch to light theme"],
  dark: ["Koyu temaya geç", "Tünd temaya keç", "Switch to dark theme"],
  presence: ["{{count}} çevrimiçi", "{{count}} onlayn", "{{count}} online"],
  heroFirst: ["Bir masa,", "Bir masa,", "One table,"],
  heroSecond: ["bin hikâye.", "min hekayə.", "a thousand stories."],
  heroText: [
    "Yeni insanlarla tanış, birlikte oyna, sohbetin tadını çıkar.",
    "Yeni insanlarla tanış ol, birlikdə oyna, söhbətdən zövq al.",
    "Meet new people, play together, and see where the conversation goes.",
  ],
  quick: ["Hızlı oyna", "Sürətli oyun", "Quick play"],
  join: ["Kodla katıl", "Kodla qoşul", "Join with a code"],
  chooseTable: ["Masanı seç", "Masanı seç", "Pick a table"],
  chooseGame: ["Oyun seç", "Oyun seç", "Choose a game"],
  renk: ["UNO", "UNO", "UNO"],
  okey: ["Okey", "Okey", "Okey"],
  renkCat: ["Kart oyunu", "Kart oyunu", "Card game"],
  okeyCat: ["Taş oyunu", "Daş oyunu", "Tile game"],
  renkDesc: [
    "Renkleri eşleştir, elindeki kartları herkesten önce bitir.",
    "Rəngləri uyğunlaşdır, əlindəki kartları hamıdan əvvəl bitir.",
    "Match the colors and be the first to empty your hand.",
  ],
  okeyDesc: [
    "Taşlarını diz, perlerini tamamla, masayı bitir.",
    "Daşlarını düz, dəstlərini tamamla və əli bitir.",
    "Arrange your tiles, complete your sets, and go out.",
  ],
  renkPlayers: ["2–10 oyuncu", "2–10 oyunçu", "2–10 players"],
  okeyPlayers: ["4 oyuncu", "4 oyunçu", "4 players"],
  goTable: ["Masaya otur", "Masaya otur", "Take a seat"],
  privateRoom: ["Özel masa kur", "Şəxsi masa yarat", "Create a private table"],
  privateText: [
    "Bir oda koduyla tanıdığın kişileri masaya çağır.",
    "Otaq kodu ilə tanıdığın insanları masaya dəvət et.",
    "Invite people you know with a room code.",
  ],
  practice: ["Antrenman yap", "Məşq et", "Practice"],
  practiceText: [
    "Kuralları öğren veya botlarla kendi hızında oyna.",
    "Qaydaları öyrən və ya botlarla öz sürətində oyna.",
    "Learn the rules or play at your own pace with bots.",
  ],
  rooms: ["Masalar", "Masalar", "Tables"],
  close: ["Kapat", "Bağla", "Close"],
  back: ["Geri", "Geri", "Back"],
  adultTitle: [
    "Masaya hoş geldin",
    "Masaya xoş gəldin",
    "Welcome to the table",
  ],
  adultText: [
    "BiMasa’da yetişkinler birlikte oynar ve sohbet eder. Başlamak için yaşını onayla.",
    "BiMasa-da yetkin insanlar birlikdə oynayır və söhbət edir. Başlamaq üçün yaşını təsdiqlə.",
    "BiMasa is a place for adults to play and talk together. Confirm your age to begin.",
  ],
  adultAccept: [
    "18 yaşındayım veya daha büyüğüm.",
    "18 yaşım var və ya daha böyüyəm.",
    "I am 18 years of age or older.",
  ],
  continue: ["Devam et", "Davam et", "Continue"],
  guidelines: ["Topluluk kuralları", "İcma qaydaları", "Community guidelines"],
  guideRespect: [
    "Herkese saygılı davran. Taciz, tehdit ve ayrımcılık yasaktır.",
    "Hər kəsə hörmətlə yanaş. Təhqir, hədə və ayrı-seçkilik qadağandır.",
    "Treat everyone with respect. Harassment, threats and discrimination are prohibited.",
  ],
  guidePrivate: [
    "Kişisel bilgilerini paylaşma. İstediğin an sohbeti kapatabilir veya masadan ayrılabilirsin.",
    "Şəxsi məlumatlarını paylaşma. İstənilən vaxt söhbəti bağlaya və ya masadan ayrıla bilərsən.",
    "Keep personal details private. You can close chat or leave at any time.",
  ],
  guideReport: [
    "Rahatsız olursan oyuncuyu engelle veya bildir.",
    "Narahat olsan, oyunçunu blokla və ya şikayət et.",
    "Block or report a player if they make you uncomfortable.",
  ],
  nickname: ["Takma ad", "Ləqəb", "Nickname"],
  avatars: ["Avatar", "Avatar", "Avatar"],
  fox: ["Tilki", "Tülkü", "Fox"],
  panda: ["Panda", "Panda", "Panda"],
  owl: ["Baykuş", "Bayquş", "Owl"],
  cat: ["Kedi", "Pişik", "Cat"],
  bear: ["Ayı", "Ayı", "Bear"],
  rabbit: ["Tavşan", "Dovşan", "Rabbit"],
  save: ["Kaydet", "Yadda saxla", "Save"],
  guest: ["Misafir", "Qonaq", "Guest"],
  guestPrivacy: [
    "Tarayıcı verilerini temizlersen misafir kimliğini kaybedebilirsin.",
    "Brauzer məlumatlarını silsən, qonaq kimliyini itirə bilərsən.",
    "Clearing browser data can remove your guest identity.",
  ],
  duel: ["2 oyuncu", "2 oyunçu", "2 players"],
  trio: ["3 oyuncu", "3 oyunçu", "3 players"],
  classic: ["4 oyuncu", "4 oyunçu", "4 players"],
  teams: ["2’ye 2 eşli", "2-yə 2 cütlük", "2v2 partners"],
  mode: ["Oyuncu düzeni", "Oyunçu düzülüşü", "Seating"],
  length: ["Oyun süresi", "Oyun müddəti", "Match length"],
  quickMatch: ["Tek el", "Bir əl", "One round"],
  standardMatch: ["Puanlı maç", "Xallı matç", "Scored match"],
  tableMode: ["Masa türü", "Masa növü", "Table type"],
  chatEnabled: ["Oyna ve sohbet et", "Oyna və söhbət et", "Play and chat"],
  gameOnly: ["Sadece oyna", "Yalnız oyna", "Just play"],
  chatLanguage: ["Sohbet dili", "Söhbət dili", "Conversation language"],
  code: ["Oda kodu", "Otaq kodu", "Room code"],
  waitingTitle: [
    "Oyuncular bekleniyor",
    "Oyunçular gözlənilir",
    "Waiting for players",
  ],
  waitingQueue: [
    "Aynı tercihlerle sıraya giren oyuncuları arıyoruz.",
    "Eyni seçimlərlə növbəyə girən oyunçuları axtarırıq.",
    "Looking for players with matching table preferences.",
  ],
  cancel: ["İptal et", "Ləğv et", "Cancel"],
  privateWaiting: [
    "Diğer oyuncuları davet etmek için masa bağlantısını paylaş.",
    "Digər oyunçuları dəvət etmək üçün masa keçidini paylaş.",
    "Share the table link to invite other players.",
  ],
  readyCheck: ["Masaya hazır mısın?", "Masaya hazırsan?", "Ready to play?"],
  ready: ["Hazırım", "Hazıram", "I’m ready"],
  playerReady: ["Hazır", "Hazır", "Ready"],
  playerWaiting: ["Bekliyor", "Gözləyir", "Waiting"],
  waitingOthers: [
    "Diğer oyuncular bekleniyor.",
    "Digər oyunçular gözlənilir.",
    "Waiting for other players.",
  ],
  start: ["Oyunu başlat", "Oyuna başla", "Start game"],
  leave: ["Masadan ayrıl", "Masadan ayrıl", "Leave table"],
  bot: ["Bot", "Bot", "Bot"],
  openSeat: ["Boş koltuk", "Boş yer", "Open seat"],
  copy: ["Kopyala", "Kopyala", "Copy"],
  copied: ["Kopyalandı", "Kopyalandı", "Copied"],
  connecting: ["Bağlanıyor…", "Qoşulur…", "Connecting…"],
  offline: [
    "Bağlantı kesildi. Yeniden bağlanılıyor…",
    "Bağlantı kəsildi. Yenidən qoşulur…",
    "Connection lost. Reconnecting…",
  ],
  retry: ["Tekrar dene", "Yenidən yoxla", "Try again"],
  error: [
    "İşlem tamamlanamadı. Tekrar dene.",
    "Əməliyyat tamamlanmadı. Yenidən yoxla.",
    "Something went wrong. Try again.",
  ],
  loading: ["Yükleniyor…", "Yüklənir…", "Loading…"],
  invalidCode: [
    "Oda bulunamadı. Kodu kontrol et.",
    "Otaq tapılmadı. Kodu yoxla.",
    "Room not found. Check the code.",
  ],
  roomFull: ["Bu masa dolu.", "Bu masa doludur.", "This table is full."],
  rules: ["Oyun kuralları", "Oyun qaydaları", "Game rules"],
  renkRules: [
    "Ortadaki kartın rengi, sayısı veya sembolüyle eşleşen bir kart oyna ya da desteden çek. Tek karta düşerken veya sonraki 3 saniyelik bildirim süresinde UNO! de. Süre dolarsa ya da biri seni yakalarsa BiMasa kuralına göre 1 ceza kartı çekersin. Elini ilk boşaltan oyuncu eli kazanır.",
    "Ortadakı kartın rənginə, rəqəminə və ya işarəsinə uyğun kart oyna, ya da dəstədən çək. Bir kartın qalanda və ya sonrakı 3 saniyəlik bildiriş vaxtında UNO! de. Vaxt bitsə və ya kimsə səni tutsa, BiMasa qaydasına görə 1 cəza kartı çəkirsən. Əlini ilk boşaldan oyunçu əli qazanır.",
    "Play a card matching the top card’s color, number, or symbol, or draw from the deck. Call UNO! when you play down to one card or during the 3-second call window. If you are caught or time runs out, BiMasa’s house rule adds 1 penalty card. The first player out wins the round.",
  ],
  okeyRules: [
    "Sıranda desteden bir taş çek veya önceki oyuncunun son taşını al. Aynı renk sıralar, aynı sayı farklı renkler ya da yedi çift topla. Bitmek için fazla taşı at.",
    "Növbəndə dəstədən bir daş çək və ya əvvəlki oyunçunun son daşını al. Eyni rəngli ardıcıllıqlar, eyni nömrəli fərqli rənglər və ya yeddi cüt yığ. Bitmək üçün artıq daşı at.",
    "On your turn, draw from the stock or take the previous player’s last discard. Build runs of one color, sets of one number in different colors, or seven pairs. Discard the extra tile to finish.",
  ],
  gameStarting: [
    "Oyun hazırlanıyor…",
    "Oyun hazırlanır…",
    "Preparing the game…",
  ],
  gameOver: ["El tamamlandı", "Əl tamamlandı", "Round complete"],
  online: ["Çevrimiçi", "Onlayn", "Online"],
  notOnline: ["Çevrimdışı", "Oflayn", "Offline"],
  guestNickname: ["Misafir oyuncu", "Qonaq oyunçu", "Guest player"],
} as const;

function getLanguage(): Language {
  const cached = localStorage.getItem("bimasa.language");
  return languages.find((language) => language === cached) ?? "tr";
}

const resources = Object.fromEntries(
  languages.map((language, index) => [
    language,
    {
      translation: Object.fromEntries(
        Object.entries(copy).map(([key, values]) => [key, values[index]]),
      ),
    },
  ]),
);

void i18n.use(initReactI18next).init({
  lng: getLanguage(),
  fallbackLng: "tr",
  resources,
  interpolation: { escapeValue: false },
});

export function changeLanguage(language: Language) {
  localStorage.setItem("bimasa.language", language);
  document.documentElement.lang = language;
  void i18n.changeLanguage(language);
}

document.documentElement.lang = getLanguage();
