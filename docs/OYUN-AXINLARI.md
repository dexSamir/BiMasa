# BiMasa oyun axınları

Graphify ilə `src/`, `server.ts`, `engine.ts` və `okey.ts` üzrə qurulan qrafda 655 düyün və 1679 əlaqə var. Qraf funksiya və komponent asılılıqlarını göstərir. CSS mövqelərini, Socket.IO hadisələrini və dinamik oyun seçimini ayrıca mənbə kodunda yoxladım.

| Sahə | Axın və nəticə |
| --- | --- |
| Okey | `Tiles.preview` hədəfi müəyyən edir. `release` son görünən hədəfi istifadə edir. `receive` üçün `openRackSlot` yeni daşa yer ayırır. Serverdə `Match.act` → `okey.apply` → `discard` → `groupOkeyHand` bitişi yoxlayır. Bayraq sahəsinin genişlənməsi qələbə şərtlərini dəyişmir. |
| Çat | `Arena` → `Chat`. Mesaj menyusu balonun və siyahının sərhədləri ilə `visualViewport` ölçülərinə əsaslanır. Yeni vaxt göstəricisi oyun sütunundadır. Mobil söhbət ayrıca açılır. |
| Animasiya | `Cards` → `useCardMotion` → `fly` serverin təsdiqlədiyi kart hadisəsini göstərir. `TileMotion` yerli sürükləmə ilə eyni reviziyalı hərəkəti təkrarlamır. Uzaq oyunçuların hərəkətləri və klaviatura ilə daş çəkmə animasiyası qalır. |
| Onlayn iştirak | Server eyni qonağın bağlantılarını `links` daxilində saxlayır. Son bağlantı bağlananda onlayn status dəyişir. `sync` görünən oyunçuları və botları ayrıca seçir. |
| Çizim | `studioMove` → `syncDrawing` → `project`. Zəncirdə mətn və rəsm mərhələləri növbələşir. Xallı rejimdə seçim, rəsm, təxmin və nəticə mərhələləri var. `done` hər oyunçunun edə biləcəyi əməliyyatlardan hesablanır. |
| Sinxronlaşma | `scheduleTick` → `tick` → `Match.auto` və ya `Match.advance` → `update`. Botların düşünmə müddəti UNO-da 2 saniyə, digər botlu oyunlarda 1 saniyədir. İnsan gedişindən sonra botun vaxtı yeni gedişin başlanğıcından hesablanır. |
| Server və brauzer | `action` → `Match.act` → `update` → `local` → `sync` → `Match.view` → `view`. UNO-da `renk.project` yalnız 2×2 rejimində qarşıdakı tərəfdaşın əlini də göndərir. Dəvət açarını yalnız boş yeri olan açıq və ya özəl masanın sahibi alır. |
| Komponentlər | `App` profil üçün `ProfileEditor`, dəvət üçün `JoinInvite`, oyun üçün `Arena` göstərir. `Arena` daxilində `ShareInvite`, `TurnClock`, `PlayerFace`, `Chat` və uyğun oyun komponenti işləyir. |

## Qaydalar və paylaşma

[Mattel UNO qaydalarında](https://service.mattel.com/instruction_sheets/W2085-UNO.pdf) oyunçu UNO deməyi unudub növbəti oyunçu gedişə başlamadan yaxalananda iki kart çəkir. BiMasa-da rəqib bunu özü edə bilər. Heç kim tutmasa, server növbəti gedişdə cəzanı avtomatik tətbiq edir. Oyunçu həmin vaxtadək UNO deyə bilər. +4 etirazında yalnız kart oynanarkən əldə qalan kartlar göstərilir.

Masa sahibi **Paylaş** menyusundan linki kopyalaya və ya WhatsApp seçə bilər. Cihazın paylaşma menyusu Instagram təklif edirsə, oradan da paylaşmaq mümkündür. Linki açan şəxs **Davete katıl** düyməsini seçir. Yerli 127.0.0.1 ünvanı eyni cihazda işləyir. Başqa cihazlar üçün hər iki oyunçu eyni yayımlanmış serverə daxil olmalıdır.

## Sınaqlar

`npm run build` və `npm test` əmrlərini layihənin kökündə işlət. 4292 portu boş olanda ayrıca terminalda `FAMILY_QA=1 OKEY_MOTION=1 node --import tsx server.ts` ilə sınaq serverini başlat.

- `node regression/playFeel.mjs` profil, düzgün və yanlış dəvət, 375 və 1400 piksel enlərində dörd oyun, kart seçimi, tərəfdaş kartları, sağa atma, geri çəkmə və hər iki mənbədən daş götürməni yoxlayır.
- `node regression/okeyMotion.mjs` yerli və uzaq animasiyaları, kozırın iki dəfə çevrilməsini, adi daşın dəyişməməsini, yeddi cüt və bitiş yoxlamalarını sınaqdan keçirir.
