import {kelimeQuestions,type KelimeQuestion} from './catalog';
import {normalizeAnswer} from './normalize';
import type {RarityTier} from '../../shared/src/index';

type Review={base:string;difficulty:KelimeQuestion['difficulty'];daily:boolean;uncommon:string[];rare:string[];legendary:string[];rationale:string;text?:string;sources?:string[];remove?:string[]};
const split=(value:string)=>value.split(';').map(s=>s.trim()).filter(Boolean);
function review(base:string,difficulty:Review['difficulty'],daily:boolean,uncommon:string,rare:string,legendary:string,rationale:string,extra:Partial<Review>={}):Review {
 return {base,difficulty,daily,uncommon:split(uncommon),rare:split(rare),legendary:split(legendary),rationale,...extra};
}
/** Editorial recall difficulty, never observed popularity. Version 1 is immutable after release.
 * Reuses reviewed original pools; legacy catalog objects/IDs remain untouched for saved games.
 * Daily eligibility is limited to concrete noun/name categories, never authored social phrases.
 */
export const curatedReviews:Review[]=[
 review('mutfak-esyalari','easy',true,'Havan;Kevgir','Hamur fırçası;Sarımsak ezici','Salata kurutucu','Cooking basics are immediate; preparation accessories require a second association.'),
 review('evden-cikarken','easy',false,'Termos;Matara','Alışveriş listesi;Dudak balmı','Bez çanta','Pocket essentials precede less visible reusable accessories.'),
 review('tatil-valizi','easy',true,'Peştamal;Boyun yastığı','Seyahat adaptörü;Çamaşır torbası','Dikiş seti','Packing lists favor clothes before organization and repair items.'),
 review('kamp-malzemeleri','easy',true,'Branda;Hamak','Güneş paneli;Telsiz','Tamir bandı','Shelter basics are direct; power and repair supplies require camping-specific recall.',{remove:['Yemek','Filtre'],text:'Kamp ekipmanları ve kamp çantasına konulan somut eşyalar (yiyecek hariç)'}),
 review('plaj-esyalari','easy',false,'Şnorkel;Frizbi','Paddleboard;Pareo','Su geçirmez telefon kılıfı','Beach basics precede specialist water-sport and protective accessories.'),
 review('kafe-siparisleri','easy',true,'Salep;Ihlamur','Profiterol;Tiramisu','San sebastian','Everyday orders are direct; less routine desserts require more recall.',{text:'Kafede sipariş edilen içecek veya yiyecekler (kahve çeşitleri tek cevap sayılır)'}),
 review('okul-cantasi','easy',true,'Pergel;Gönye','İletki;Müzik defteri','Atlas','Daily stationery precedes lesson-specific tools and reference books.'),
 review('banyo-esyalari','easy',true,'Baskül;Diş ipi','Tuvalet pompası;Ağız gargarası','Sıcak su torbası','Visible fixtures precede infrequently used bathroom accessories.'),
 review('salon-esyalari','easy',true,'Berjer;Puf','Vitrin;Konsol','Şömine','Seating and screens are salient; storage furniture and permanent features less so.'),
 review('misafir-ikramlari','easy',false,'Şerbet;Kısır','Kazandibi;Kanape','Mercimek köftesi','Tea and snacks precede more preparation-intensive named dishes.'),
 review('market-atistirmaliklari','easy',true,'Pestil;Pirinç patlağı','Krokan;Galeta','Granola bar','Shelf staples precede less salient snack forms; no nutrition claims.'),
 review('giysiler','easy',true,'Trençkot;Panço','Salopet;Bindallı','Kaftan','Daily outerwear precedes specialty and ceremonial garments.',{text:'Günlük veya özel günlerde giyilen dış kıyafetlerin adları (iç giyim hariç)',remove:split('İç çamaşırı;Atlet;Külot;Sütyen;Boxer;Jüpon;Kombinezon;Korse;Gecelik;Sabahlık;Mayo;Bikini;Haşema;Pareo')}),
 review('ev-elektronigi','medium',true,'Projeksiyon;Nemlendirici','Hava temizleyici;Mutfak robotu','Elektrikli diş fırçası','Large appliances precede small electrical care devices.',{text:'Elektrikle çalışan ev cihazları (elektriksiz türler sayılmaz)'}),
 review('araba-parcalari','medium',true,'Kriko;Radyatör','Reflektör;Bijon anahtarı','Ruhsat','Cabin controls precede repair/safety equipment and vehicle documents.'),
 review('ofis-esyalari','medium',true,'Delgeç;Kaşe','Keson;Şerit düzeltici','Evrak tepsisi','Desk essentials precede document-processing and storage accessories.'),
 review('market-reyonlari','medium',false,'Bakliyat;Konserve','Züccaciye;Kırtasiye','Evcil hayvan','Food aisles precede nonfood departments.',{text:'Marketlerdeki reyon, bölüm veya ürün grubu adları',remove:['Kasa']}),
 review('spor-ekipmanlari','medium',false,'Direnç bandı;Kettlebell','Karabina;Kürek ergometresi','Magnezyum tozu','Ball sports precede gym and climbing accessories.',{text:'Spor ekipmanları (top ve raketlerde sporun adını da belirt)',remove:['Top','Raket']}),
 review('ulasim-araclari','medium',false,'Füniküler;Troleybüs','Rikşa;Monoray','Hovercraft','Road transport precedes less familiar named transport systems.'),
 review('mobilyalar','medium',true,'Şifonyer;Komodin','Dresuar;Etajer','Keson','Common seating precedes specific storage furniture names.'),
 review('telefon-rehberi','medium',false,'Veteriner;Terzi','Apartman yöneticisi;Muhasebeci','Kapıcı','Close contacts precede occasional service contacts; personal names are not required.'),
 review('lunapark-eglenceleri','medium',false,'Jonglör;Ayna labirenti','Pençe makinesi;Kayıp eşya bürosu','Çeşme','Rides precede performers and support facilities.'),
 review('ucus-seyahati','medium',false,'Körük;Apron','Bagaj etiketi;Kayıp bagaj bürosu','Havalimanı taksisi','Passenger documents precede airport operations and support services.'),
 review('giyim-aksesuarlari','medium',true,'Fular;Broş','Kravat iğnesi;Kol düğmesi','Cep mendili','Everyday accessories precede formalwear details.',{remove:['Jartiyer','Lens','Yaka','Manşet']}),
 review('tekerlekli-seyler','medium',false,'Transpalet;Servis arabası','Tekerlekli merdiven;Çay arabası','Televizyon sehpası','Road vehicles precede indoor wheeled equipment.',{text:'Tekerlekli türü bulunan araç ve eşyalar (tür adını söyle)'}),
 review('bahce-aletleri','hard',true,'Dirgen;Fide dikici','Aşı bıçağı;Toprak eleği','Toprak havalandırıcı','Gardening-specific terminology extends beyond common digging tools.',{text:'Bahçe bakımında kullanılan alet, ekipman ve malzemeler'}),
 review('tamir-aletleri','hard',true,'Kargaburun;Kumpas','İskarpela;Perçin tabancası','Çektirme','Specific workshop tools require trade vocabulary rather than generic repair verbs.'),
 review('muzik-aletleri','hard',true,'Obua;Fagot','Çeng;Rebab','Theremin','Less familiar instrument families require specialist recall; all answers are instrument names.'),
 review('baharatlar','hard',true,'Kakule;Mercanköşk','Mahlep;Yıldız anason','Garam masala','Named culinary herbs and blends extend beyond common seasonings.',{text:'Yemeklerde kullanılan baharat, ot, baharat karışımı veya çeşniler',remove:['Kuş üzümü']}),
 review('renkler','hard',true,'Ekru;Antrasit','Nefti;Kurşuni','Vişne çürüğü','Established Turkish shade names require more vocabulary than basic colors.'),
 review('koleksiyonlar','hard',false,'Kartpostal;Plak','Otel anahtar kartı;Kibrit kutusu','Para jetonu','Collection objects span memorabilia and specialist ephemera.',{text:'Koleksiyonu yapılabilen somut nesnelerin adları'}),
 review('sehir-yapilari','hard',false,'Viyadük;İskele','Trafo;Su kulesi','Baz istasyonu','Infrastructure-specific nouns extend beyond familiar public buildings.'),
 review('meslekler','hard',true,'Arıcı;Çilingir','Optisyen;Laborant','Meteorolog','Specific craft and scientific occupations require broader recall.'),
 review('istanbul-ilceleri','hard',true,'Çatalca;Silivri','Sultangazi;Sancaktepe','Çekmeköy','District recall is geographic knowledge, not population-based rarity.',{sources:['https://istanbulism.saglik.gov.tr/TR,54015/ilce-saglik-mudurlukleri.html']}),
 review('party-izmir-ilceleri','hard',true,'Foça;Tire','Beydağ;Kınık','Kiraz','District recall is geographic knowledge, not population-based rarity.',{sources:['https://www.izmir.bel.tr/tr/buyuksehirsinirharitasi/125/212']}),
 review('party-ankara-ilceleri','hard',true,'Beypazarı;Polatlı','Güdül;Çamlıdere','Evren','District recall is geographic knowledge, not population-based rarity.',{sources:['https://ankara.ktb.gov.tr/TR-152322/ilceler.html']}),
 review('party-bond-filmleri','hard',false,'Moonraker;Thunderball','On Her Majesty\'s Secret Service;The Living Daylights','The Man with the Golden Gun','Original-title recall across a fixed released series; no claim about audience popularity.',{text:'EON yapımı 25 James Bond filminin özgün adları (Dr. No–No Time to Die, 1962–2021)',sources:['https://www.aboutamazon.com/news/entertainment/james-bond-movies-watch-prime-video']}),
];
export const curatedRarity:Record<string,RarityTier>={};
export const curatedKelimeQuestions:KelimeQuestion[]=curatedReviews.map(review=>{
 const original=kelimeQuestions.find(q=>q.id===review.base);if(!original)throw Error(`Unknown curated base ${review.base}`);
 const id=`curated-1-${original.id}`;
 let answers=original.answers.filter(a=>!review.remove?.includes(a.text)).map(a=>({...a,id:a.id.replace(original.id,id),aliases:[...a.aliases]}));
 // Within this question these are answer families, not separately scorable subtypes.
 function merge(names:string[],text:string){
  const group=answers.filter(a=>names.includes(a.text));
  if(group.length!==names.length)throw Error(`Missing curated merge in ${id}`);
  answers=answers.filter(a=>!names.includes(a.text));
  answers.push({id:`${id}-${normalizeAnswer(text).replace(/[^a-z0-9]+/g,'-')}`,text,aliases:group.flatMap(a=>[a.text,...a.aliases])});
 }
 if(review.base==='kafe-siparisleri')merge(split('Türk kahvesi;Filtre kahve;Espresso;Latte;Cappuccino;Americano;Mocha;Soğuk kahve'),'Kahve');
 if(review.base==='mobilyalar'){merge(['Bank','Bench'],'Bank');merge(['Makyaj masası','Tuvalet masası'],'Makyaj masası');}
 if(review.base==='tekerlekli-seyler')merge(['Paten','Rollerblade'],'Paten');
 if(review.base==='koleksiyonlar'){merge(['Rozet','Pin'],'Rozet');merge(['Bilet','Konser bileti'],'Bilet');merge(['Kalem','Dolma kalem'],'Kalem');}
 if(review.base==='ev-elektronigi')for(const a of answers){if(a.text==='Diş fırçası'){a.text='Elektrikli diş fırçası';a.aliases=[];}if(a.text==='Ocak')a.text='Elektrikli ocak';if(a.text==='Tartı')a.text='Dijital tartı';}
 // Explicit family members for social play; each still scores once as the canonical family.
 if(review.base==='kafe-siparisleri')answers.find(a=>a.text==='Kahve')!.aliases.push('Flat white','Macchiato','Cold brew','Caffe latte','Buzlu kahve','Sütlü kahve');
 // Small, explicit coverage additions; no fuzzy semantic acceptance or hidden client pool.
 const additions:Record<string,readonly {text:string;aliases:string[]}[]>={
  'mutfak-esyalari':[{text:'Dondurma kaşığı',aliases:['Dondurma kepçesi']},{text:'French press',aliases:['Frenchpress','Kahve presi']}],
  'ofis-esyalari':[{text:'Akıllı tahta',aliases:['İnteraktif tahta']}],
  'ulasim-araclari':[{text:'Golf arabası',aliases:['Golf aracı']},{text:'Elektrikli kaykay',aliases:[]}],
 };
 for(const answer of additions[review.base]??[])answers.push({id:`${id}-v1-${normalizeAnswer(answer.text).replace(/[^a-z0-9]+/g,'-')}`,...answer});
 // Redundant keyboard/accent variants are already handled by the matcher.
 for(const answer of answers){const seen=new Set([normalizeAnswer(answer.text)]);answer.aliases=answer.aliases.filter(alias=>{const key=normalizeAnswer(alias);if(seen.has(key))return false;seen.add(key);return true;});}
 for(const tier of ['uncommon','rare','legendary'] as const)for(const text of review[tier]){
  const answer=answers.find(a=>a.text===text);if(!answer)throw Error(`Missing ${tier} answer ${id}: ${text}`);curatedRarity[answer.id]=tier;
 }
 return {...original,id,category:original.category,text:review.text??original.text,difficulty:review.difficulty,answers,sources:review.sources??['editorial:bimasa-curated-1:2026-12-06']};
});
export const dailyCuratedQuestions=curatedKelimeQuestions.filter((_,i)=>curatedReviews[i]!.daily);
/** Only the resolver includes old versions. Selection must use curatedKelimeQuestions. */
export const allKelimeQuestions=[...kelimeQuestions,...curatedKelimeQuestions];
