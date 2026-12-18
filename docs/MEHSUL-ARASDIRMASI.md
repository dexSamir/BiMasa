# BiMasa-da ikinci görüş üçün səbəb
17 dekabr 2026 · Məhsul araşdırması və qərar təklifi · İcra edilməyib

**Tövsiyəm qapalı dost masasında bir yarımçıq fikri birlikdə saxlamaq və növbəti görüşə ondan başlamaqdır.** İlk sınaq üçün ən yaxşı mövzu qrupun qurduğu kiçik hekayədir. Bir iştirakçı sözü dəyişə bilər, digəri sual verə bilər, üçüncüsü sadəcə oxuya bilər. Oyun seçimi və hər kəsin eyni anda onlayn olması tələb olunmur.

## 1. İndi nə çatmır?

3.0 masanı oyundan sonra saxladı. 3.1 boş söhbətin qarşısına sual və dost dəvəti çıxardı. Bu iki addım ilk görüşü izah edir. Növbəti həftə həmin insanlarla niyə məhz bu masaya dönməli olduğumuz hələ aydın deyil.

Bunu kodda dörd yerdə görmək olur.

- Ana səhifədə “Başka soru” və “Bu konuyla masa kur” var. Əvvəldən tanış olduğum qrup üçün yeni masa açmaq asanlaşır. Tanış qrupu eyni məsələnin ətrafına yenidən yığmaq isə əvvəlki konteksti xatırlamağı tələb edir.
- living.ts beş açılış mövzusu və bir tapmaca təklif edir. Workspace-də “Kaydet” seçimi mövzunun indeksini yadda saxlayır. İki qrup eyni sualı tam fərqli istiqamətdə müzakirə etsə də, yadda qalan başlıq eynidir.
- server.ts son beş fəaliyyətin nəticəsini saxlayır. Davam edən mövzu, səsvermə və sərbəst mesajlar diskdə qalmır. Məxfilik üçün bu sərhədi qorumaq dəyərlidir. İndiki sistemdə qalibin kimliyi qrupun yaratdığı fikirdən daha uzun yaşayır.
- Sosial masada oyun təklifi 90 saniyədə bitə bilir. Okey bitdikdə masa avtomatik söhbətə qayıdır. Gec gələn dost matçın nəticəsini görə bilər, amma söhbətə hansı cümlə ilə qoşulacağını bilməyə bilər.

Bunlar interfeys və kod müşahidələridir. İstifadəçi müsahibəsi və qayıdış statistikası olmadığı üçün aşağıdakı ehtiyacları yoxlanmalı fərziyyə sayıram. İnsan qrupun söhbətini bölmək istəmir. Bir neçə gündən sonra əvvəlki sözü xatırlamır. Bəzən vaxtı tam oyuna çatmır, amma qısa bir fikir əlavə edə bilər.

## 2. Referanslardan hansı dərsi götürmək olar?

[Two Strangers-in ictimai ana səhifəsi](https://twostrangers.social/) bir cümlə ilə gözlənilən qarşılıqlı əlaqəni bildirir, əsas düymədən əvvəl formatı qısa izah edir. İstifadəçi hansı əməli seçəcəyini dərhal anlayır. Family-də bunun qarşılığı tanış qrupun adı və konkret davam cümləsinin eyni yerdə görünməsidir. Məsələn, “Çərşənbə masası · Son bərə hara gedirdi?” və “Davam et”. Məzmun qapalı qrupdan kənara çıxmamalıdır.

Əvvəlki 3.1 hesabatındakı dəqiq mənbə [İlkoyun-un “Hakkımızda” təqdimatıdır](https://ilkoyun.app/hakkimizda/). Sayt [ilkoyun.app](https://ilkoyun.app/) domenindədir. Təqdimat ilk ortaq hadisədən suallara və ünsiyyətə keçidi izah edir. Əsas dərs odur ki, iştirakçılar ilk cümləni deyəndə artıq hər ikisinin bildiyi konkret hadisə var. Qalibə sual seçmək səlahiyyəti vermək və ya yazışmanı nəticədən asılı etmək Family-də səssiz iştirakçını daha passiv edə bilər. Burada söz haqqı hamıda qalmalıdır.

Hər iki məhsulun ictimai təsviri 18+ auditoriyaya aiddir. Araşdırma açıq təqdimatlarla məhdudlaşdı. Hesab, uyğunlaşma, söhbət və daxili ekranlar sınanmadı. İlkoyun-un ana səhifəsindən oxunaqlı mətn alınmadığına görə onun canlı vizual düzülüşü barədə nəticə çıxarmıram. Family üçün sərhəd dəvətlə gələn tanış qrup, qarşılıqlı razılıq və moderasiyadır.

## 3. Üç mümkün istiqamət

| Konsept | Qrupu geri gətirən səbəb | Oyun seçmədən dəyər | Əsas çatışmazlıq | Mürəkkəblik |
| --- | --- | --- | --- | --- |
| Görüş saatı | Dostların eyni vaxtda boş olması | Vaxtı razılaşdırmaq, qısa söhbət | Hamının eyni anda gəlməsi çətindir. Bildiriş yorğunluğu yarana bilər. | Orta |
| Ortaq albom | Hər görüşdən bir xatirə | Birgə seçilmiş nəticələr və tarixçə | Arxiv böyüyür, razılıq və silinmə idarəsi çətinləşir. | Yüksək |
| Qaldığımız yer | Birlikdə veriləcək növbəti qərar | Oxumaq, bir dəyişiklik seçmək, səbəbini danışmaq | Ssenari tez təkrarlana və məcburi tapşırıq təsiri verə bilər. | İlk sınaq aşağı, davamlı xidmət orta |

Görüş saatı hazırda bir-birini axtaran qruplara faydalıdır. Qrupun danışmağa mövzusu yoxdursa, təqvim bunu həll etmir. Albom yaxın dostların uzunmüddətli istifadəsində faydalı ola bilər, amma ilk iki görüşdə hələ material azdır. Üçüncü variantı bir kart, iki seçim və sərbəst söhbətlə yoxlamaq mümkündür. Qrup onun saxlanmasını istəməsə, bütün təcrübə həmin görüşlə bitir.

## 4. “Qaldığımız yer” necə işləyər?

Bir masada eyni anda ən çox bir davam kartı olar. Kartın mətni əvvəlcədən redaktə edilmiş hissələrdən yığılır. Heç bir mesaj avtomatik xülasə edilmir. Sistem kimin nə dediyini, hansı seçimi müdafiə etdiyini və kimin cavab vermədiyini göstərmir.

**Birinci görüş.** Aysu dostları ilə “Son bərə” mövzusunu açır. Masa “Bərədə unudulmuş bir əşya var” deyir. Dostlar “açar” və “xəritə” arasında seçim edə və fikirlərini yaza bilirlər. Biri xəritənin üzərində şəhərin gələcək halının çəkildiyini düşünür. Qrup sərbəst yazını saxlamaq əvəzinə hazır seçimlərdən “xəritə” və “sabah” sözlərini birləşdirir. Yekun kart hamıya əvvəlcədən göstərilir.

> Son bərədə sabahın xəritəsini tapdıq. Xəritədə hansı yer yox idi?

İki fərqli üzv kartı saxlamanı təsdiqləsə, o, masada qalır. Heç kim təsdiqləməsə söhbət davam edir. Tək istifadəçi üçün təsdiq gözləyən boş masa yaratmağa ehtiyac yoxdur. O, mövzuya öz cihazında baxa bilər.

**İkinci görüş.** Murad ertəsi gün masanı açır. “Xəritədə məktəb yox idi” və “Dəniz yox idi” variantlarını görür. Öz cavabını da söhbətdə yaza bilər. Kartın üzərində “Keç” var. Kartı keçmək digər iştirakçılara bildirilmir. Heç kimdən ardıcıl günlərdə iştirak gözlənilmir.

**Oyun araya girəndə.** İki nəfər kart oyunu oynayır. Digər üzvlər davam kartını görməyə və söhbətə qoşulmağa davam edir. Maçdan sonra eyni kart eyni yerdə qalır. Okey qalibinin göstəricisi hesab detalında qalır. Goygoy-da ortaq zarafatı, Çizgi Zinciri-də rəsmi daimi yaddaşa çıxarmaq ayrıca razılıq tələb edər. İlk sınaqda bunları saxlamamaq daha sadədir.

**Bağlanış.** İstənilən üzv kartı gizlədə və ya silinməsini istəyə bilər. Təhlükəsizlik şikayəti kartı dərhal görünməz edir. Növbəti kart əvvəlkini əvəzləyir. İlk pilotda yeddi gün sonra avtomatik silinmə təklif edirəm. Bu müddət qrupun görüş tezliyi ilə sınaqdan keçirilməlidir.

## 5. Ekran və əməliyyat qərarları

| Vəziyyət | Birinci görünən əməl | Arxa planda qalan seçim |
| --- | --- | --- |
| İlk giriş, dəvət yoxdur | “Bir dostunla başla” və kimlərin görə biləcəyi barədə bir cümlə | Fəaliyyət kataloqu və tək məşq |
| Dəvət var | Qrup adı, dəvət edən şəxs, qoşul və imtina et | Digər masalar. Üzvlükdən əvvəl kartın özəl məzmunu gizlidir. |
| Mövcud masa var | Son ortaq sual və “Davam et” | Yeni masa yaratmaq və mövzunu dəyişmək |
| Hamı susur | Mövcud kartın yanında bir seçim və “Keç” | Vaxtölçən, iştirak sayı və cavab təzyiqi yoxdur. |
| Oyun bitdi | Nəticə və eyni masada söhbəti davam etdirmək | Yenidən oynamaq, hesabın təfərrüatı |

Türkcə interfeysdə bir nümunə “Dün haritayı bulduk. Bugün nereye gidiyoruz?” ola bilər. “Devam et” kartı birbaşa həmin masanın yazı sahəsi ilə açır. Əgər masa həmin anda canlıdırsa, cari söhbət birinci görünür. Kart yuxarıda yığcam saxlanılır. Bunun üçün yeni lent, izləyici sayı, gündəlik xal və ayrıca xatirələr menyusu əlavə etməzdim.

Sadələşdirmə üçün ilk namizədlər ana səhifədə sualı dəyişmək və eyni qrupla təkrar masa yaratmaq addımlarıdır. İki nəfərlik və qrup masası arasında seçim dəvət olunanların sayından çıxarıla bilər. Fərqli məxfilik qaydası yarananda istifadəçiyə əvvəlcədən bildirilməlidir. Şikayət, bloklama, səssiz rejim və masadan çıxış birbaşa əlçatan qalmalıdır.

## 6. Texniki dəyər və təhlükəsizlik

| İş | Dəyər | Çətinlik və səbəb |
| --- | --- | --- |
| Mövcud masa kartında davam cümləsi | Yüksək | Aşağı. Summary daxilində yalnız səlahiyyətli üzvə proyeksiya tələb edir. |
| Birgə təsdiqlənən bir kart | Yüksək | Orta. İki ayrı üzv, dəyişməz seçim identifikatorları və reviziya ilə eyni anda verilən qərarlar idarə edilməlidir. |
| Oyun zamanı paralel söhbət | Yüksək | Orta. Otaq və sosial masa auditoriyaları fərqlidir. Gizli əl və oyun mesajları ötürülməməlidir. |
| Sərbəst yazı, rəsm və səs arxivi | Hazırda qeyri-müəyyən | Yüksək. Razılıq, moderasiya, saxlanma və silinmə yükü böyükdür. Təxirə salardım. |
| Nəzarətli pilot və şikayətlərin baxışı | Vacib | Yüksək. Lokal bloklamanın üstündə məsul moderator, cavab prosesi və yoxlanmış silinmə lazımdır. |

İlk sınaqda yalnız əvvəlcədən yoxlanmış söz identifikatorları, kart reviziyası və bitmə vaxtı saxlanmalıdır. Eyni şəxsin təkrar sorğusu ikinci təsdiq yaratmamalıdır. Üzvlük dəyişəndə köhnə kart yeni iştirakçıya avtomatik açılmamalıdır. Bloklama qüvvəyə minəndə ortaq kartın görünməsi dərhal dayandırılmalıdır. Səssiz rejim kart bildirişlərini də əhatə etməlidir. Şəxsi məlumat istəməyə yönələn suallar, yadların axtarışı, ictimai profil və açıq dəvət keçidləri pilotun xaricində qalır.

Hazırkı lokal şikayət və bloklama mexanizmi geniş ictimai buraxılış üçün kifayət etmir. Nəzarətli pilotdan əvvəl insana çatan şikayət kanalı, uyğun yaş qrupu, məsul moderator, məhdud saxlanma və silinmə yoxlaması müəyyən edilməlidir. Mesaj mətnlərini analitikaya toplamaq lazım deyil.

## 7. Qərarı necə yoxlayardım?

Əvvəl kağız və ya kliklənən maketlə iki görüş sınağı keçirərdim. Təklif edilən başlanğıc ölçü bir-birini tanıyan 6–8 kiçik qrupdur. Bu say statistik sübut üçün kifayət etmir. Məqsəd ilk qarışıqlığı və məxfilik səhvlərini tutmaqdır. Qrupların yarısı mövcud 3.1 sualını, yarısı davam kartını görür. Növbəti görüşdə fərqli mövzu ilə sıralama dəyişir. Hər iki halda oyunlar könüllüdür.

Əsas göstərici ilk görüşdə ən azı iki insanın iştirak etdiyi masalar arasında yeddi gün ərzində yenidən ən azı iki fərqli insanın qarşılıqlı yazışdığı masaların payıdır. Botlar, sistem mesajları və tək düymə səsləri sayılmır. Oyunsuz görüşlərin eyni göstəricisi ayrıca hesablanır.

Əlavə suallar aşağıdakılardır.

- İştirakçı növbəti dəfə masanı açanda mövzunu köməksiz başa düşürmü?
- İki tərəfli ilk yazışmaya qədər nə qədər vaxt keçir? İkinci insanın öz cümləsi yaranırmı?
- Kartı keçən üzv özünü kənarda hiss edirmi? İstifadəçi tam olaraq nəyin saxlandığını izah edə bilirmi?
- Söhbətə qayıdanlar matçı təkrar oynamaq istədikdə düyməni tapa bilirlərmi?

Əgər kart yalnız klikləri artırırsa, sərbəst yazışma artmırsa və ya qrup onu ev tapşırığı sayırsa, kartı əsas girişdən çıxarardım. İnsanlar eyni vaxtda görüşə bilmədiklərini əsas maneə adlandırsa, görüş saatını sınağa keçirərdim. İcazəsiz məzmun görünməsi pilotu dərhal dayandırmaq üçün səbəbdir.

**İlk qərar** bir masada bir davam kartının iki görüşlük prototipini sınamaqdır. Bu, “Oyun biter, masa kalır” fikrini ertəsi gün istifadəçinin görə biləcəyi konkret suala çevirir. Yeni məhsul davranışı koda əlavə edilməyib.
