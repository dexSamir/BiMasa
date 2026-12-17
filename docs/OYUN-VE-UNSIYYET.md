# BiMasa Family 3.1 · Oyun və ünsiyyət üzrə mühəndislik hesabatı

18 dekabr 2026 · Lokal pilot · codex/family

İş qovluğu /Users/samirhebibov/Documents/Family/BiMasa olaraq qalıb. Bütün əmrlər bu kökdən işləyir. Dev və ayrıca QA prosesi növbə ilə yalnız 127.0.0.1 üzərində 4292 portundan istifadə edir. Production reposuna və remote-a dəyişiklik edilməyib.

## Okey

Göndərilən əl qalibdir. Göstərici qara 2 olduqda qara 3 nömrəli daş sərbəst joker olur. Ulduzlu saxta Okey yalnız qara 3 dəyərini daşıyır. Odur ki, qara 2–★–4, dörd 11, qara 7–8–9 və qırmızı 7–8–9–10 bütün 14 daşı bölüşür. İstakadakı boşluqlar server üçün məcburi qrup sərhədi deyil. Avtomatik düzülüş qırmızı 11-i ardıcıllığa əlavə etsə belə server başqa bölgünü tapa bilir.

İlkin mühərrik həmin əli qəbul etdi. Problem brauzerdə idi. Tiles komponenti sürükləməni adi atma sahəsində tanıyır, bitişi kliklə göndərirdi. İndi buraxma və önbaxış eyni iki hədəfi tanıyır, bayraq finish, sağ tərəf discard göndərir. Bitiş reviziyası, oyunçu, mərhələ, son daşın əldə olması və qalan daşların bölgüsü serverdə yoxlanır. Validator üçün istisna yoxdur. Göstərici qızılı çərçivə, dəstə üst-üstə daşlar, bitiş bayraqla fərqlənir. İstaka daşının üzü saxlanılıb.

rules.check.ts iki saxta daş nüsxəsini və real qara 3-ü hər iki seriya parametrində yoxlayır. regression/okeyMotion.mjs ayrıca QA qarışdırması ilə əvvəl normal oyun, sonra yeddi cüt, sonda şəkildəki əl ilə oynayır. Sonuncuda qara 2 rədd olunur, mavi 9 qəbul edilir. Bu paylama yalnız FAMILY_QA və OKEY_MOTION birlikdə açıq olanda işləyir.

## Mesaj və iştirak

Əvvəlki faizlə mərkəzləşdirmə mesajın koordinatını itirirdi. Ortaq Chat komponentində seçilən baloncuk ölçülür. Brauzerin üst qatında bir popover açılır, görünən söhbət sahəsi və visualViewport kəsişməsinə yerləşdirilir. Scroll, ölçü dəyişməsi və klaviatura üçün eyni hesablama işləyir. Görünüşdən çıxan mesajın menyusu bağlanır. Escape, kənara toxunma, sağ klik və uzun basma saxlanılıb.

Server hər qonağın canlı socket-lərini bir çoxluqda saxlayır. İlk bağlantı sayılır, sonuncu qopanda say azalır. Masadakı 60 saniyəlik yer qoruması bu saya daxil deyil. Botlar və fəaliyyətsiz profillər çıxarılır. Eyni brauzer profilində qonaq açarı paylaşılır, Web Locks olan brauzerlərdə ilk girişlər də növbələnir. Eyni adam ayrı brauzer profilindən daxil olarsa onu etibarlı birləşdirmək mümkün deyil. Ortaq cihazda ayrı brauzer profilləri vacibdir. Açarın lokal saxlanması qapalı pilot qərarıdır.

## UNO

Kartın rəngi, ədədi və ya hərəkəti uyğun gəlməlidir. Adi joker rəng seçir. Uyğun rəng varkən +4 oynamaq ayrıca blöf seçimi tələb edir. Uğurlu etirazda oynayan dörd, uğursuz etirazda etirazçı altı kart götürür. Könüllü çəkmədən sonra yalnız çəkilən kart oynana bilər və ya pas verilir. +2 cəza və növbə buraxma yaradır. Cəza yığma və 7/0 əl dəyişməsi bu variantlarda açılmayıb. İki nəfərdə istiqamət dəyişikliyi gedişi oynayana qaytarır. Klasik 2–10 iştirakçı üçündür. 2×2 rejimində qarşı-qarşıya oturanlar ortaqdır, tərəfdaşın kartları gizlidir. Rəqibin rəqəm kartı öz dəyəri, hərəkət 20, joker 50 xal verir.

İki kartda UNO seçimi növbəti gedişə bağlanır. Bir kart qalanda oyunçu pəncərə bağlanana qədər ayrıca elan edə bilər. Vaxtında tutan rəqib iki kart cəzası tətbiq etdirir. Tərəfdaş bunu edə bilməz. Bot iki kartdan birinə düşərkən elan edir. Köhnə reviziya və əsassız əvvəlcədən elan rədd edilir.

Server uğurlu gedişlə aktyorun oturacağını, elan faktını və götürülən kart saylarını ötürür. Rəqibin açıq kartı öz oturacağından mərkəzə 285 ms ərzində gedir. Çəkilən kartların yalnız arxası görünür, hər növbəti kart 48 ms gecikir. Əlaqə dəyişəndə, reviziya atlananda və reduced motion aktiv olanda köhnə uçuş göstərilmir. Animasiya yeni səs kanalı yaratmır. Matç bitəndə yekun görünüş üstün tutulur.

## Goygoy

Family tarixçəsi, family-checkpoint-901db389.tgz və Family-history.tar.gz yoxlanıb. Əvvəlki ekran şəkilləri müstəqil yayımlama hüququ olan şəkil kolleksiyasını təsdiq etmir. Bərpa edilə bilən əlavə üçüncü tərəf şəkilləri tapılmadı. Aktiv 106 kart saxlanıldı, 24 yeni orijinal türk və ümumi internet yumoru nümunəsi ilə 130 fərqli başlıq alındı. Mənbə, layihəyə aidlik, təsdiq və kateqoriya src/original/content.ts daxilindədir. Bunlar layihədaxili mənşə qeydləridir. Kartların SVG təsviri yerli çəkilir, xarici şəkil sorğusu yoxdur. Altılı paylama, əvəzləmə və səsvermə saxlanılıb.

## Rəsm və server

Hər iki rejim src/Studio.tsx istifadə edir. Sabit 1000 × 625 koordinat səthi ekrana uyğun ölçülür, mübadilə üçün koordinatlar 0–1 aralığına gətirilir. Qələm, fırça, pozan, xətt, kvadrat, düzbucaqlı, dairə, ellips, iç dolğusu, bitişik sahəni rəngləyən vedrə, 16 rəng, qalınlıq, geri və irəli addım, təmizləmə var. 60 addımlıq redaktə tarixçəsi cihazdadır. Yenilənmə son server eskizini qaytarır, lokal undo tarixçəsini qaytarmır.

Eskiz ən tez 110 ms fasilə ilə göndərilir. Server müraciətləri 65 ms, cavabları 220 ms interval ilə məhdudlaşdırır. Bir rəsm 48 000 bayt, 120 iz, bir izdə 180 nöqtə, cəmi 2400 nöqtə və səkkiz vedrə əməliyyatı ilə məhduddur. Socket giriş sərhədi 52 000 baytdır. Server otağı, əl nömrəsini, addımı, rolu, sıra nömrəsini və sxemi yoxlayır. Tam eskiz göndərildiyi üçün böyük masalarda şəbəkə yükü artacaq. İnternet yük sınağı aparılmayıb.

**Çizgi Zinciri.** 3–10 oyunçu eyni zamanda yazır. Hər addımda əvvəlki iştirakçının son işi ötürülür. Addım sayı oyunçu sayıdır. Normal yazı, rəsm və təxmin müddətləri 40, 75 və 35 saniyədir. Qaralama yalnız müəllifə qaytarılır. Vaxt bitəndə son mövcud rəsm istifadə olunur, boş addım ayrıca işarələnir. Sonda zəncirlər, addım-addım oynatma, reaksiyalar və söhbət açılır. Özəl masada yekun təqdimat hazırkı avtomatik qayıdış müddəti ilə məhduddur.

**Çiz ve Tahmin Et.** 3–10 insan, standart hədəf 100, digər seçimlər 50 və 150. Yalnız çəkənə iki söz görünür. 10 saniyədə seçim yoxdursa növbə keçir. Hamı ardıcıl boş keçirsə oyun dayanır. Normal rəsm müddəti 75 saniyədir. İlk izdən etibarən təxmin mümkündür. Rəsm göndəriləndən sonra 15 saniyə, xülasəyə 5 saniyə verilir. Hamı tapanda xülasə dərhal açılır. Sürətli və rahat temp rəsm və son cavab müddətlərini 0,7 və 1,4 əmsalı ilə dəyişir.

Düzgün cavab sırası üzrə 12, 10, 8, 7, 6, 5, 4, 3, 2 xal verilir. İlk ikisi üstünlük qazanır, sonuncuya da iştirak dəyəri qalır. Çəkən hər fərqli düzgün cavaba 3 xal alır. Üç nəfərdə bu maksimum 6, on nəfərdə 27 xaldır. Böyük masada aydın rəsm daha yüksək qiymət alır. Hamı eyni sayda çəkmək imkanı əldə etsin deyə həddi keçən dövr bitirilir. Ən yüksək xal qalibdir, bərabər nəticə paylaşılır. Xallar yalnız oyundadır.

Türkcə I/İ/ı, diakritiklər və boşluqlar normallaşdırılır. Yalnız tam uyğunluq qəbul edilir. Digərlərinə düzgün sözün özü yekunadək ötürülmür. Gizlətmə və lokal şikayət var. Mətn, link və telefon filtrləri avtomatik şəkil moderasiyası təmin etmir. Şikayətlər proses yaddaşındadır. Server dayansa canlı oyun, eskiz və mesajlar itir.

## Alətlər

Graphify AST analizi 51 TypeScript faylında 642 düyün və 1819 əlaqə göstərdi. Tiles → release, validateOkeyHand → groupOkeyHand, react → transmit, broadcast → sync, useCardMotion → fly, Match.act → studioMove → syncDrawing, Match.view → assignedChain və Canvas → publish əlaqələri kodla tutuşduruldu. Dinamik socket və CSS koordinatlarını brauzer sınaqları yoxladı.

Karpathy Guidelines, apple-design, ui-ux-pro-max, react-patterns, typescript-patterns və ui-check tövsiyələrindən, Graphify, Serena, Playwright MCP, Playwright skriptləri və axe-dan istifadə edildi. Keçidlərdə Framer Motion, kartlarda Web Animations API işləyir. Astryx, Hallmark, Hairline, Unslop, 21st Dev MCP, Figma MCP və əlavə üç Karpathy paketinin quraşdırılmış uyğun nüsxələri təsdiqlənmədi. Onlara nəticə aid edilmir.

## Yoxlama qeydləri

- npm test iki dəstdə 44 və 46 testi keçdi. npm run build TypeScript və Vite yoxlamalarını bitirdi.
- QUICK=1 node browser.mjs oyun, söhbət, əl hərəkəti, qayıdış, profil və dəvət axınını tamamladı. İki mövzu, 390 və 1440 piksel oyun ekranları, seçilmiş axe yoxlamaları və üfüqi daşma yoxlamalarında qeydə alınan xəta sayı 0 oldu. QUICK bəzi köməkçi ekranların təkrar çəkilişini buraxır.
- Chromium-da bir lokal ölçmədə LCP 52 ms, CLS 0, 31 UNO əməliyyatı 42–117 ms oldu. Bu rəqəmlərə brauzer avtomatlaşdırması da daxildir. Real şəbəkə və ya istifadəçi göstəricisi kimi şərh edilməməlidir.
- matrix.mjs 16 rejim və söhbət sınağı, otaq izolyasiyası, sürət məhdudiyyəti, məxfi əllər və səhv gedişləri yoxladı. regression/modes25.mjs maksimum masaları, cütləri, kart önbaxışını və rəsm növbəsini yoxladı. regression/drag25.mjs iki brauzerdə kartı sinxronlaşdırdı. regression/audio.mjs 14 tanınmış siqnalı və naməlum səsin verilməməsini yoxladı. regression/family24.mjs komanda, geri sayma, mobil cavab və mətn limitini keçdi.
- regression/studio.mjs üç müstəqil brauzer kontekstində bütün alətləri, piksel eyniliyini, cavab məxfiliyini, yenilənməni, 12 turu və 100 xal həddinin yekununu keçdi. Canlı studiyada axe boş siyahı qaytardı. Zəncir rejimi browser.mjs daxilində üç real kontekstdə cümlədən final və təkrar oyuna qədər keçdi.
- Mobil ölçü və toxunma Chromium emulyasiyasında yoxlanıb. Fiziki iOS və Android klaviaturası, VoiceOver, zəif şəbəkə, eyni vaxtda çoxsaylı tam masalar və hər brauzerdə animasiya kadrları ayrıca yoxlanmayıb. Bütün ekranlarda tam əlçatanlıq sertifikatı iddia edilmir.
- social.qa.mjs beş sessiyada dörd fəaliyyətdən eyni masaya qayıdışı, mesajın və yazılmaqda olan mətnin saxlanmasını, təklifin bitməsini, yenidən başlatmanı, bloklama və silinməni yoxladı. 360–1920 piksel aralığında söhbət ekranları çəkildi. İki axe nəticəsi boş idi.
- Son build ilə OKEY_MOTION=1 npm run qa 15 daş hərəkətini və şəkildəki dörd qrupu təsdiqlədi. Səhv daşdan dərhal sonra düzgün daş atılanda köhnə xəbərdarlığın silinməsi də yoxlanıldı. INTERACTION=1 npm run qa paralel ilk vərəqləri, ayrı qonağı, yenilənməni, çıxışı, botların sayılmamasını və hər üç UNO rejimində açıq kart və örtülü çəkiliş animasiyalarını təsdiqlədi.
- Yekun build-də gzip ölçüləri əsas JS üçün 135,70 kB, Party üçün 34,14 kB, Cards üçün 18,25 kB oldu. Vite Zod daxilindəki bəzi optimallaşdırma şərhlərini çıxarmaq barədə xəbərdarlıq verdi. Yığım uğurla tamamlandı. Adi server başlamazdan əvvəl .family31.json üçün SHA-256 müqayisəsi keçdi. 4292-də cavab verən HTML və əsas JS diskdəki dist ilə bayt səviyyəsində eynidir.
- Sınaqlar mərhələli aparılıb. Bütün dəstlər hər son kiçik düzəlişdən sonra təkrar işlədilməyib. Eyni anda iki yeni vərəq sınağı və bildirişin silinməsi son yığımda təkrar yoxlanıb.
