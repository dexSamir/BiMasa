import type {PortfolioFeatures} from '../../../packages/shared/src/index';
import type {FastifyInstance} from 'fastify';

export const publicPages: Record<string,{title:string;description:string;sections:readonly (readonly [string,string])[]}> = {
 '/oyunlar':{title:'BiMasa oyunları ve oyun kuralları',description:'BiMasa’da Renk, Okey ve Goygoy: aynı masa etrafında oyun ve sohbet.',sections:[['BiMasa nedir?','BiMasa, yetişkinler için oyun ve sohbeti aynı masada buluşturan bir sosyal oyun platformudur. Oyun bahane, sohbet şahane.'],['Hangi oyunlar var?','Renk bir renk ve sayı eşleştirme oyunudur. Okey taşlarla oynanır. Goygoy’da durum kartlarına meme seçilir.'],['Oyunlar nasıl seçilir?','Ana sayfadaki oyun seçimi masa kurmaya, arkadaşlarla özel masa oluşturmaya veya uygun bir masa aramaya yardımcı olur. Bazı modların erişimi sunucunun yayın ayarlarına bağlıdır.']]},
 '/oyunlar/renk':{title:'Renk nasıl oynanır? BiMasa oyun rehberi',description:'Renk oyununda kart eşleştirme, özel kartlar, son kart bildirimi ve takım oyunu.',sections:[['Amaç nedir?','Ortadaki kartın rengine veya sayısına uygun kart oynayarak elini bitir. Uygun kartın yoksa desteden çek.'],['Özel kartlar ne yapar?','Yön değiştirme, sıra atlama ve kart çekme kartları tur akışını değiştirir. Renk seçen kartta sonraki oyuncunun izleyeceği rengi seçersin. Kart çekme cezalarının biriktirilmesi masa ayarına bağlıdır.'],['Son kart ve masa seçenekleri','Tek kartın kalınca iki saniye içinde UNO! düğmesine bas. Süre dolarsa eline otomatik olarak bir kart eklenir. 7–0’da yeni tek kartlık el hemen devredilirse bildirimi kartı alan oyuncu yapar. Takım masasında karşı koltuktaki oyuncu takım arkadaşındır. 7–0 gibi ek kurallar masa kurulurken seçilir; geçerli masa ayarlarını kontrol et.']]},
 '/oyunlar/okey':{title:'Okey nasıl oynanır? BiMasa taş oyunu rehberi',description:'BiMasa Okey’de gösterge, gerçek ve sahte okey, perler ve el bitirme kuralları.',sections:[['Okeyde amaç nedir?','Elindeki taşları aynı renkte ardışık serilere veya farklı renklerde aynı sayı gruplarına ayır. El bitirirken bir taş bırakılır; kalan 14 taşın geçerli gruplara ayrılması gerekir. Yedi çift de geçerli bir bitiştir.'],['Gösterge ve sahte okey nasıl çalışır?','Gösterge taşının bir üst sayısı aynı renkte gerçek okeydir; 13’ten sonra 1 gelir. Sahte okey, bu elde gerçek okeyin temsil ettiği sabit sayı ve renk olarak kullanılır. Her taş yerine geçmez.'],['Sıra nasıl ilerler?','Sıranda desteden veya izin verilen önceki oyuncunun bıraktığı taştan al, sonra taş bırak. İstaka düzenleme ve elle açılan yardım her zaman kullanılabilir; isteğe bağlı öğretici ipuçlarını masa araçlarından kapatabilirsin.']]},
 '/oyunlar/goygoy':{title:'Goygoy nasıl oynanır? Durum ve meme oyunu',description:'Goygoy’da durum kartına meme seç, favorine oy ver ve tur ile maç kazananını gör.',sections:[['Goygoy nedir?','Bir durum kartı açılır. Her oyuncu elindeki meme kartlarından duruma en iyi uyduğunu düşündüğünü seçer. Amaç aynı duruma farklı tepkileri birlikte görmektir.'],['Oylama ve puanlar','Gönderimler açıldıktan sonra kendi gönderimin dışında bir favori seçebilir veya oyunu pas geçebilirsin. Sonuç ekranı oyları, tur kazananını ve toplam puanları gösterir.'],['Tur kazananı maç kazananı mıdır?','Her zaman değil. Tur sonucu o turdaki oylarla, maç sonucu ise bütün turların toplamıyla belirlenir. Eşitlikte kazananlık paylaşılabilir. Botlu antrenman rekabetçi istatistiklere katılmaz.']]},
 '/oyunlar/kelime-savasi':{title:'Kelime Savaşı nasıl oynanır? Klasik ve Parti',description:'Kelime Savaşı’nda kategoriye uygun cevaplar, tekrar kontrolü, canlar ve Parti jürisi.',sections:[['Kelime Savaşı nedir?','Ortak kategoride sırayla cevap verilen bir kelime oyunudur. Sıran geldiğinde daha önce kullanılmamış, sorunun sınırlarına uygun bir cevap yaz. Süre dolduğunda veya pas geçtiğinde can kaybedebilirsin.'],['Geçerli bir cevap neden reddedilebilir?','Oyun sonlu bir cevap kataloğu kullanır. Yazım ve noktalama normalleştirilse de her geçerli kelime katalogda bulunmayabilir. Aynı cevap ailesinin tekrarları yeni cevap sayılmaz.'],['Parti modu ve jüri','Parti yalnızca sunucuda açılmış uygun masalarda kullanılabilir ve en az üç oyuncu gerektirir. Uygun insanlı masalarda katalog dışı cevaplar mevcut jüri kurallarıyla incelenebilir; onay yalnızca o maç için geçerlidir. Nadirlik puanları 10, 25, 50 ve 100’dür.']]},
 '/nasil-oynanir':{title:'BiMasa sık sorulan sorular ve başlangıç rehberi',description:'BiMasa masaları, antrenman, hazır olma, öğretici ipuçları ve maç sonrası sohbet hakkında sorular.',sections:[['Başlamak için ne yapmalıyım?','Bir oyun seç ve masa seçeneklerini incele. Hizmeti kullanmak için belirtilen yaş, hesap ve erişim koşullarını karşılaman gerekir. Bu sayfalar yalnızca kamuya açık oyun bilgisidir.'],['Hazır olmayı iptal edebilir miyim?','Sonraki aşama sunucu tarafından başlatılana kadar hazır durumunu iptal edebilirsin. Bütün gerekli oyuncular hazır olduğunda aşama başlayabilir; başlamış bir maç geri alınmaz.'],['Öğretici ipuçları nasıl kapanır?','Masa araçlarındaki öğretici ipuçları seçeneği bu tarayıcıda saklanır. Bağlantı hataları, süreler ve kural ihlalleri görünmeye devam eder. Yardımı kendin açabilirsin.'],['Maçtan sonra sohbet devam eder mi?','Sohbetin açık olduğu uygun masalarda maçtan sonra sohbet ve yeniden oynama seçenekleri devam eder. Özel mesajlar ve masa konuşmaları arama motorları için yayımlanmaz.']]},
 '/topluluk':{title:'BiMasa topluluk ve güvenlik bilgileri',description:'BiMasa’da saygılı sohbet, gizlilik, engelleme ve bildirme araçları.',sections:[['Saygılı masa','Diğer oyunculara saygılı davran. Taciz, ayrımcılık ve kişisel bilgilerin izinsiz paylaşılması kabul edilmez.'],['Kontrol sende','Oyuncu menüsünden mevcut sessize alma, engelleme ve bildirme araçlarına ulaşabilirsin. Bildirim göndermek başka oyuncunun özel konuşmalarını görme hakkı vermez.'],['Gizlilik','Profil ayrıntıları ve istatistiklerin görünürlüğü mevcut paylaşım ve yetkilendirme kurallarına bağlıdır. E-posta, özel mesajlar ve dahili kayıtlar kamuya açık oyun rehberlerinin parçası değildir.']]},
};
publicPages['/oyunlar/cizgi-zinciri']={title:'Çizgi Zinciri nasıl oynanır? BiMasa hikâye oyunu',description:'Yaz, çiz, tahmin et. 3–10 kişiyle cümlelerin çizimlere dönüştüğü bir hikâye zinciri.',sections:[['Yaz, çiz, tahmin et','Herkes aynı anda kendi cümlesini yazar. Cümlen başka bir oyuncuya gider ve bir çizime dönüşür. Sonraki oyuncu yalnızca çizimi görür ve onu anlatır.'],['Her oyuncu ayrı bir zincirde','Her aşamada herkes başka bir hikâyeye katkıda bulunur. 4–8 kişi önerilir; 3–10 kişi oynayabilir. Süre dolunca sunucuya kaydedilen çizim veya cevap otomatik gönderilir. Kaydedilmiş katkı yoksa tarafsız bir ara verilir.'],['Hikâyeler ve gizlilik','Sonunda tüm hikâyeler sırayla açılır. Kazanan veya sıralama yoktur. Çizimler özel masada kalır; dışa aktarmak için her katkı sahibinin açık izni gerekir. Oyun sunucunun yayın ayarına bağlıdır.']]};
const archivedKelime=publicPages['/oyunlar/kelime-savasi'];
function navigationPages(features:Partial<PortfolioFeatures>){return Object.entries(publicPages).filter(([path])=>path==='/oyunlar/kelime-savasi'?features.kelime===true:path==='/oyunlar/cizgi-zinciri'?features.cizgi===true:true);}
export const escapeHtml=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function indexingAllowed(origin?:string) {
 if(!origin)return false;
 let url:URL;try{url=new URL(origin)}catch{return false}
 return url.protocol==='https:' && !/(localhost|127\.0\.0\.1|staging|preview)/i.test(url.hostname);
}
const guideArt: Record<string, string> = {
  '/oyunlar': 'workspace-discovery.webp',
  '/nasil-oynanir': 'workspace-binoculars.webp',
  '/oyunlar/renk': 'workspace-renk.webp',
  '/oyunlar/okey': 'workspace-okey.webp',
  '/oyunlar/goygoy': 'workspace-goygoy.webp',
  '/oyunlar/cizgi-zinciri': 'workspace-cizgi.webp',
  '/oyunlar/kelime-savasi': 'kelime.svg',
  '/topluluk': 'community-post.svg',
};

export function publicNavigation(features: Partial<PortfolioFeatures> = {}, currentPath?: string) {
  const links = navigationPages(features).map(([path, page]) =>
    `<a href="${path}"${path === currentPath ? ' aria-current="page"' : ''}>${escapeHtml(page.title)}</a>`
  );
  return `<nav class="public-guide-links" lang="tr" aria-labelledby="guide-title">
    <p id="guide-title">Oyun rehberleri</p>
    <div>${links.join('')}</div>
  </nav>`;
}

export function publicMetadata(html:string,origin:string,path='/',title='BiMasa · Oyun bahane, sohbet şahane',description='Renk, Okey ve Goygoy: BiMasa’da aynı masada oyun ve sohbet.') {
 const canonical=new URL(path,origin).href;
 return html.replace(/<title>[^<]*<\/title>/,'').replace(/<meta (?:name="(?:description|twitter:[^"]+)"|property="og:[^"]+")[^>]*\/>/g,'').replace('</head>',`<title>${escapeHtml(title)}</title><meta name="description" content="${escapeHtml(description)}"><link rel="canonical" href="${escapeHtml(canonical)}"><meta property="og:type" content="website"><meta property="og:site_name" content="BiMasa"><meta property="og:locale" content="tr_TR"><meta property="og:title" content="${escapeHtml(title)}"><meta property="og:description" content="${escapeHtml(description)}"><meta property="og:url" content="${escapeHtml(canonical)}"><meta property="og:image" content="${escapeHtml(new URL('/icons/bimasa-512.png',origin).href)}"><meta name="twitter:card" content="summary"><meta name="twitter:title" content="${escapeHtml(title)}"><meta name="twitter:description" content="${escapeHtml(description)}"></head>`);
}
export function publicPage(path:string,origin:string,features:Partial<PortfolioFeatures>={}) {
 const page=path==='/oyunlar/kelime-savasi'&&!features.kelime?{...archivedKelime,title:'Kelime Savaşı geçici olarak kapalı',description:'Yeni Kelime Savaşı maçları ve Günün 7’si oturumları geçici olarak kullanılamıyor.',sections:[['Kayıtlar korunuyor','Önceki maçlar, oyun kuralları ve istatistikler korunur. Diğer oyunlara ana sayfadan ulaşabilirsin.']] as const}:publicPages[path];if(!page)return null;
 const schema={'@context':'https://schema.org','@type':'WebPage',name:page.title,description:page.description,inLanguage:'tr',url:new URL(path,origin).href};
 const artwork = guideArt[path];
 const sections = page.sections.map(([heading, text], index) => `<section id="konu-${index+1}" tabindex="-1">
   <span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
   <h2>${escapeHtml(heading)}</h2><p>${escapeHtml(text)}</p>
 </section>`).join('');
 const html=`<!doctype html><html lang="tr"><head>
 <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
 <link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/public-guide.css"><link rel="stylesheet" href="/community.css">
 <link rel="icon" href="/art/mark.svg">
 <script type="application/ld+json">${JSON.stringify(schema).replace(/</g,'\\u003c')}</script></head>
 <body>
 <a class="skip" href="#main">İçeriğe geç</a>
 <header><a href="/"><img src="/art/mark.svg" width="32" height="32" alt="">BiMasa</a><span>Oyun bahane, sohbet şahane.</span></header>
 <main id="main" tabindex="-1">
 <div class="intro">
 <div><h1>${escapeHtml(page.title)}</h1><p>${escapeHtml(page.description)}</p></div>
 ${artwork ? `<img src="/art/${artwork}" width="240" height="168" alt="">` : ''}
 </div>
 <div class="chapters">
 ${page.sections.length > 1 ? `<nav aria-label="Bu sayfada"><strong>Bu sayfada</strong>
 ${page.sections.map(([heading],i) => `<a href="#konu-${i+1}">${escapeHtml(heading)}</a>`).join('')}
 </nav>` : ''}
 <div>${sections}</div>
 </div>
 </main>
 <footer>${publicNavigation(features, path)}</footer></body></html>`;
 return publicMetadata(html,origin,path,page.title,page.description);
}
export function missingPage(preference = '') {
 const primary = preference.split(/[-,;]/, 1)[0].trim().toLowerCase();
 const lang = primary === 'az' || primary === 'en' ? primary : 'tr';
 const [title, description, link] = {
   tr: ['Sayfa bulunamadı', 'Bu bağlantı artık geçerli olmayabilir.', 'Topluluk ve güvenlik'],
   az: ['Səhifə tapılmadı', 'Bu keçid artıq etibarlı olmaya bilər.', 'İcma və təhlükəsizlik'],
   en: ['Page not found', 'This link may be out of date.', 'Community and safety'],
 }[lang];
 return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 <title>${title} · BiMasa</title><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/community.css">
 <link rel="icon" href="/art/mark.svg"></head>
 <body class="missing"><main>
 <img src="/art/workspace-binoculars.webp" alt="" width="216" height="136">
 <strong>BiMasa · 404</strong><h1>${title}</h1><p>${description}</p>
 <a href="/topluluk" hreflang="tr">${link}</a></main></body></html>`;
}

export function registerPublicContent(app:FastifyInstance,origin:string,features:Partial<PortfolioFeatures>={}) {
 const indexable=indexingAllowed(origin);
 app.get('/robots.txt',async(_request,reply)=>reply.type('text/plain').send(indexable?`User-agent: *\nDisallow: /api/\nDisallow: /masa\nDisallow: /gunun-7si\nDisallow: /@\nDisallow: /moderation.html\nSitemap: ${origin}/sitemap.xml\n`:'User-agent: *\nDisallow: /\n'));
 app.get('/sitemap.xml',async(_request,reply)=>reply.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${(indexable?['/',...navigationPages(features).map(([path])=>path)]:[]).map(path=>`<url><loc>${escapeHtml(new URL(path,origin).href)}</loc></url>`).join('')}</urlset>`));
 for(const path of Object.keys(publicPages))app.get(path,async(_request,reply)=>reply.header('Cache-Control','public, max-age=0, must-revalidate').type('text/html').send(publicPage(path,origin,features)));
}
