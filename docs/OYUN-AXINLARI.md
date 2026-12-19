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

`AtlasTable` gedişi otaq, oyun, addım və reviziya ilə göndərir. `Atlas.act` yalnız hazırda qərar verməli olan iştirakçının gedişini qəbul edir. Hərrac və ticarət zamanı həmin iştirakçı ilə növbə sahibi fərqli ola bilər. `Atlas.view` aktiv təklifin şərtlərini yalnız tərəflərə göstərir. Razılaşma təsdiqlənəndə `Journal` iştirakçıları, məbləği və mülkləri masadakı hər kəsə göstərir. Mərkəzdə son beş hadisə, jurnalda son 160 hadisə saxlanır.

`Match.syncAtlas` sərvəti, növbəni və qərar müddətini yeniləyir. `rollId` zər animasiyasını yeni atışla bağlayır. Hər iki xəritədə 4, 12, 20 və 28-ci xanalarda hava limanları var. Tətil kassası aktiv olduqda bankın aldığı ödənişlər kassaya yığılır və tətilə düşən iştirakçıya verilir. Artan kirayə aktivdirsə, 12-ci turdan sonrakı hər tur üçün əsas kirayə məbləğinin 18%-i əlavə olunur. Tur limiti yoxdur. Sonuncu iştirakçı qalib gəlir.

`ATLAS=1 npm run qa` beş ekran enini, səkkiz nəfərlik botlu masanı, özəl otağa linklə girişi, iki brauzerdə zərlərin uyğunluğunu və yenidən qoşulmanı yoxlayır. İlk zər alına bilən xanaya düşdükdə botla ticarət edib nəticəni jurnaldan açır. `regression/atlas.test.ts` qaydaları və botların oyunu başa vurmasını yoxlayır.

## Sınaqlar

`npm run build` və `npm test` əmrlərini layihənin kökündə işlət. 4292 portu boş olanda ayrıca terminalda `FAMILY_QA=1 OKEY_MOTION=1 node --import tsx server.ts` ilə sınaq serverini başlat.

- `node regression/playFeel.mjs` profil, düzgün və yanlış dəvət, 375 və 1400 piksel enlərində dörd oyun, kart seçimi, tərəfdaş kartları, sağa atma, geri çəkmə və hər iki mənbədən daş götürməni yoxlayır.
- `node regression/okeyMotion.mjs` yerli və uzaq animasiyaları, kozırın iki dəfə çevrilməsini, adi daşın dəyişməməsini, yeddi cüt və bitiş yoxlamalarını sınaqdan keçirir.
