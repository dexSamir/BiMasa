import {curatedRarity} from './curated';
import {kelimePartyRules, type RarityTier} from '../../shared/src/index';
import {kelimeQuestions, type KelimeQuestion} from './catalog';
import {normalizeAnswer} from './normalize';

// Editorial game difficulty, not measured player popularity. Catalog order is
// not frequency evidence. Unreviewed answers remain common; overrides are explicit.
const editorial:Record<string,Partial<Record<RarityTier,string[]>>> = {
  'ev-elektronigi': {uncommon:['Projeksiyon','Nemlendirici'],rare:['Hava temizleyici','Mutfak robotu'],legendary:['Diş fırçası']},
  'kafe-siparisleri': {uncommon:['Salep','Ihlamur'],rare:['Profiterol','Tiramisu'],legendary:['San sebastian']},
  'telefon-rehberi': {uncommon:['Veteriner','Terzi'],rare:['Apartman yöneticisi','Muhasebeci'],legendary:['Kapıcı']},
  'okul-mekanlari': {uncommon:['Revir','Resim atölyesi'],rare:['Arşiv','Fotokopi odası'],legendary:['Güvenlik kulübesi']},
  'araba-parcalari': {uncommon:['Kriko','Radyatör'],rare:['Reflektör','Bijon anahtarı'],legendary:['Ruhsat']},
  'market-atistirmaliklari': {uncommon:['Pestil','Pirinç patlağı'],rare:['Krokan','Galeta'],legendary:['Granola bar']},
  'ucus-seyahati': {uncommon:['Körük','Apron'],rare:['Kayıp bagaj bürosu','Bagaj etiketi'],legendary:['Havalimanı taksisi']},
  'dogum-gunu-hazirliklari': {uncommon:['Fotoğraf köşesi hazırlamak','Konsept seçmek'],rare:['Ulaşım ayarlamak','Takvim belirlemek'],legendary:['Albüm hazırlamak']},
  'lunapark-eglenceleri': {uncommon:['Jonglör','Ayna labirenti'],rare:['Kayıp eşya bürosu','Pençe makinesi'],legendary:['Çeşme']},
  'kamp-malzemeleri': {uncommon:['Branda','Hamak','Pusula'],rare:['Güneş paneli','Telsiz','Filtre'],legendary:['Dikiş seti','Tamir bandı']},
  'plaj-esyalari': {uncommon:['Şnorkel','Frizbi'],rare:['Paddleboard','Pareo'],legendary:['Su geçirmez telefon kılıfı']},
  'yagmurlu-gun': {uncommon:['Origami yapmak','Örgü örmek'],rare:['Maket yapmak','Şiir yazmak'],legendary:['Ekmek yapmak']},
};
export const rarityOverrides:Record<string,RarityTier> = {...curatedRarity};
for (const question of kelimeQuestions) {
  for (const [tier, texts] of Object.entries(editorial[question.id] ?? {})) {
    for (const text of texts) {
      const answer = question.answers.find(answer => normalizeAnswer(answer.text) === normalizeAnswer(text));
      if (answer) rarityOverrides[answer.id] = tier as RarityTier;
    }
  }
}

export function freezeRarity(questions:readonly KelimeQuestion[], overrides:Readonly<Record<string,RarityTier>> = rarityOverrides) {
  return Object.fromEntries(questions.flatMap(q => q.answers.map(answer => [answer.id,overrides[answer.id] ?? 'common'])));
}
export function rarityPoints(tier:RarityTier) { return kelimePartyRules.points[tier]; }

/** Requires opportunities while this answer was still available, not total plays.
 * A caller can periodically produce overrides without awaited gameplay writes.
 */
export function measuredRarity(selected:number, opportunities:number):RarityTier|undefined {
  if (!Number.isInteger(selected) || !Number.isInteger(opportunities) || selected<0 || selected>opportunities || opportunities<100) return undefined;
  const rate=(selected+2)/(opportunities+20);
  return rate < .04 ? 'legendary' : rate < .10 ? 'rare' : rate < .25 ? 'uncommon' : 'common';
}

export type RarityStatistics=Record<string,{selected:number;opportunities:number}>;
export function liveRarity(statistics:RarityStatistics):Record<string,RarityTier> {
  return {...Object.fromEntries(Object.entries(statistics).flatMap(([id,counts])=>{
    const tier=measuredRarity(counts.selected,counts.opportunities);return tier?[[id,tier]]:[];
  })),...rarityOverrides};
}

export function validateRarityEditorial() {
  for(const [id,tiers] of Object.entries(editorial)) {
    const question=kelimeQuestions.find(q=>q.id===id);
    if(!question) throw Error(`Unknown rarity question: ${id}`);
    for(const text of Object.values(tiers).flat()) if(!question.answers.some(a=>normalizeAnswer(a.text)===normalizeAnswer(text))) throw Error(`Unknown rarity answer in ${id}`);
  }
}
