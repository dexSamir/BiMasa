import type { ChallengeCategory, Language } from '@bimasa/shared';
export { challengeCategories } from '@bimasa/shared';

type Localized = Readonly<Record<Language, string>>;
type Answers = Readonly<Record<Language, readonly string[]>>;

export type ChallengePrompt = {
  readonly id: string;
  readonly category: ChallengeCategory;
  readonly text: Localized;
  readonly quickAnswers?: Answers;
};

type PromptRow = readonly [id: string, tr: string, az: string, en: string, quickAnswers?: Answers];

function group(category: ChallengeCategory, rows: readonly PromptRow[]): ChallengePrompt[] {
  return rows.map(([id, tr, az, en, quickAnswers]) => ({id, category, text:{tr, az, en}, quickAnswers}));
}

// These IDs appear in chat history. Preserve their meanings when adding new prompts.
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
      {tr:['Komedi', 'Macera', 'Bilim kurgu'], az:['Komediya', 'Macəra', 'Elmi fantastika'], en:['Comedy', 'Adventure', 'Science fiction']}],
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
      'Describe this match in three emojis.'],
  ]),
  ...group('confession', [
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
  ]),
  ...group('thoughtful', [
    ['time-travel',
      'Bir günlüğüne geçmişe mi yoksa geleceğe mi giderdin?',
      'Bir günlüyə keçmişə, yoxsa gələcəyə gedərdin?',
      'Would you spend a day in the past or the future?',
      {tr:['Geçmişe', 'Geleceğe'], az:['Keçmişə', 'Gələcəyə'], en:['The past', 'The future']}],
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
      'Describe yourself in three emojis.'],
    ['five-word-story',
      'Beş kelimelik komik bir hikâye yaz.',
      'Beş sözdən ibarət gülməli hekayə yaz.',
      'Write a funny five-word story.'],
  ]),
];

export const challengeById: Readonly<Partial<Record<string, ChallengePrompt>>> = Object.fromEntries(
  challenges.map(challenge => [challenge.id, challenge]),
);
