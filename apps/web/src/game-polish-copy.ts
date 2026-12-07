export const gamePolishCopy = {
  kelimePartyDuplicate: ["Bu cevap veya aynı aileden bir cevap zaten kullanıldı. Başka bir şey dene.", "Bu cavab və ya eyni ailədən bir cavab artıq işlənib. Başqa cavab sına.", "This answer or its answer family has already scored. Try a different one."],
  kelimePartyUnlisted: ["Bu cevap listede bulunamadı. Daha belirgin bir ad dene; bu deneme can götürmedi.", "Bu cavab siyahıda tapılmadı. Daha dəqiq ad sına; bu cəhd can aparmadı.", "This answer wasn’t found in the list. Try a more specific name; this attempt cost no life."],
  "teamHand": [
    "Takım arkadaşının kartları",
    "Komanda yoldaşının kartları",
    "Teammate’s cards"
  ],
  "sevenZeroDirect": [
    "Kartlarını değiştirmek için masadaki bir oyuncuyu seç.",
    "Kartlarını dəyişmək üçün masadakı oyunçunu seç.",
    "Choose a player at the table to swap hands."
  ],
  "sevenZeroSeatAction": [
    "Değiştir",
    "Dəyiş",
    "Swap hands"
  ],
  "goygoyMemeTitle": [
    "Meme kartı",
    "Mem kartı",
    "Meme card"
  ],
  "goygoyDescription": [
    "Kart açıklamasını göster",
    "Kartın təsvirini göstər",
    "Show card description"
  ],
  "okeyChooseFinishTile": [
    "Bitişi kontrol etmek için atacağın taşı seç.",
    "Bitişi yoxlamaq üçün atacağın daşı seç.",
    "Select your discard to check the finish."
  ],
  "okeyFinishReady": [
    "Hazır! Seçtiğin taşı atarak eli bitirebilirsin.",
    "Hazırdır! Seçilmiş daşı atıb əli bitirə bilərsən.",
    "Ready! Finish by discarding the selected tile."
  ],
  "okeyFinishIncomplete": [
    "Bu taşı atarsan kalan 14 taşın tamamı geçerli gruplar oluşturmuyor.",
    "Bu daşı atsan, qalan 14 daşın hamısı keçərli qruplar yaratmır.",
    "After this discard, the remaining 14 tiles do not all form valid groups."
  ],
  "okeyWhyNot": [
    "Neden bitmiyor?",
    "Niyə bitmir?",
    "Why can’t I finish?"
  ],
  "okeyFinishRules": [
    "14 taşın tamamı en az üçlü seri veya farklı renkli aynı sayı grupları; ya da yedi aynı çift olmalı. 12–13–1 geçerli, 13–1–2 geçersiz. Tek bir çift, serilerin yanına eklenemez.",
    "14 daşın hamısı ən az üçlü sıra və ya fərqli rəngli eyni rəqəm qrupları; yaxud yeddi eyni cüt olmalıdır. 12–13–1 keçərlidir, 13–1–2 keçərsizdir. Tək bir cüt sıralara əlavə edilmir.",
    "All 14 tiles must form runs or same-number sets of at least three, or seven identical pairs. 12–13–1 is valid; 13–1–2 is not. A single pair cannot accompany melds."
  ],
  "okeyFalseJokerRule": [
    "Yıldızlı sahte okey {{color}} {{number}} yerine geçer; serbest joker değildir.",
    "Ulduzlu saxta okey {{color}} {{number}} əvəzinə keçir; sərbəst joker deyil.",
    "The starred false joker represents {{color}} {{number}}; it is not a wildcard."
  ],
  "okeyUngrouped": [
    "Bir olası dizilimde tam grupların dışında kalanlar:",
    "Mümkün düzülüşdə tam qruplardan kənarda qalanlar:",
    "Tiles outside complete melds in one possible arrangement:"
  ],
  "kelimeTurnOrder": [
    "Sıra düzeni",
    "Gediş sırası",
    "Turn order"
  ],
  "kelimeNow": [
    "Şimdi",
    "İndi",
    "Now"
  ],
  "kelimeFairMatching": [
    "Parti: yazım ve noktalama esnek. Aynı cevap ailesi bir kez sayılır. Listede yoksa masa jürisi değerlendirebilir.",
    "Parti: yazılış və durğu işarələri çevikdir. Eyni cavab ailəsi bir dəfə sayılır. Siyahıda olmayanı masa jürisi qiymətləndirə bilər.",
    "Party allows spelling and punctuation variations. Each answer family scores once. Unlisted answers may go to the table jury."
  ],
  "kelimeJuryProgress": [
    "{{count}} / {{total}} oyuncu oy verdi · Masa değerlendiriyor",
    "{{count}} / {{total}} oyunçu səs verdi · Masa qiymətləndirir",
    "{{count}} / {{total}} players voted · Table review"
  ]
} as const;
