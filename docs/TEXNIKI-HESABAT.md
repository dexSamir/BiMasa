# BiMasa Family 3.1 — texniki hesabat
17 dekabr 2026 · lokal, qapalı sınaq

## Təhvil və sərhəd

İşlək kök /Users/samirhebibov/Documents/Family/BiMasa-dır. Mövcud /Users/samirhebibov/Documents/BiMasa production reposunun ünvanı və 454615891728b94bba5335f84d4b0b2d42ecc76b commit-i qorundu. Orada git status təmizdir. Deployment və giriş qaydalarına müdaxilə edilmədi. Family əvvəldən izlənməyən qovluq idi. Öz Git tarixçəsi codex/family branch-ində 9fe956b90de7361095e3d1fd1981e5d27dd89dad ilə başlayır. Müstəqil build və test commit-i 5f541df8a32ea854777f9efb40dab554f426a695-dir. Remote təyin edilməyib, istifadəçinin son göstərişinə əsasən push edilməyib.

Node 22.14 ilə yeni kökdə npm ci, sonra npm run dev. Ünvan [127.0.0.1:4292](http://127.0.0.1:4292/). Server işə salınıb. Komanda TypeScript yoxlaması və Vite yığımı edir, sonra loopback serveri başlayır. Mənbə dəyişdikdə yenidən başladılmalıdır. Yeganə build qovluğu dist-dir. 4287 və 4291 yalnız ayrıca işə salınan əvvəlki QA skriptlərində istifadə edilir. Hazırda həmin test serverləri bağlıdır.

## Səbəblər və dəyişikliklər

1. **Daşlar.** Server kənardakı açıq daşların fiziki ID-lərini tops ilə verirdi. TileFace rəqəmi b elementində göstərirdi. .game.g1 .drops b selektoru bütün rəqəmləri ağ və 12px edirdi. Qayda birbaşa sahə etiketləri ilə məhdudlaşdırıldı. Tile.tsx istaka, tarixçə, uçuş, göstərici və nəticə üçün vahid üz verir. Saxta Okey ulduzla qalır. Həqiqi jokerin əvəz etdiyi rəqəm nəticədə serverin as məlumatından çıxır.
2. **Jestlər.** Kiçik hərəkət 5px həddini keçməyəndə düymənin click hadisəsi birbaşa receive çağırırdı. Bundan başqa önizləmənin sərhəd tolerantlığı son yuvanı etibarlı saxlaya bilirdi. Pointer up zamanı faktiki sahə yoxlanır. Mənbəyə klik oyunu dəyişmir. Klaviaturada Enter və Space işləyir. Sağ sahəyə sürükləmək və ya seçilmiş daşı sağ düymə ilə təsdiqləmək mümkündür. İki toxunuşla avtomatik atma çıxarıldı. Escape, fokus itkisi, pointer cancel, capture itkisi və server reviziyası müvəqqəti vəziyyəti təmizləyir. Server otaq, oyun nömrəsi, reviziya, növbə və daş sahibliyini yoxlayır.
3. **İstaka.** updateRack əvvəlki DOM koordinatını saxlayıb 150 ms FLIP tətbiq edirdi. Jestlə yerləşdirmə bu mərhələni buraxır. Sıralama və klaviatura hərəkətində mövcud keçid qalır. React açarı fiziki ID-dir.
4. **Masa.** Match.act yalnız uğurlu qayda tətbiqindən sonra son səkkiz açıq hərəkəti saxlayır. Çəkmə hadisəsində daş ID-si yoxdur. TileMotion baxan oyunçunun mövqeyinə görə mənbə və hədəfin DOM mərkəzlərini hesablayır, Framer Motion ilə təxminən 210 ms hərəkət edir. Səs hərəkətin başlanğıcında səslənir. Yeni əlaqə cari reviziyadan başlayır. Növbə cari oturacağın işığı və başlıqla göstərilir. Reduced motion rejimində yalnız hədəfdə qısa görünmə qalır. Səkkizdən çox hadisə bir yeniləmədə itərsə yalnız son səkkizi görünə bilər. Uzun fasilədən sonra server vəziyyəti əsasdır.
5. **Nəticə.** Əvvəl ümumi kart cari şəxsin history[0].score sahəsini qalibin adı altında yazırdı. Ümumi flex qaydası da daşları bütün sətrə yayırdı. İndi yekun qalib, əli bitirən, winningHand.groups, cərimə və hər oturacağın balı ayrıca göstərilir. Bitiş öncəsi sütunu göstərici elanından sonra qüvvədə olan xaldır. Fərq yalnız bitişin təsiridir. Yekun rəqəm board.scores-dan gəlir. Əl və matç qalibi fərqlənəndə hər ikisi görünür. Qaydalar dəyişməyib. 375px-də son balı örtən söhbət düyməsi aşağı keçirildi. Adi otaqda oyunsonrası söhbət qalır. Sosial masada mövcud avtomatik söhbətə dönüş saxlanıldı.
6. **Şrift.** İnteraktiv yoxlamada data URL kimi yığılan WOFF2 şrifti CSP tərəfindən bloklandı. Vite indi şrifti ayrıca lokal fayl kimi verir. CSP dəyişmədi. Təkrar açılışda konsol təmiz idi.

## Audit və təmizləmə

Graphify AST 60 kod faylında 671 düyün və 1813 əlaqə çıxardı. İlk paralel cəhdin ardınca ardıcıl analiz tamamlandı. Tile → physical, indicator, publicTile və Match → syncTiles, view əlaqələri kod səviyyəsində izlənildi. İç-içə jest funksiyaları, lazy importlar, CSS və statik assetlər ayrıca yoxlandı. esbuild-in server.ts və src/main.tsx girişlərindən qurduğu qraf təmizləmədən sonra bütün src fayllarına çatdı. index.html public/theme.js-i yükləyir. UNO üçün DnD Kit, rəsm üçün Zod, öz səsləri və mühərriklər saxlanıldı. okey.ts test köməkçisidir. İstifadəsiz runtime paketi təsdiqlənmədi.

- Çıxarılan köhnə build-lər dist, dist21, dist24, dist25, dist30 idi. Əvvəlki dist31 standart dist ilə əvəzləndi. Köhnə 4290 serveri dayandırıldı.
- İmportsuz src/original/chain.ts təkrar ixracı, BIMASA_3_0_PROGRESS.md və regression/gallery.mjs, gallery30.mjs, gallery31.mjs aktiv layihədən çıxarıldı. Aktiv sınaq skriptləri və uno25.css istifadə edildiyi üçün saxlanıldı.
- Əvvəlki docs/family, docs/bimasa-2.1–2.5, docs/bimasa-3.0, docs/bimasa-3.1, BIMASA_2_* və BIMASA_3_* hesabatları Family-history.tar.gz arxivinə keçirildi. Hər fayl arxivdən oxunaraq ilkin baytları ilə yoxlandı. Arxiv və ekran sübutları Git xaricindədir. İlkin kod checkpoint-i /private/tmp/family-checkpoint-901db389.tgz müvəqqətidir və şəxsi snapshot-ları ehtiva etmir.
- Köhnə family/ yalnız Git, build, məlumat faylları və HTTP yoxlaması keçdikdən sonra silindi. .family30.json və .family31.json eyni baytlarla və 0600 icazəsi ilə qorundu. Şəxsi mesajlar, sessiya faylları, node_modules, nəticələr və build commit-ə daxil deyil.

## Sınaq sübutları

| Sınaq | Nəticə |
| --- | --- |
| Yeni kökdə npm ci, npm run build, npm test | 83 paket quraşdırıldı, TypeScript və Vite keçdi, Node 39/39, Vitest 46/46 |
| Müqayisə | Köçürmədən əvvəl dörd mühərrik birbaşa müqayisədən keçdi. Yeni kökdə həmin sabit gedişlərin SHA-256 izləri saxlanılır. |
| npm run qa | Dörd ayrı Chromium konteksti, mesaj və otaq izolyasiyası, istaka, klaviatura, touch, 360–1920px, mövzular, UNO, Goygoy və Çizgi Zinciri keçdi. |
| node social.qa.mjs | Beş sessiya, dörd sinxron Okey növbəsi, soldan və mərkəzdən götürmə, yanlış sahə, yerində buraxma, touchCancel, sağa atma, geri dönüş, bloklama, təkrar sorğu, müddət və bərpa keçdi. |
| EXTRA31=1 npm run qa | UNO drag, geniş masalar, komanda istakası, rəsm və səs yoxlamaları keçdi. |
| OKEY_MOTION=1 npm run qa | Dörd mövqedə 15 hadisə, qapalı daş, botun 4 qrupu, yenidən giriş, mobil mesaj, təkrar oyun, insanın 7 cütü və 20/16/16/16 xalları təsdiqləndi. Ayrıca təsadüfi oyunda 135 hərəkət və heç-heçə müşahidə edildi. |
| İnteraktiv Playwright MCP | Daşı seçib sağa atdım. Botlardan sonra soldakı mənbəyə tək klikdə istaka 14 qaldı. |

Brauzer sınaqları köçürmədən əvvəl işlədildi. Yeni kökdə build faylları həmin sınaqlardan keçən son yığımla bayt-bayt eyni idi. 4292 HTTP cavabı yeni dist/index.html ilə tutuşduruldu. Fiziki telefon, Safari, Firefox, ekran oxuyucusu və real şəbəkə kəsilməsinin hər zamanlaması sınaqdan keçirilməyib. Touch Chromium emulyasiyasıdır. Joker, saxta Okey və döngüsel qaydalar mühərrikdə yoxlanıb, hər biri üçün ayrıca ekran çəkilməyib.

## Alətlər

Serena başlanğıc təlimatı və layihə vəziyyəti, Graphify AST, esbuild, karpathy-guidelines, typescript-patterns, react-patterns, apple-design, ui-ux-pro-max axtarışı və ui-check vizual yoxlama yanaşması istifadə edildi. UI Check-in ayrıca formal audit paketi hazırlanmadı. Framer Motion, Playwright MCP və Chromium, axe, Vitest, Node, TypeScript, Vite, Git işlədildi. Əvvəlki sənədlərdə ayrıca üç Karpathy paketi təsdiqlənmir. Astryx, Hallmark, Hairline, Unslop, 21st Dev və çağırıla bilən Figma MCP tapılmadı. Vizual qərarlar Family elementləri, təqdim olunan iki şəkil və yerli Chromium nəticələri əsasında verildi.
