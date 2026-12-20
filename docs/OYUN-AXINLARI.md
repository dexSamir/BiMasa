# BiMasa oyun axınları

Graphify ilə `src/`, `server.ts`, `engine.ts` və `okey.ts` üzrə qurulan qrafda 694 düyün və 1834 əlaqə var. Qraf funksiya və komponent asılılıqlarını göstərir. CSS mövqelərini, Socket.IO hadisələrini və dinamik oyun seçimini ayrıca mənbə kodunda yoxladım.

| Sahə | Axın və nəticə |
| --- | --- |
| Okey | `Tiles.preview` hədəfi müəyyən edir. `release` son görünən hədəfi istifadə edir. `receive` üçün `openRackSlot` yeni daşa yer ayırır. Serverdə `Match.act` → `okey.apply` → `discard` → `groupOkeyHand` bitişi yoxlayır. İstakadakı sürükləmə yalnız əl dəyişdikdə və ya hərəkət ləğv ediləndə sıfırlanır. Başqa oyunçunun gedişi zamanı server reviziyası dəyişsə də yerli düzülüş davam edir. Daş götürmə və atma yenə də cari reviziyaya bağlıdır. |
| Çat | `Arena` → `Chat`. Mesaj menyusu balonun və siyahının sərhədləri ilə `visualViewport` ölçülərinə əsaslanır. Yaşıl vaxt zolağı çıxarılıb. Mafiyada gecə və oyunçu kənarlaşdırılanda masa çatına yazmağı həm interfeys, həm də server məhdudlaşdırır. Mobil söhbət ayrıca açılır. |
| Animasiya | `Cards` → `useCardMotion` → `fly` serverin təsdiqlədiyi kart hadisəsini göstərir. `TileMotion` yerli sürükləmə ilə eyni reviziyalı hərəkəti təkrarlamır. Uzaq oyunçuların hərəkətləri və klaviatura ilə daş çəkmə animasiyası qalır. |
| Onlayn iştirak | Server eyni qonağın bağlantılarını `links` daxilində saxlayır. Son bağlantı bağlananda onlayn status dəyişir. `sync` görünən oyunçuları və botları ayrıca seçir. |
| Çizim | `studioMove` → `syncDrawing` → `project`. Zəncirdə mətn və rəsm mərhələləri növbələşir. Xallı rejimdə seçim, rəsm, təxmin və nəticə mərhələləri var. `done` hər oyunçunun edə biləcəyi əməliyyatlardan hesablanır. |
| Sinxronlaşma | `scheduleTick` → `tick` → `Match.auto` və ya `Match.advance` → `update`. Botların düşünmə müddəti UNO-da 1,6 saniyə, digər botlu oyunlarda 1 saniyədir. İnsan gedişindən sonra botun vaxtı yeni gedişin başlanğıcından hesablanır. |
| Server və brauzer | `action` → `Match.act` → `update` → `local` → `sync` → `Match.view` → `view`. UNO-da `renk.project` yalnız 2×2 rejimində qarşıdakı tərəfdaşın əlini də göndərir. Dəvət açarını yalnız boş yeri olan açıq və ya özəl masanın sahibi alır. |
| Komponentlər | `App` profil üçün `ProfileEditor`, dəvət üçün `JoinInvite`, oyun üçün `Arena` göstərir. `Arena` daxilində `ShareInvite`, `PlayerFace`, `Chat` və uyğun oyun komponenti işləyir. `MafiaTable` ayrıca yüklənir. |

## Mafiya

`Match.act` → `Mafia.act` → `Mafia.advance` → `Match.syncMafia` ardıcıllığı hər mərhələdə hər oyunçudan bir qərar qəbul edir. Mərhələ bitəndə gecikmiş qərarlar rədd edilir. `Mafia.view` hər oyunçu üçün ayrıca hazırlanır. Komissarın araşdırması gizlidir. İki mafiyalı masada tərəfdaşlar bir-birini və gecə seçilmiş hədəfi görə bilir.

4–6 nəfərə bir, 7–8 nəfərə iki mafiyalı düşür. Hər masada bir həkim və bir komissar var. Qalanları şəhər sakinləridir. Eyni sayda ən çox səs alan oyunçular masada qalır. Ardıcıl üç tur heç kim çıxmasa, oyun heç-heçə bitir.

Boş 4292 portunda `MAFIA=1 npm run qa` dörd oyunçunun kartlarını, yenidən qoşulmanı, qorunan hədəfi, araşdırmanı, səsverməni, səkkiz nəfərlik mobil düzülüşü və Okeydə rəqib növbələri zamanı sürükləməni yoxlayır.

## Qaydalar və paylaşma

[Mattel UNO qaydalarında](https://service.mattel.com/instruction_sheets/W2085-UNO.pdf) oyunçu UNO deməyi unudub növbəti oyunçu gedişə başlamadan yaxalananda iki kart çəkir. BiMasa-da rəqib bunu özü edə bilər. Heç kim tutmasa, server növbəti gedişdə cəzanı avtomatik tətbiq edir. Oyunçu həmin vaxtadək UNO deyə bilər. +4 etirazında yalnız kart oynanarkən əldə qalan kartlar göstərilir.

Masa sahibi **Paylaş** menyusundan linki kopyalaya və ya WhatsApp seçə bilər. Cihazın paylaşma menyusu Instagram təklif edirsə, oradan da paylaşmaq mümkündür. Linki açan şəxs **Davete katıl** düyməsini seçir. Yerli 127.0.0.1 ünvanı eyni cihazda işləyir. Başqa cihazlar üçün hər iki oyunçu eyni yayımlanmış serverə daxil olmalıdır.

## Atlas

`ModePicker` → `configFor` → `Match` → `Atlas` yolunda server 2–8 iştirakçı, $500–$3000 başlanğıc pulu, xəritə və qayda seçimlərini yoxlayır. `available` özəl link rejimində otaq nişanını yoxlayır. Botlar söndürülübsə, server həm botla məşqi, həm də boş yerlərin botlarla doldurulmasını rədd edir.

`AtlasTable` gedişi otaq, oyun, addım və reviziya ilə göndərir. `Atlas.act` zər atma, alma və idarəetmə mərhələlərində hər aktiv oyunçuya növbə başına bir takas təklifi göndərməyə imkan verir. Təkliflər masadakı hər kəsə açıqdır. Növbə sahibi və vaxt limiti dəyişmir. X düyməsi yalnız pəncərəni bağlayır. Təklifi alan oyunçu qəbul, rədd və ya qarşı təklif edə bilər. Göndərən təklifi geri çəkə bilər. Hər cütlük üçün bir təklif açıq qalır. Qarşı təklif əvvəlkini əvəz edir. Şərtlər artıq ödənə bilmirsə, server təklifi siyahıdan çıxarır. Təklif qəbul və ya rədd edildikdən sonra `Journal` həmin vaxtın balanslarını, məbləği və mülkləri masadakı hər kəsə göstərir. İpotekalı mülklər takasda borcu ilə birlikdə keçir. Təklifdə ipotekanın bağlanma məbləği görünür. İpoteka vəziyyəti dəyişəndə açıq təklif ləğv olunur. Mərkəzdəki tarixçədə və jurnalda son 160 hadisəyə baxmaq olur. Zərlərin rəqəmləri yalnız atış zamanı göstərilir.

`Match.syncAtlas` sərvəti, növbəni və qərar müddətini yeniləyir. `rollId` zər animasiyasını yeni atışla bağlayır. Qoşa zər bonusu aktivdirsə, məcburi əməliyyatlardan sonra oyunçu birbaşa təkrar atır. Ardıcıl üçüncü qoşa həbsə aparır. Klassik xəritədə 40 xana, 8 ölkə və 22 şəhər var. Hava limanları Klassik xəritədə 5, 15, 25 və 35-ci, Böyük Dünya xəritəsində 7, 21, 35 və 49-cu xanalardadır. Böyük Dünya xəritəsi 56 xanadan, 12 ölkədən və 40 şəhərdən ibarətdir. Hər tərəfdə iki üçşəhərli və bir dördşəhərli ölkə var. Hər iki xəritədə Türkiyə qrupu Bursa, Ankara və İstanbuldan ibarətdir. Hər fərqli ölkənin şəhərinə ilk dəfə düşəndə pasporta möhür vurulur. Tam dəst üçün $360 verilir və sayğac sıfırlanır. Sürpriz kartı gəlir, cərimə, azadlıq kartı və ya başqa xanaya keçid verə bilər. Xəzinə $50, $100 və ya $150 verir. Gəlir vergisi nağd pulun 10%-i, lüks vergisi $75-dir. Tətil kassası aktiv olduqda yalnız xəzinə və sürpriz kartlarının pul mükafatları və ödənmiş kart cərimələri kassaya yığılır və tətilə düşən iştirakçıya verilir. Artan kirayə standart olaraq söndürülüb. Kirayə $2000 ilə məhdudlaşır. Artan kirayə aktivdirsə, 12-ci turdan sonrakı hər tur üçün əsas kirayə məbləğinin 18%-i əlavə olunur. Tur limiti yoxdur. Sonuncu iştirakçı qalib gəlir.

`ATLAS=1 npm run qa` beş ekran enini, səkkiz nəfərlik botlu masanı, özəl otağa linklə girişi, iki brauzerdə zərlərin uyğunluğunu və yenidən qoşulmanı yoxlayır. İlk zər alına bilən xanaya düşdükdə botla ticarət edib nəticəni jurnaldan açır. `regression/atlas.test.ts` qaydaları və botların oyunu başa vurmasını yoxlayır.

## Sınaqlar

`npm run build` və `npm test` əmrlərini layihənin kökündə işlət. 4292 portu boş olanda ayrıca terminalda `FAMILY_QA=1 OKEY_MOTION=1 node --import tsx server.ts` ilə sınaq serverini başlat.

- `node regression/playFeel.mjs` profil, düzgün və yanlış dəvət, 375 və 1400 piksel enlərində dörd oyun, kart seçimi, tərəfdaş kartları, sağa atma, geri çəkmə və hər iki mənbədən daş götürməni yoxlayır.
- `node regression/okeyMotion.mjs` yerli və uzaq animasiyaları, kozırın iki dəfə çevrilməsini, adi daşın dəyişməməsini, yeddi cüt və bitiş yoxlamalarını sınaqdan keçirir.

Atlasda açıq masalara və birbaşa dəvət alınan masalara səkkiz simvollu otaq kodu ilə qoşulmaq olar. Yalnız bağlantı ilə giriş seçildikdə ev sahibinin paylaşdığı tam dəvət bağlantısı lazımdır. İki masanın qısa kodu eyni olsa, oyun avtomatik seçim etmir.

Bayraqlar [FlagCDN](https://flagcdn.com/) mənbəyindən lokal saxlanır. Xüsusi xanalar və altı zər üzü [Lucide](https://lucide.dev/license) kitabxanasından gəlir. Pul hərəkətləri ayrı-ayrılıqda izlənir. İpotekalı mülkə görə kirayə tutulmur. Borca düşən oyunçunun kirayəsi borc bağlananda mülk sahibinə köçürülür. Müflisləşəndə yalnız ödənilə bilən hissə köçürülür.

Atlas zərləri [Smooth Pips](https://github.com/3d-dice/dice-themes/tree/main/themes/smooth-pip) modelinin hər nəticə üçün 25 kadrından ibarətdir. MIT lisenziyası `src/atlas/dice-LICENSE.txt` faylındadır. Server keçid nöqtələrini saxlayır. Brauzer əvvəl atışı və cəmi göstərir, sonra kənar xanalar boyunca hərəkət edir. Fişka adi atışda kənar boyunca fasiləsiz, əvvəlkindən 1,5 dəfə sürətli hərəkət edir. Hər keçidin son xanasında fişka yavaşıyır. Sürpriz yönləndirməsindən əvvəl 620 ms dayanır. Həbsə aparan keçidlər əvvəlkindən 3 dəfə sürətlidir. Həbs xanasından qonaq kimi keçəndə adi sürət saxlanılır. Zərlə birbaşa başlanğıca düşəndə $300, başlanğıcı keçəndə və ya kartla başlanğıca gələndə $200 verilir.

Tikintinin ilk dörd səviyyəsi ev, beşincisi oteldir. Mülk kartı və server eyni `rentTable` cədvəlindən istifadə edir. Şəhərdən asılı olaraq altı kirayə məbləği var. Hava limanlarında saydan asılı olaraq $25, $50, $100 və $200, şirkətlərdə zər cəminin 4 və ya 10 misli ödənilir. Artan kirayə və tam ölkə bonusları aktiv olanda kart hesablanmış məbləği göstərir.

Oyun sonu hesabatında tamamlanan növbələr, atışlar, qoşalar, qəbul edilmiş takaslar, mesajlar, mülk ziyarətləri və həbs sayları göstərilir. Sərvət qrafikində eyni atışdan sonrakı son balans saxlanılır. 512 nöqtədən artıq olduqda əvvəlki nöqtələr seyrəldilir.

Pul ödənişləri üçün brunoboselli-nin [Coins](https://freesound.org/people/brunoboselli/sounds/341513/) yazısından 0,73 saniyəlik CC0 fraqment istifadə edilir. Fayl açılmasa sintez edilmiş səs çalınır. Digər səslər Web Audio ilə lokal sintez olunur. ElevenLabs üçün hazırlıq skriptinin `node scripts/atlas-elevenlabs.mjs --dry-run` rejimi açar oxumur və sorğu göndərmir. [Sound Effects API](https://elevenlabs.io/docs/api-reference/text-to-sound-effects/convert) ilə ayrıca səs nümunəsi yaratmaq üçün yalnız server mühitində `ELEVENLABS_API_KEY` və ayrıca generasiya əmri lazımdır. Nümunələr `test-results/atlas-sfx` qovluğunda qalır, avtomatik yayımlanmır. [Pulsuz plana](https://elevenlabs.io/pricing) kommersiya lisenziyası daxil deyil.
