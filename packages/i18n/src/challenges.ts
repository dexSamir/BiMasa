import type { ChallengeCategory, Language } from '../../shared/src/index';
export { challengeCategories } from '../../shared/src/index';

type Localized = Readonly<Record<Language, string>>;
type Answers = Readonly<Record<Language, readonly string[]>>;
type Format = 'text' | 'creative' | 'choice' | 'emoji' | 'either-or' | 'prediction';

export type ChallengePrompt = {
  readonly id: string;
  readonly category: ChallengeCategory;
  readonly format: Format;
  readonly text: Localized;
  readonly quickAnswers?: Answers;
};

type PromptRow = readonly [id: string, tr: string, az: string, en: string, quickAnswers?: Answers, format?: Format];

function group(category: ChallengeCategory, rows: readonly PromptRow[], defaultFormat: Format = 'text'): ChallengePrompt[] {
  return rows.map(([id, tr, az, en, quickAnswers, format = defaultFormat]) => ({id, category, format, text:{tr, az, en}, quickAnswers}));
}

// Chat history stores prompt IDs and option indices. Preserve their meanings and order.
export const challenges: readonly ChallengePrompt[] = [
  ...group('get-to-know', [
    ['dream-holiday',
      'Hayalindeki tatil nasıl olurdu?',
      'Xəyalındakı tətil necə olardı?',
      'What would your dream holiday look like?',
      {tr:['Sakin bir sahil', 'Doğada bir kaçamak', 'Yeni bir şehir'], az:['Sakit sahil', 'Təbiətə səyahət', 'Yeni şəhər'], en:['A quiet beach', 'A nature break', 'A new city']}],
    ['screen-pick',
      'Hangi film veya diziyi herkese önerirsin?',
      'Hansı filmi və ya serialı hamıya tövsiyə edərdin?',
      'What film or series would you recommend to everyone?'],
    ['three-words',
      'Kendini en iyi anlatan üç kelime nedir?',
      'Səni ən yaxşı ifadə edən üç söz hansıdır?',
      'What three words describe you best?'],
    ['favorite-childhood-game',
      'Çocukken en çok hangi oyunu oynamayı severdin?',
      'Uşaq vaxtı ən çox hansı oyunu oynamağı sevirdin?',
      'What was your favorite game to play growing up?'],
  ]),
  ...group('fun', [
    ['movie-crew',
      'Bu masadaki oyuncular bir film çekse filmin türü ne olurdu?',
      'Bu masadakı oyunçular film çəksəydilər, filmin janrı nə olardı?',
      'If this table made a film, what genre would it be?',
      {tr:['Komedi', 'Macera', 'Bilim kurgu'], az:['Komediya', 'Macəra', 'Elmi fantastika'], en:['Comedy', 'Adventure', 'Science fiction']}, 'choice'],
    ['animal-for-a-day',
      'Bir günlüğüne bir hayvana dönüşsen hangisini seçerdin?',
      'Bir günlük heyvana çevrilsəydin, hansını seçərdin?',
      'If you could be an animal for a day, which would you choose?'],
    ['pointless-superpower',
      'Dünyanın en gereksiz süper gücü ne olurdu?',
      'Dünyanın ən lazımsız supergücü nə olardı?',
      'What would be the most useless superpower?'],
    ['match-emojis',
      'Bu maçı üç emojiyle anlat.',
      'Bu matçı üç emoji ilə təsvir et.',
      'Describe this match in three emojis.', undefined, 'emoji'],
    ['five-word-story',
      'Beş kelimelik komik bir hikâye yaz.',
      'Beş sözdən ibarət gülməli hekayə yaz.',
      'Write a funny five-word story.', undefined, 'creative'],
  ]),
  ...group('get-to-know', [
    ['childhood-myth',
      'Çocukken inandığın en komik şey neydi?',
      'Uşaq vaxtı inandığın ən gülməli şey nə idi?',
      'What was the funniest thing you believed as a kid?'],
    ['unusual-snack',
      'Hangi sıra dışı yiyecek ikilisi sana göre çok yakışıyor?',
      'Səncə hansı qeyri-adi yemək cütlüyü bir-birinə yaraşır?',
      'What unusual food combination do you genuinely enjoy?'],
    ['game-blooper',
      'Hatırladıkça güldüğün bir oyun hatası var mı?',
      'Yadına düşdükcə güldüyün bir oyun səhvi varmı?',
      'What gaming mistake still makes you laugh?'],
    ['unpopular-film',
      'Çoğu kişinin sevmediği ama senin sevdiğin bir film var mı?',
      'Çoxlarının sevmədiyi, amma sənin sevdiyin bir film varmı?',
      'What film do you like that most people seem to dislike?'],
    ['one-day-skill',
      'Bir günlüğüne istediğin bir yeteneğe sahip olabilseydin neyi seçerdin?',
      'Bir günlüyə istədiyin bacarığa sahib olsaydın, hansını seçərdin?',
      'What skill would you choose to have for one day?'],
    ['good-friend',
      'Sence iyi bir arkadaşın en önemli özelliği nedir?',
      'Səncə yaxşı dostun ən vacib xüsusiyyəti nədir?',
      'What is the most important quality in a good friend?'],
    ['fictional-world',
      'Bir kitap ya da film evreninde yaşasan hangisini seçerdin?',
      'Kitab və ya film dünyasında yaşasaydın, hansını seçərdin?',
      'What fictional world would you choose to live in?'],
  ]),
  ...group('dilemma', [
    ['time-travel',
      'Bir günlüğüne geçmişe mi yoksa geleceğe mi giderdin?',
      'Bir günlüyə keçmişə, yoxsa gələcəyə gedərdin?',
      'Would you spend a day in the past or the future?',
      {tr:['Geçmişe', 'Geleceğe'], az:['Keçmişə', 'Gələcəyə'], en:['The past', 'The future']}],
    ['superpower-choice', 'Zihin okumak mı, görünmez olmak mı?', 'Fikirləri oxumaq, yoxsa görünməz olmaq?', 'Read minds or become invisible?',
      {tr:['Zihin okumak', 'Görünmez olmak'], az:['Fikirləri oxumaq', 'Görünməz olmaq'], en:['Read minds', 'Become invisible']}],
    ['films-or-music', 'Sonsuza dek film izlemek mi, müzik dinlemek mi?', 'Həmişə film izləmək, yoxsa musiqi dinləmək?', 'Watch films or listen to music forever?',
      {tr:['Film izlemek', 'Müzik dinlemek'], az:['Film izləmək', 'Musiqi dinləmək'], en:['Watch films', 'Listen to music']}],
    ['mountain-or-sea', 'Bir hafta sonu için dağ evi mi, deniz kıyısı mı?', 'Həftəsonu üçün dağ evi, yoxsa dəniz kənarı?', 'A weekend cabin in the mountains or a stay by the sea?',
      {tr:['Dağ evi', 'Deniz kıyısı'], az:['Dağ evi', 'Dəniz kənarı'], en:['Mountain cabin', 'By the sea']}],
  ], 'either-or'),
  ...group('prediction', [
    ['predict-genre', 'En sevilen film türü hangisi?', 'Ən sevilən film janrı hansıdır?', 'What’s the favorite film genre?',
      {tr:['Bilim kurgu', 'Romantik', 'Korku', 'Komedi'], az:['Elmi fantastika', 'Romantik', 'Qorxu', 'Komediya'], en:['Science fiction', 'Romance', 'Horror', 'Comedy']}],
    ['predict-snack', 'Film gecesi için hangi atıştırmalık seçilir?', 'Film gecəsi üçün hansı qəlyanaltı seçilərdi?', 'Which snack gets picked for movie night?',
      {tr:['Patlamış mısır', 'Çikolata', 'Cips', 'Meyve'], az:['Popkorn', 'Şokolad', 'Çips', 'Meyvə'], en:['Popcorn', 'Chocolate', 'Chips', 'Fruit']}],
    ['predict-pet', 'Hangi hayvan masaya maskot olsun?', 'Masanın maskotu hansı heyvan olsun?', 'Which animal should be the table mascot?',
      {tr:['Tilki', 'Kedi', 'Baykuş', 'Tavşan'], az:['Tülkü', 'Pişik', 'Bayquş', 'Dovşan'], en:['Fox', 'Cat', 'Owl', 'Rabbit']}],
    ['predict-weekend', 'Boş bir öğleden sonra neyle geçer?', 'Boş günortadan sonra nə etmək xoş olardı?', 'How would a free afternoon be spent?',
      {tr:['Oyun', 'Yürüyüş', 'Kitap', 'Film'], az:['Oyun', 'Gəzinti', 'Kitab', 'Film'], en:['A game', 'A walk', 'A book', 'A film']}],
  ], 'prediction'),
  ...group('dare', [
    ['title-for-winner',
      'Kazanan için eğlenceli bir şampiyonluk unvanı uydur.',
      'Qalib üçün əyləncəli çempion titulu düşün.',
      'Invent a playful championship title for the winner.'],
    ['next-match-slogan',
      'Bir sonraki maç için komik bir slogan yaz.',
      'Növbəti oyun üçün gülməli şüar yaz.',
      'Write a funny slogan for the next match.'],
    ['table-team-name',
      'Bu masadaki oyuncular için bir takım adı öner.',
      'Bu masadakı oyunçular üçün komanda adı təklif et.',
      'Suggest a team name for the players at this table.'],
    ['self-portrait-emojis',
      'Kendini üç emojiyle anlat.',
      'Özünü üç emoji ilə təsvir et.',
      'Describe yourself in three emojis.', undefined, 'emoji'],
    ['creative-compliment', 'Bir masa arkadaşına yaratıcı bir övgü yaz.', 'Bir masa yoldaşına yaradıcı tərif yaz.',
      'Write a creative compliment for a tablemate.'],
  ], 'creative'),
];

export const challengeById: Readonly<Partial<Record<string, ChallengePrompt>>> = Object.fromEntries(
  challenges.map(challenge => [challenge.id, challenge]),
);
