// A revised prompt takes a new ID. Existing room snapshots still resolve the original wording.
export const situationRevisions: Record<string, readonly [tr: string, en: string, az: string]> = {
  'spare-button': [
    'Evden tam çıkacakken kapıda kimin ayakkabısı kimin belli olmadığında…',
    'When you’re finally leaving and nobody knows whose shoes are whose…',
    'Evden çıxmağa hazırlaşanda qapıda ayaqqabıların kimə aid olduğu bilinməyəndə…',
  ],
  'delivery-bell': [
    'Kargocu “Evde yoktunuz” dediğinde bütün gün evde olduğunu hatırlamak.',
    'When the courier says nobody was home and you’ve been there all day.',
    'Kuryer “Evdə yox idiniz” deyəndə bütün günü evdə olduğunu xatırlayırsan.',
  ],
  'stairs-laundry': [
    'Bütün çamaşırı tek seferde taşırken yere düşen o tek çorap.',
    'That one sock you drop while trying to carry all the laundry in one trip.',
    'Bütün paltarları bir dəfəyə aparanda yerə düşən o bir corab.',
  ],
  'soap-pump': [
    'Beyaz tişörtü giyeli beş dakika olmuşken kahvenin ilk yudumu.',
    'The first sip of coffee, five minutes after putting on a white T-shirt.',
    'Ağ köynəyi geyinəndən beş dəqiqə sonra qəhvənin ilk qurtumu.',
  ],
  'projector-font': [
    'Sınavda herkes ikinci sayfaya geçmişken sen hâlâ ilk sorudasın.',
    'Everyone’s on the second page of the exam. You’re still on question one.',
    'İmtahanda hamı ikinci səhifədədir, sən isə hələ ilk sualdasan.',
  ],
  'assignment-diagram': [
    'Hoca “İstediğiniz kişiyle grup olun” der de sınıftaki tek arkadaşın gelmemiştir.',
    'The teacher says to pick a partner and your one friend is absent.',
    'Müəllim “Özünüzə tərəfdaş seçin” deyir, sinifdəki yeganə dostun isə gəlməyib.',
  ],
  'calendar-color': [
    'Toplantı bitti sanıp kamerayı kapatmışsındır. Tam o anda adın geçer.',
    'You turn off your camera because the meeting seems over. That’s when they say your name.',
    'İclas bitdi sanıb kameranı söndürürsən. Elə o anda adını çəkirlər.',
  ],
  'spreadsheet-cell': [
    '“Bir küçük değişiklik kaldı” diyen müşterinin üç sayfalık mesajı.',
    'The three-page message from the client who had one tiny change.',
    '“Bir xırda dəyişiklik qalıb” deyən müştərinin üç səhifəlik mesajı.',
  ],
  'quiet-desk': [
    'Ofiste sana “Burada herkes kendi işine bakar” dedikleri gün.',
    'Your first day at the office, when they tell you everyone minds their own business.',
    'Ofisdə ilk gün “Burada hər kəs öz işi ilə məşğuldur” deyəndə…',
  ],
  'storm-small-talk': [
    'Sadece sana şikâyet ettiğin iş arkadaşın tam arkanda duruyordur.',
    'The coworker you’re complaining about is standing right behind you.',
    'Haqqında gileyləndiyin iş yoldaşın düz arxanda dayanıb.',
  ],
  'five-minute-friend': [
    'Arkadaşın “Beş dakikaya oradayım” demiştir. Bir saat sonra hâlâ “yoldadır”.',
    'Your friend said five minutes. An hour later they’re still “on the way.”',
    'Dostun “Beş dəqiqəyə oradayam” deyib. Bir saat sonra hələ də “yoldadır”.',
  ],
  'calendar-doodle': [
    'Hesabı isteyince arkadaşın bir anda telefonda çok önemli bir görüşmeye başlar.',
    'The check arrives and your friend suddenly takes a very important call.',
    'Hesab gələn kimi dostun qəfildən çox vacib bir telefon danışığına başlayır.',
  ],
  'slow-walk': [
    'Buluşma bitince vedalaştığın herkesle aynı dolmuşa bindiğinde…',
    'When you say goodbye and end up taking the same minibus as everyone.',
    'Hamı ilə sağollaşıb sonra eyni marşruta minəndə…',
  ],
  'pick-one-photo': [
    '“Fotoğrafı atma” dediğin arkadaşın seni bir de fotoğrafa etiketler.',
    'You ask your friend not to post the photo. They post it and tag you.',
    'Dostuna “Şəkli paylaşma” deyirsən. O da paylaşıb səni işarələyir.',
  ],
  'photo-album': [
    'Annen misafirlerin yanında en sevmediğin çocukluk fotoğrafını çıkarır.',
    'Your mom shows guests the one childhood photo you wish she’d forget.',
    'Anan qonaqlara uşaqlıqdan ən sevmədiyin şəklini göstərir.',
  ],
  'visitors-ready': [
    'Kapı çalar. Annen uzaktan “Evin hâlini görmesinler!” diye fısıldar.',
    'The doorbell rings. From across the room your mom whispers, “Don’t let them see the mess!”',
    'Qapı döyülür. Anan uzaqdan “Evin bu halını görməsinlər!” deyə pıçıldayır.',
  ],
  'favorite-plate': [
    '“Aç değilim” demene rağmen tabağına üçüncü kez yemek konduğunda…',
    'When you said you weren’t hungry and someone fills your plate a third time.',
    '“Ac deyiləm” deməyinə baxmayaraq boşqabına üçüncü dəfə yemək çəkəndə…',
  ],
  'morning-pan': [
    'Bayramda daha kapıdan girerken “Okul ne zaman bitiyor?” sorusu.',
    'The “When are you graduating?” question before you’re even through the door at the holiday gathering.',
    'Bayramda qapıdan girən kimi “Təhsilin nə vaxt bitir?” sualı.',
  ],
  'team-flag': [
    'Takım arkadaşın “Bana güven” der ve haritada tek başına kaybolur.',
    'Your teammate says “Trust me” and immediately disappears off on their own.',
    'Komanda yoldaşın “Mənə güvən” deyir və xəritədə təkbaşına yoxa çıxır.',
  ],
  'voice-strategy': [
    'Dakikalardır taktik anlatıyorsundur. Takım arkadaşın “Ben az önce geldim” der.',
    'You’ve spent minutes explaining the plan. Your teammate says, “I just got here.”',
    'Bir neçə dəqiqə taktika izah edirsən. Komanda yoldaşın “Mən indicə gəldim” deyir.',
  ],
  'practice-corner': [
    'İlk maçına gelen arkadaşın, üç haftadır geçemediğin bölümü tek seferde geçer.',
    'Your brand-new teammate beats the level you’ve been stuck on for three weeks.',
    'Oyuna təzə başlayan dostun üç həftədir keçə bilmədiyin mərhələni bir dəfəyə keçir.',
  ],
  'page-two': [
    'Bir şey aramak için telefonu açar, yirmi dakika sonra niye açtığını unutursun.',
    'You open your phone to look something up. Twenty minutes later you can’t remember what.',
    'Nəsə axtarmaq üçün telefonu açırsan. İyirmi dəqiqə sonra nə axtardığını unudursan.',
  ],
  'tagged-first': [
    'Üç saat fotoğraf seçersin, arkadaşın gözü en kapalı olanı paylaşır.',
    'You spend three hours picking a photo. Your friend posts the one with your eyes shut.',
    'Üç saat şəkil seçirsən, dostun da gözlərinin yumulu olduğu şəkli paylaşır.',
  ],
  'printer-queue-home': [
    'Telefon yüzde birdeyken teslimat kodunu aklında tutmaya çalışırsın.',
    'Your phone’s at one percent and you’re trying to memorize the delivery code.',
    'Telefonun bir faizdədir, sən də çatdırılma kodunu əzbərləməyə çalışırsan.',
  ],
  'wrong-season': [
    'Daha dizinin ilk bölümündesin. Arkadaşın “O karakter ölmüyor muydu?” diye sorar.',
    'You’re on episode one. Your friend asks, “Wait, didn’t that character die?”',
    'Hələ ilk bölümdəsən. Dostun “O obraz ölmürdü?” deyə soruşur.',
  ],
  'domestic-twist': [
    'Mısır bitmiştir. Sinemada hâlâ reklamlar dönüyor.',
    'The popcorn is gone and the cinema is still showing ads.',
    'Popkorn qurtarıb, kinoteatrda isə hələ reklamlar gedir.',
  ],
  'separate-logistics': [
    'İki kişiye aynı anda “Bunu sadece sana anlatıyorum” yazdığında…',
    'When you text two people “I’m only telling you this” at the same time…',
    'İki nəfərə eyni anda “Bunu təkcə sənə deyirəm” yazanda…',
  ],
  'nickname-poll': [
    'Ekran görüntüsünü, ekran görüntüsünü aldığın kişiye gönderdiğini fark ettiğinde…',
    'When you realize you sent the screenshot to the person you screenshotted…',
    'Söhbətin ekran şəklini elə söhbət etdiyin adama göndərdiyini anlayanda…',
  ],
  'multiday-birthday': [
    'Grupta herkes buluşma yerinde “Ben geldim” yazar. Kimse birbirini göremez.',
    'Everyone in the chat says “I’m here.” Nobody can see anybody.',
    'Qrupda hamı “Mən gəlmişəm” yazır, amma heç kim bir-birini görmür.',
  ],
  'price-label-shift': [
    'Kasiyer tutarı söyledikten sonra “Bir poşet ister misiniz?” diye sorar.',
    'The cashier tells you the total and then asks if you want to pay for a bag.',
    'Kassir məbləği deyəndən sonra “Paket istəyirsiniz?” soruşur.',
  ],
  'plant-meeting': [
    'Kedin konuşabilseydi ilk şikâyetini senin hakkında ederdi.',
    'If your cat could talk, the first complaint would be about you.',
    'Pişiyin danışa bilsəydi, ilk şikayəti səndən olardı.',
  ],
  'cloud-remote': [
    'Bir dilek hakkın var ve ağzından yanlışlıkla “Şey…” çıkıyor.',
    'You get one wish and accidentally start with “Umm…”',
    'Bir arzu haqqın var, ağzından isə səhvən “Şey…” çıxır.',
  ],
  'sticky-label': [
    'Biri sana el sallıyor sanıp karşılık verirsin. Arkandakiyle konuşuyordur.',
    'You wave back. They were waving at the person behind you.',
    'Əl eləyən adama cavab verirsən. Sənə yox, arxandakına əl edirmiş.',
  ],
  'borrowed-time': [
    'Hoşlandığın kişi paragraflık mesajına sadece “tamam” yazar.',
    'Your crush replies “okay” to the whole paragraph you sent.',
    'Xoşladığın adam uzun mesajına təkcə “yaxşı” yazır.',
  ],
  'monday-distance': [
    'Alarmı beş dakika erteleyip kırk dakika sonra gözünü açarsın.',
    'You snooze for five minutes and wake up forty minutes later.',
    'Zəngi beş dəqiqə təxirə salıb qırx dəqiqə sonra gözünü açırsan.',
  ],
  'monday-message': [
    'Bütün hafta sonu kaçtığın işe pazartesi “Bunu cuma yollamamış mıydık?” diye başlanır.',
    'Monday opens with “Didn’t we send that Friday?” about the task you avoided all weekend.',
    'Bütün həftəsonu boyun qaçırdığın işə bazar ertəsi “Bunu cümə göndərməmişdik?” deyə başlayırlar.',
  ],
  'monday-cold-breakfast': [
    'Simitini martı kaptıktan sonra vapurda hiçbir şey olmamış gibi oturursun.',
    'A seagull steals your simit. You stay seated on the ferry like nothing happened.',
    'Qağayı simidini qapır. Sən də bərədə heç nə olmamış kimi oturursan.',
  ],
  'monday-social-blur': [
    'Hafta sonu ne yaptığını sorarlar. Bütün cevabın “Dinlendim”dir.',
    'They ask what you did all weekend. Your whole answer is “I rested.”',
    'Həftəsonu nə etdiyini soruşurlar. Bütün cavabın “Dincəldim” olur.',
  ],
  'three-am-research': [
    'Gece üçte yarından itibaren hayatını baştan kurmaya karar verirsin.',
    'At three in the morning you decide tomorrow you’re rebuilding your whole life.',
    'Gecə saat üçdə qərara gəlirsən ki, sabahdan bütün həyatını dəyişəcəksən.',
  ],
  'time-display-mirror': [
    '“Bir videoya bakıp yatacağım” dedikten sonra güneş doğar.',
    'You say “one more video and I’m going to bed.” The sun comes up.',
    '“Bir videoya da baxıb yatıram” deyirsən. Günəş çıxır.',
  ],
  'late-moon-window': [
    'Telefonu karanlıkta yüzüne düşürüp kimse görmemiş gibi yaparsın.',
    'You drop your phone on your face in the dark and pretend nobody saw.',
    'Qaranlıqda telefonu üzünə salıb heç kim görməyibmiş kimi davranırsan.',
  ],
  'quiet-world-sigh': [
    'Gecenin bir yarısı su içmeye kalktığında evdeki her eşya ses çıkarmaya karar verir.',
    'You get up for water at midnight and suddenly everything in the house makes a sound.',
    'Gecəyarısı su içməyə qalxanda evdəki hər şey birdən səs çıxarmağa başlayır.',
  ],
  'folded-sheet': [
    'Gruba “Kim geliyor?” yazıp kendi mesajınla baş başa kaldığında…',
    'You ask the group who’s coming. Your message is your only company.',
    'Qrupa “Kim gəlir?” yazıb öz mesajınla baş-başa qalanda…',
  ],
  'carton-drop': [
    'Annen tam misafirlerin yanındayken telefonu hoparlöre aldığında…',
    'Your mum puts you on speaker. All the guests are listening.',
    'Anan qonaqların yanında telefonu səsucaldana qoyanda…',
  ],
  'fitted-plug': [
    'Garson hesabı sana uzatınca herkesin tavana bakması…',
    'The waiter hands you the bill. Everyone suddenly admires the ceiling.',
    'Ofisiant hesabı sənə uzadanda hamının tavana baxması…',
  ],
  'balcony-breeze': [
    'İndirimden aldığın ürünün ertesi gün yarı fiyatına düşmesi…',
    'Your bargain purchase goes half price the very next day.',
    'Endirimlə aldığın məhsulun ertəsi gün yarı qiymətə düşməsi…',
  ],
  'vacuum-cord': [
    'Mikrofonun kapalı sanıp toplantıda bütün iç sesini anlattığında…',
    'You share your entire inner monologue in the meeting. You weren’t muted.',
    'Mikrofonun bağlı olduğunu sanıb iclasda bütün iç səsini danışanda…',
  ],
  'houseplant-leaf': [
    'Arkadaşının “Kimseye söyleme” dediği şeyi grubun zaten bilmesi…',
    'Your friend says keep it secret. The entire group already knows.',
    'Dostunun “Heç kimə demə” dediyi şeyi qrupun artıq bilməsi…',
  ],
  'towel-corner': [
    'Kendine ödül diye söylediğin yemeğin bütçeni aşması…',
    'The meal you ordered as a little treat costs your entire budget.',
    'Özünə hədiyyə kimi sifariş etdiyin yeməyin büdcəni aşması…',
  ],
  'boardgame-lawyer': [
    'Eski mesajları okurken yanlışlıkla kalp bıraktığında…',
    'You’re rereading ancient messages and accidentally leave a heart.',
    'Köhnə mesajları oxuyarkən səhvən ürək qoyanda…',
  ],

}
