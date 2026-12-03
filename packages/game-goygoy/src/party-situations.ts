// Original BiMasa writing; product examples inform tone, not reusable deck text.
// References: molfy.com.tr/products/what-do-you-mood-kutu-oyunu
// ratcraft.com.tr/products/mooduna-gore-mini-klasik-1
// Keep row order stable: IDs are persisted in match snapshots and recent history.
// Columns: Turkish | English | Azerbaijani. No generated combinations or template padding.
export const partySituationPacks: Record<string, readonly string[]> = {
  friends: `
Grubun dedikodusunu yaparken yanlışlıkla o gruba yazmışsındır.|You post gossip about the group into that very group.|Qrupun qeybətini səhvən elə həmin qrupa yazmısan.
“Ben kimseye söylemedim” dediğin bilgiyle herkes sana bakıyordur.|Everyone looks at you over the secret you supposedly kept.|Guya saxladığın sirrə görə hamı sənə baxır.
Arkadaşın konum attı. Evinden iki sokak ileride hâlâ “yoldayım” yazıyor.|Your friend shares their location: still two streets from home.|Dostun yerini göndərir: hələ evindən iki küçə uzaqdadır.
Grupta herkese cevap var, senin buluşma önerin müzede sergileniyor.|Everyone gets replies. Your meetup suggestion belongs in a museum.|Hamıya cavab gəlir, sənin görüş təklifin muzeydə qalıb.
Ortamda anlattığın yalanın tek şahidi kapıdan giriyor.|The only witness to your lie walks into the room.|Yalanının yeganə şahidi qapıdan içəri girir.
“Aramızda kalsın” diyen arkadaşın yanında üç kişiyi daha getirmiş.|Your friend brings three more people to hear your secret.|“Aramızda qalsın” deyən dostun daha üç nəfər gətirib.
İki arkadaşını barıştırdın. Şimdi ikisi de seninle konuşmuyor.|You reconcile two friends. Now neither talks to you.|İki dostunu barışdırdın. İndi heç biri səninlə danışmır.
Arkadaşın sana danışıyor ama senin fikrine ihtiyacı olmadığı belli.|Your friend asks advice with the decision clearly already made.|Dostun məsləhət istəyir, amma qərarını çoxdan verib.
“Bir kahve içip kalkarız” buluşmasında üçüncü mekândasınız.|Your quick coffee has reached its third venue.|“Bir qəhvə içək” görüşündə artıq üçüncü məkandasınız.
Seni zorla dışarı çıkaran kişi ilk “Ben kaçayım” diyen oluyor.|The friend who dragged you out is first to leave.|Səni zorla çıxaran dostun ilk gedən olur.
Arkadaşının flörtü gelince yıllardır bildiğin insanın sesi değişiyor.|Your friend gets a new voice when their crush arrives.|Dostunun xoşlandığı gələn kimi səsi dəyişir.
Sana “Rahat ol, herkes tanıdık” dediler. Kimseyi tanımıyorsun.|They said everyone was familiar. You recognize absolutely nobody.|“Hamı tanışdır” dedilər. Heç kimi tanımırsan.
Gruptaki en sessiz kişi bütün olayın ekran görüntülerini saklamış.|The quietest group member has screenshots of absolutely everything.|Qrupun ən sakit adamı hər şeyin ekran görüntüsünü saxlayıb.
Hesabı bölüşürken “Ben sadece su içtim” savunmasına geçiyorsun.|Splitting the bill activates your I-only-had-water defense.|Hesab bölünəndə “Mən ancaq su içdim” müdafiəsinə keçirsən.
Arkadaşın seni ailesine grubun tek aklı başında insanı diye tanıttı.|Your friend introduces you as the group's responsible one.|Dostun səni qrupun yeganə ağıllı adamı kimi təqdim etdi.
Yeni tanıştığın insan çocukluk lakabını öğrenmiş. Kaynağı biliyorsun.|Someone new knows your childhood nickname. You know the source.|Yeni tanışın uşaqlıq ləqəbini bilir. Mənbəni tanıyırsan.
Ortak düşmanınızla arkadaşının story'sini görüyorsun.|Your friend posts a story with your mutual enemy.|Dostunun ortaq düşməninizlə paylaşdığı hekayəni görürsən.
“Bu sefer ben ısmarlıyorum” dedin. Herkes menünün arkasını çevirdi.|You offer to treat. Everyone discovers the expensive menu page.|Qonaqlıq verdin. Hamı menyunun bahalı səhifəsini açdı.
Arkadaşın çok kötü bir şaka yaptı. Seni destek için arıyor.|Your friend's terrible joke needs your emergency backup laugh.|Dostunun pis zarafatına təcili dəstək gülüşü lazımdır.
Kalabalıkta kaybolan arkadaşın telefon yerine sadece story atıyor.|Your missing friend ignores calls but keeps posting stories.|İtən dostun zəngləri açmır, amma hekayə paylaşır.
Grupta “Ben size demiştim” deme hakkı sonunda sana geçti.|It is finally your turn to say I told you so.|Nəhayət “Sizə demişdim” demək növbəsi sənə çatdı.
Aynı hikâyeyi beşinci kez dinliyorsun. Bu sefer sen de içindesin.|Hearing the story again; somehow you're now a character in it.|Hekayəni yenə dinləyirsən; bu dəfə sən də içindəsən.
Arkadaşın yanında birini kötülüyor. Senin o kişiyle akraba olduğunu bilmiyor.|Your friend insults someone without knowing they're your relative.|Dostun qohumun olduğunu bilmədən birini pisləyir.
“Beni etiketleme” dedin. Konum, isim, meslek hepsi paylaşılmış.|You asked not to be tagged. They posted your entire biography.|Etiketləməməyi istədin. Bütün tərcümeyi-halını paylaşıblar.
Buluşmayı iptal etmek için yazarken karşı tarafın da yazdığı görünüyor.|You start cancelling; the other person is already typing.|Görüşü ləğv edirsən; qarşı tərəf də yazır.
Kimsenin gelmeyeceği plana gereğinden fazla heveslendin.|You got deeply invested in plans nobody intended to attend.|Heç kimin gəlməyəcəyi plana həddindən artıq həvəsləndin.
Grup fotoğrafında güzel çıktığın tek karede herkesin gözü kapalı.|Everyone blinks in the only group photo where you look good.|Yaxşı düşdüyün tək qrup fotosunda hamının gözü bağlıdır.
Arkadaşının “çok kısa” ses kaydında süre sekiz dakika.|Your friend's quick voice note lasts eight minutes.|Dostunun “çox qısa” səs yazısı səkkiz dəqiqədir.
İç şakanızı açıklayınca komik olmadığını hep birlikte fark ediyorsunuz.|Explaining the inside joke reveals it was never actually funny.|Daxili zarafatı izah edəndə gülməli olmadığını anlayırsınız.
Gruptan çıkıp havalı bir veda bekledin. Biri “Kim çıktı?” yazdı.|Your dramatic group exit gets one response: who left?|Qrupdan təntənəli çıxdın. Biri “Kim çıxdı?” yazdı.
Arkadaşın sana ait eşyayı sana ödünç vermeyi teklif ediyor.|Your friend generously offers to lend you your own belongings.|Dostun öz əşyanı sənə borc verməyi təklif edir.
İyi sır sakladığını kanıtlamak için başkasının sırrını anlattın.|You prove your discretion by sharing someone else's secret.|Sirr saxladığını sübut etmək üçün başqasının sirrini danışdın.
Son dilimi kim yiyecek diye nezaket yaparken tabak kaldırıldı.|Politeness costs you the last slice when the plate disappears.|Nəzakət göstərərkən son dilimlə birlikdə boşqabı apardılar.
Arkadaşını savunmak için girdin. O çoktan özür dileyip barışmış.|You arrive to defend your friend. They've already made up.|Dostunu müdafiəyə gəldin. O artıq üzr istəyib barışıb.
“Senin yanında rahatım” diyen arkadaşın arabada ayakkabısını çıkardı.|Your friend feels comfortable around you. Off come the shoes.|Yanında rahat olan dostun maşında ayaqqabısını çıxardı.
Yolda gördüğün arkadaşın da seni görmemiş gibi yapıyor.|You and your friend silently agree not to notice each other.|Dostunla bir-birinizi görməmək barədə səssizcə razılaşırsınız.
Bir arkadaşın yeni sevgili yapınca grup sohbeti nüfus kaybediyor.|One new relationship empties out your group chat.|Bir yeni münasibət qrup söhbətinin əhalisini azaldır.
“Biz çıkıyoruz” mesajından sonra hâlâ duştaki kişisin.|You're still showering when everyone says they're leaving.|Hamı çıxdığını yazanda sən hələ duşdasan.
Sürpriz doğum gününde doğum günü sahibi seni korkuttu.|The birthday person ends up surprising you at their surprise party.|Sürpriz ad günündə ad günü sahibi səni qorxutdu.
Arkadaşının kötü fikrine gülerken çoktan taksiye binmişsiniz.|Still laughing at the bad idea, you're already in the taxi.|Pis fikrə hələ gülürsünüz, amma artıq taksidəsiniz.
Yıllardır dalga geçtiğin arkadaşın hayatını düzene sokmuş.|The friend you've mocked for years suddenly has life sorted.|İllərlə lağ etdiyin dostun həyatını qaydasına salıb.
Senden habersiz plan yapılmış ama fotoğrafı çekmen isteniyor.|You weren't invited to the plan, but you're the photographer.|Plana çağırılmamısan, amma şəkli sən çəkməlisən.
Arkadaşın “Tanıdığım var” dedi. Tanıdığı seni tanımıyor.|Your friend has a connection. The connection doesn't know you.|Dostunun tanışı var. Tanışı səni tanımır.
Grubun organizatörü işi bıraktı. Üç aydır kimse görüşmedi.|The group planner retired. Nobody has met in three months.|Qrupun təşkilatçısı işi buraxdı. Üç aydır görüşən yoxdur.
“Bana güven” diyen arkadaşın navigasyonu ters tutuyor.|The friend telling you to trust them holds the map upside down.|“Mənə güvən” deyən dostun xəritəni tərs tutub.
Arkadaşının mesajına vereceğin cevabı başka arkadaşınla kurulda görüşüyorsun.|Your reply to one friend requires a committee of other friends.|Bir dosta cavabını başqa dostlarla şurada müzakirə edirsən.
Senin anlattığın espriyi arkadaşın daha yüksek sesle söyleyince herkes güldü.|Your friend repeats your joke louder. Suddenly it's hilarious.|Dostun zarafatını ucadan təkrarladı. Birdən hamı güldü.
Arkadaşın “Sana birini ayarladım” diyor. Önce senden özür diliyor.|Your friend found you a date. They start with an apology.|Dostun sənə görüş tapıb. Əvvəlcə üzr istəyir.
Kötü çıkan fotoğrafını silmesini istedin. Sticker yapmış.|You ask them to delete your bad photo. It's now a sticker.|Pis fotonu silməsini istədin. Ondan stiker düzəldib.
Grubun en parasız kişisi herkese yatırım tavsiyesi veriyor.|The group's broke friend is everyone's financial adviser.|Qrupun ən pulsuz adamı hamıya investisiya məsləhəti verir.
`.trim().split('\n'),
  relationships: `
Flörtün “Sen çok iyi bir insansın” diye mesajına başlıyor.|Your crush begins the message with you're such a good person.|Xoşlandığın mesajına “Sən çox yaxşı insansan” deyə başlayır.
Üç gündür yazacağın mesajı düşünüyorsun. Karşı taraf evlenmiş.|You spend three days drafting a text. They get married.|Üç gündür mesaj düşünürsən. Qarşı tərəf evlənib.
Seni rüyasında gördüğünü söyledi. Rüyada elektrikçiymişsin.|They dreamed about you. You were fixing their wiring.|Səni yuxuda görüb. Elektriklərini təmir edirmişsən.
Hoşlandığın kişi senden başkasına nasıl açılacağını soruyor.|Your crush asks how to confess to somebody else.|Xoşlandığın başqasına necə açılacağını səndən soruşur.
“Çok yoğunum” diyen kişinin bütün gün çevrimiçi olmasını izlemek.|Watching your very busy crush spend all day online.|“Çox məşğulam” deyənin bütün gün onlayn olmasını izləmək.
Mesajı havalı bitirmek için “görüşürüz” yazdın. Görüşmediniz.|You end the chat with see you. You never do.|Söhbəti “Görüşərik”lə bitirdin. Görüşmədiniz.
İlk buluşmada eski sevgilinin adı seninkinden fazla geçti.|Their ex gets more mentions than you on your first date.|İlk görüşdə keçmiş sevgilinin adı səndən çox çəkildi.
“Ben kıskanç değilim” dedikten sonra fotoğraftaki bilekliği araştırıyorsun.|Not jealous, just investigating the bracelet in that photo.|Qısqanc deyilsən, sadəcə fotodakı bilərziyi araşdırırsan.
Aşk hayatını düzeltmesini beklediğin burç yorumu “dinlen” diyor.|Your horoscope's romantic guidance is simply get some rest.|Sevgi məsləhəti gözlədiyin ulduz falı “Dincəl” deyir.
İlk defa elini tutacakken karşı taraf sana çantasını verdi.|You reach for their hand. They hand you their bag.|Əlindən tutmaq istəyirdin. Çantasını sənə verdi.
Çift olarak fotoğraf çektiniz. Sana kırpılmış hâlini gönderdi.|You take a couple photo. They send it with you cropped out.|Birlikdə foto çəkdirdiniz. Səni kəsib göndərdi.
“Ben oyun sevmem” diyen sevgilin mesajına ertesi gün döndü.|They hate games but take a day to answer your text.|Oyunları sevmir, amma mesajına ertəsi gün cavab verir.
Flörtün seni yakın arkadaşlara aldı. Sadece satış ilanı paylaşıyor.|You make their close friends list. It's all sales listings.|Səni yaxın dostlara əlavə etdi. Ancaq satış elanı paylaşır.
Sevgilin “Bir şey yok” dedi. Duruşman birazdan başlayacak.|They say nothing's wrong. Your trial starts shortly.|“Heç nə yoxdur” dedi. Məhkəmən bir azdan başlayır.
Romantik mesajını otomatik düzeltme apartman duyurusuna çevirdi.|Autocorrect turns your love note into a building announcement.|Avtomatik düzəliş sevgi mesajını bina elanına çevirdi.
Seni ailesiyle tanıştırdı ama “oyundan arkadaşım” diye.|You meet their family as their friend from gaming.|Səni ailəsinə “oyundan dostum” kimi təqdim etdi.
Ayrılık tavsiyesi verdiğin çift barıştı. Mesajların delil dosyasında.|The couple reconciles. Your breakup advice becomes evidence.|Ayrılmağı məsləhət gördüyün cütlük barışdı. Mesajların sübutdur.
Karşılıklı story izleyerek yürüttüğünüz ilişki üçüncü ayına girdi.|Your story-watching relationship enters its third month.|Bir-birinizin hekayələrinə baxan münasibətiniz üçüncü aya çatdı.
Eski sevgilin geri döndü. Ödünç aldığı şarj aletini istiyor.|Your ex comes back for their charger.|Keçmiş sevgilin qayıtdı. Şarj cihazını istəyir.
İlk buluşmaya erken geldin. Mekânın çalışanı sana önlük uzattı.|You're so early to the date they offer you an apron.|Görüşə elə tez gəldin ki, sənə önlük verdilər.
İlgisiz görünmek için geç cevap verdin. Sohbet arşive kaldırıldı.|Your cool delayed reply gets the conversation archived.|Gec cavabla havalı göründün. Söhbət arxivə getdi.
“İstediğini seç” dedi, seçtiğin her şeye ayrı itirazı var.|They say choose anything, then reject every choice.|“İstədiyini seç” deyib bütün seçimlərinə etiraz edir.
Sevgilinin “küçük bir isteği” için şehir değiştiriyorsun.|Their tiny favor requires travelling to another city.|Onun balaca xahişi üçün başqa şəhərə gedirsən.
Flörtünün sana attığı şarkıyı herkese attığını öğrendin.|Your special song turns out to be a group mailing.|Sənə göndərilən xüsusi mahnı hamıya göndərilirmiş.
Birlikte dizi izlerken onsuz üç bölüm ilerlediğini saklıyorsun.|Hiding that you watched three episodes without them.|Onsuz üç bölüm izlədiyini gizlədirsən.
İltifat beklerken “Saçına ne oldu?” sorusuyla karşılaşıyorsun.|Expecting a compliment, you get what happened to your hair?|Tərif gözləyirsən, “Saçına nə olub?” soruşurlar.
“Sen bilirsin” cevabının aslında seçenek olmadığını geç anladın.|You realize too late that your choice wasn't a choice.|“Özün bilərsən” cavabının seçim olmadığını gec anladın.
Ayrıldıktan sonra ortak aboneliğin seni hâlâ çift sanıyor.|Your shared subscription still thinks you're a couple.|Ortaq abunəliyiniz ayrıldığınızı hələ bilmir.
Sevgiline alacağın hediyeyi indirim bitene kadar kıskanıyorsun.|Waiting for the sale while guarding their gift from other buyers.|Endirimi gözləyərkən hədiyyəni başqa alıcılardan qoruyursan.
İlk buluşmada sessizlik oldu. Menünün içindekiler kısmını okuyorsun.|An awkward first-date silence has you studying the menu index.|İlk görüşdə sükut çökdü. Menyunun mündəricatını oxuyursan.
Kavga sırasında çok iyi bir cevap buldun. Kavga dündü.|You find the perfect comeback. The argument was yesterday.|Əla cavab tapdın. Mübahisə dünən idi.
Arkadaşların ilişkinizi senden önce bitirmiş, toparlanmanı bekliyor.|Your friends have already moved on from your relationship.|Dostların sənin münasibətindən artıq əlini üzüb.
Hoşlandığın kişinin “tipim değilsin” dediği kişiye tıpatıp benziyorsun.|You look exactly like the person they call not their type.|Onun “Tipim deyil” dediyi adama eynən oxşayırsan.
Çok gizemli görünmeye çalıştın. Seni engellediler.|Your mysterious persona earns you a block.|Sirli görünməyə çalışdın. Səni blokladılar.
“Geçmişi konuşmayalım” dediniz. İkinizde de tarihler hazır.|You agree to forget the past. Both have exact dates ready.|Keçmişi unutmağa razılaşdınız. İkinizdə də tarixlər hazırdır.
Flörtünü etkilemek için söylediğin hobi hakkında soru geldi.|They ask follow-up questions about your invented hobby.|Təsirləndirmək üçün uydurduğun hobbi barədə sual gəldi.
Romantik yürüyüşte ikiniz de dönüş yolunu kaybettiniz.|Your romantic walk becomes a joint navigation failure.|Romantik gəzintidə ikiniz də yolu itirdiniz.
“Beni özledin mi?” sorusuna yazıyor göstergesi bile çıkmıyor.|Even the typing indicator refuses to answer miss me?|“Darıxmısan?” sualına yazır işarəsi belə çıxmır.
İlişkinize nazar değmesin diye sakladın. İlişkin olduğundan haberi yok.|You protect the relationship from envy. They don't know it exists.|Münasibətə göz dəyməsin deyə gizlətdin. Onun xəbəri yoxdur.
Sevgilinin arkadaşı seni ilk gördüğünde “Demek sensin” dedi.|Their friend meets you and says so you're the one.|Onun dostu səni görüb “Deməli, sənsən” dedi.
“Bana dürüst ol” dedin. Karşı taraf gereğini fazla yaptı.|You ask for honesty. They overdeliver.|Dürüst olmasını istədin. Lazımından artıq dürüst oldu.
Flörtün gelecek planlarından bahsediyor. Sen hiçbirinde yoksun.|They describe their future. You appear in none of it.|Gələcək planlarını danışır. Sən heç birində yoxsan.
Ayrılık şarkıları dinlerken reklam araya mutlu aile paketi soktu.|Breakup songs interrupted by a happy family plan advert.|Ayrılıq mahnısının arasına xoşbəxt ailə reklamı girdi.
Sevgilin rüyasında yaptığın şey için sana kızgın.|They're mad at you for something you did in their dream.|Yuxusunda etdiyin şeyə görə sənə hirslənib.
Yeni sevgilisini görünce “mutlu olsun yeter” cümlen boğazında kaldı.|Seeing their new partner complicates your wish for their happiness.|Yeni sevgilisini görəndə “Xoşbəxt olsun” boğazında qaldı.
Buluşma öncesi arkadaşına kıyafet danıştın. Toplantı uzuyor.|Your pre-date outfit consultation becomes a lengthy board meeting.|Görüş geyimini dostuna göstərdin. İclas uzanır.
Özür mesajını yazdın. Sonuna “ama” eklediğini fark ettin.|Your apology text ends with one unfortunate but.|Üzr mesajının sonuna uğursuz bir “amma” əlavə etdin.
Sevgilin çift kombini hazırlamış. Sen hâlâ temiz çorap arıyorsun.|They planned matching outfits. You're searching for clean socks.|O, uyğun geyim hazırlayıb. Sən təmiz corab axtarırsan.
Birini unutmaya karar verdin. Adı navigasyonda bile çıkıyor.|You decide to forget them. Even navigation mentions their name.|Birini unutmağa qərar verdin. Naviqasiyada belə adı çıxır.
Seni seven kişiyi sevmeyip bütün gruba akıl danışıyorsun.|You reject the person who likes you, then seek group therapy.|Səni sevəni sevməyib bütün qrupdan məsləhət istəyirsən.
`.trim().split('\n'),
  university: `
Grup ödevinde adını yazan kişi sunumda “Biz çok uğraştık” diyor.|The name-only group member says we worked so hard.|Qrup işində ancaq adını yazan “Çox əziyyət çəkdik” deyir.
Hoca “Bunu geçen hafta anlattım” diyor. Sen dersi ilk kez görüyorsun.|The lecturer covered it last week. This is your first appearance.|Müəllim bunu keçən həftə izah edib. Sən ilk dəfə gəlirsən.
Sınava çalışmak için kütüphaneye gittin. Kafenin müdavimi oldun.|Studying at the library turns into a café residency.|Kitabxanada dərs oxumaq kafedə daimi oturmağa çevrildi.
Yoklamada arkadaşının sesini taklit ettin. Arkadaşın da sınıftaymış.|You impersonate your friend during attendance. They're also present.|Yoxlamada dostunun səsini təqlid etdin. O da dərsdəymiş.
Herkes sınav kolaydı diyor. Siz aynı sınava mı girdiniz?|Everyone calls the exam easy. Was yours a different exam?|Hamı imtahana asan deyir. Siz ayrı imtahana girmisiniz?
“Bu konu çıkmaz” dediğin başlık tek soruluk sınavın tamamı.|The topic you skipped is the entire one-question exam.|Buraxdığın mövzu birsuallıq imtahanın hamısıdır.
Hocanın sorduğu soruya cevap verdin. Retorikmiş.|You answer the lecturer's question. It was rhetorical.|Müəllimin sualına cavab verdin. Ritorik imiş.
Derste uyanık görünmek için baş salladın. Sunuma davet edildin.|Your attentive nod gets you invited to present.|Ayıq görünmək üçün baş tərpətdin. Təqdimata çağırıldın.
Notlarını isteyen arkadaşın senden yüksek aldı.|The friend who borrowed your notes outscored you.|Qeydlərini alan dostun səndən yüksək bal topladı.
Finalden çıkıp bütün soruların cevabını otobüste hatırlamak.|Remembering every answer on the bus after the final.|Finaldan sonra bütün cavabları avtobusda xatırlamaq.
Büt tarihini öğrenmeye girdin. Daha finalin varmış.|Checking the resit date, you discover another final.|Təkrar imtahan tarixini axtardın. Hələ bir finalın varmış.
Dönem başı aldığın renkli kalemler ilk kez sınav dilekçesinde kullanıldı.|Your study pens finally get used on an exam appeal.|Dərs üçün aldığın qələmləri ilk dəfə şikayət ərizəsində işlətdin.
Hoca isim vermeden kötü ödevi anlatıyor. Her detayı tanıdık.|The anonymous bad assignment sounds suspiciously like yours.|Müəllimin adsız pis tapşırığının hər detalı tanışdır.
“Dersi kaydediyor musun?” diye sorduğun kişi hocaymış.|You ask the lecturer whether they're recording the class.|Dərsi yazıb-yazmadığını soruşduğun adam müəllim imiş.
Sunum dosyan masaüstünde. Masaüstün evdeki bilgisayarda.|Your presentation is on the desktop. The desktop is at home.|Təqdimat masaüstündədir. Həmin kompüter evdədir.
Kamera açılınca bütün sınıf senin yatak başlığını görüyor.|Your camera introduces the class to your headboard.|Kamera açılanda bütün sinif yatağının başlığını görür.
Ders grubuna atacağın not yerine yemek siparişini gönderdin.|Your food order lands in the class notes group.|Dərs qrupuna qeydlər əvəzinə yemək sifarişini göndərdin.
Okulu uzatmadın, kampüsle duygusal bağ kurdun.|You're not graduating late; you're emotionally attached to campus.|Gec məzun olmursan, kampusa emosional bağlanmısan.
Sınav salonunda sıran rahat. Bilgin o kadar rahat değil.|Your exam seat is comfortable. Your knowledge isn't.|İmtahan yerin rahatdır. Biliklərin o qədər rahat deyil.
Seçmeli dersi adından seçtin. İçinden matematik çıktı.|You pick an elective by its name. Surprise: mathematics.|Seçmə dərsi adına görə götürdün. İçindən riyaziyyat çıxdı.
Staj görüşmesinde “Excel biliyorum” cümlen uygulamalı sınava dönüştü.|Your Excel claim becomes a practical test in the internship interview.|Təcrübə müsahibəsində Excel iddian praktiki sınağa çevrildi.
“Hocayla aram iyi” diyen arkadaşın kapıyı bile çalamıyor.|Your well-connected friend can't even knock on the lecturer's door.|Müəllimlə yaxın dostun qapını da döyə bilmir.
Kantinde yer tuttun. İki saat sonra hâlâ tek kişisin.|Saving a cafeteria table, still alone two hours later.|Yeməkxanada yer saxladın. İki saatdır təksən.
Hocanın dağıttığı kâğıdı çevirdin. Arkası da dolu.|You turn over the exam paper. More questions await.|İmtahan vərəqini çevirdin. Arxası da doludur.
Ödevi erken bitirdin. Yanlış dersin ödevini yapmışsın.|You finish early. It's for the wrong course.|Tapşırığı tez bitirdin. Başqa dərsin işi imiş.
Sözlüde ilk soru adın. Bildiğin sorular burada bitti.|The oral exam starts with your name. Last answer you know.|Şifahi imtahanda ilk sual adındır. Bildiklərin buradəkdir.
Yemekhane menüsündeki “sürpriz tatlı” gerçekten sürpriz oldu.|The cafeteria's surprise dessert really earns its name.|Yeməkxananın sürpriz şirniyyatı adını doğrultdu.
Derse geç girdin. Hoca konuşmayı kesip sana bakıyor.|You arrive late. The lecturer stops to watch you.|Gec girdin. Müəllim danışmağı saxlayıb sənə baxır.
Arkadaşın “Çalışmadım” dedi. Ek kaynak çıkarmış.|Your unprepared friend has supplementary reading notes.|“Oxumamışam” deyən dostun əlavə mənbə gətirib.
Fotokopicide kitabın fiyatını duyup bölümü değiştirmeyi düşünüyorsun.|The photocopy bill makes you reconsider your degree.|Surətçıxarma qiymətinə görə ixtisasını dəyişməyi düşünürsən.
Sınavdan önce tuvalette bulduğun huzur, sınavın en iyi kısmı.|The bathroom calm beforehand is the best part of the exam.|İmtahandan əvvəl tualetdəki rahatlıq günün ən yaxşı hissəsidir.
Yan sıradan kopya bekledin. O da senden bekliyormuş.|You await your neighbor's answers. They're awaiting yours.|Qonşudan köçürmək istəyirsən. O da səndən gözləyir.
Ders programındaki boş gün, hocanın telafi günü oldu.|Your free day becomes the lecturer's makeup day.|Cədvəldəki boş günün müəllimin əvəz dərsinə çevrildi.
Üniversitede özgür olacaktın. Yurda giriş saatini kaçırdın.|University promised freedom. You missed dorm curfew.|Universitet azadlıq vəd edirdi. Yataqxanaya gecikdin.
Mezuniyet fotoğrafı çektirdin. Bir seçmeli ders pusuda bekliyor.|Graduation photos done. One elective still lurks in the shadows.|Məzun şəkillərin hazırdır. Bir seçmə dərs pusqudadır.
Devamsızlık hakkını hesaplamak için bütün matematiğini kullanıyorsun.|All your mathematical talent goes into calculating allowed absences.|Bütün riyazi istedadın davamiyyətsizlik limitini hesablamağa gedir.
Hoca “Sorusu olan?” dedi. Arkadaşın çantasını kapatamadı.|Questions time begins just as your friend fails to pack quietly.|Sual vaxtında dostun çantasını səssiz yığa bilmədi.
Gece hazırladığın slaytın arka planı projektörde bembeyaz oldu.|The projector erases your entire late-night slide design.|Proyektor gecə hazırladığın slaydın bütün dizaynını sildi.
Sınav notuna sevinirken sınıf ortalamasının iki katını gördün.|You're proud of your grade until you see the class average.|Balına sevinirdin, sinif ortalamasını gördün.
“Birlikte çalışalım” buluşması üç saatlik dertleşmeye dönüştü.|The study session turns into three hours of emotional support.|Birgə dərs oxumaq üç saatlıq dərdləşməyə çevrildi.
Dersi bırakmaya karar verdin. Sadece o gün yoklama alınmış.|You skip the class just once. Attendance is taken that day.|Bir dəfə dərsə getmədin. Məhz o gün yoxlama oldu.
Öğrenci işlerine sorunu anlattın. Seni başka binaya gönderdiler.|Student services hear your problem and send you to another building.|Tələbə şöbəsi dərdini dinləyib səni başqa binaya göndərdi.
Açık kitap sınavında kitabın da hiçbir şey bilmediğini anladın.|The open-book exam reveals your book is equally clueless.|Açıq kitablı imtahanda kitabın da heç nə bilmədiyi aydın oldu.
Grup arkadaşın sunumda ilk kez kendi slaydını görüyor.|Your teammate discovers their own slide during the presentation.|Qrup yoldaşın öz slaydını təqdimatda ilk dəfə görür.
Hocayı kampüs dışında görünce yürüyebildiğine şaşırıyorsun.|Seeing your lecturer off campus feels like spotting a myth.|Müəllimi kampusdan kənarda görmək əfsanə görmək kimidir.
Notlar açıklandı bildirimi geldi. Aile grubunu sessize aldın.|Grades are published. You mute the family group.|Qiymətlər açıqlandı. Ailə qrupunu səssizə aldın.
Yurttaki makarna tarifin ev arkadaşlarınca patentlenmiş.|Your dorm pasta recipe is now patented by your roommates.|Yataqxanadakı makaron reseptini otaq yoldaşların patentləyib.
Kütüphanede kitabı açar açmaz bütün hayatını planlamaya başladın.|Opening a library book triggers planning your entire life.|Kitabxanada kitabı açan kimi bütün həyatını planlaşdırırsan.
Tez konun onaylandı. Konunun ne olduğunu hâlâ çözüyorsun.|Your thesis topic is approved. You're still deciphering it.|Diplom mövzun təsdiqləndi. Sən hələ onu anlamağa çalışırsan.
Sınavda aklına takılan tek şey kaleminin neden tıkırdadığı.|Your only exam insight is that your pen makes a weird noise.|İmtahandakı tək kəşfin qələminin qəribə səsidir.
`.trim().split('\n'),
  family: `
Annen misafire “Bizimki de çok komiktir” deyip sözü sana bıraktı.|Your mum tells guests you're hilarious and hands you the floor.|Anan qonaqlara gülməli olduğunu deyib sözü sənə verdi.
Evde hiçbir şeye dokunmadın ama kaybolan kumandadan yine sen sorumlusun.|You touched nothing, yet the missing remote is your fault.|Heç nəyə toxunmamısan, amma itən pultda günahkarsan.
Aile grubundaki tartışmaya yanlış emojiyle katıldın.|You enter a family argument with the wrong emoji.|Ailə mübahisəsinə səhv emoji ilə qoşuldun.
Annen “Bir şey almayacağım” diyerek züccaciyeye girdi.|Your mum enters the kitchenware shop just to look.|Anan heç nə almayacağını deyib qab mağazasına girdi.
Baban yol tarifinde sana doğmadan önce yıkılan binayı kullanıyor.|Your dad gives directions using a building older than you.|Atan yolu sən doğulmamış sökülən bina ilə izah edir.
Kardeşin seni ispiyonladıktan sonra odana şarj aleti istemeye geldi.|Your sibling snitches, then comes to borrow your charger.|Səni satan bacı-qardaşın sonra şarj cihazını istəməyə gəldi.
Teyzen ilişki durumunu sorarken bütün masa çatalını bıraktı.|Your aunt asks about dating. Every fork at the table stops.|Xalan şəxsi həyatını soruşanda bütün masa çəngəli yerə qoydu.
Annen telefondaki sorunu çözdüğün için seni mühendis ilan etti.|Fixing mum's phone makes you the family engineer.|Ananın telefonunu düzəltdin, ailənin mühəndisi oldun.
Misafirliğe giderken “Çok kalmayız” dediler. Sabah kahvaltısı hazırlanıyor.|They promised a short visit. Breakfast is being prepared.|Qısa oturacaqdınız. İndi səhər yeməyi hazırlanır.
Dolaptaki dondurma kutusunu açtın. Aile geleneği devam ediyor: bamya.|The ice cream tub contains another family tradition: okra.|Dondurma qutusunda ailə ənənəsi davam edir: bamya.
Akrabaların seni iki yaşındaki hâlinle kıyaslayıp kariyer yorumu yapıyor.|Relatives evaluate your career against your two-year-old potential.|Qohumların karyeranı iki yaşındakı potensialınla müqayisə edir.
Evin en küçüğü teknoloji konusunda sana “Yaşlandın” dedi.|The youngest child calls you old over a tech problem.|Evin ən kiçiyi texnologiyaya görə sənə qoca dedi.
Annen “Kendime aldım” dediği kıyafeti sana giydiriyor.|Mum's purchase for herself is somehow on your body.|Ananın özünə aldığı geyim nədənsə sənin üstündədir.
Aile fotoğrafında herkes hazır. Baban kamerasını kendine çevirmiş.|Everyone poses. Dad has the camera facing himself.|Hamı hazırdır. Atanın kamerası özünə baxır.
Çocukken sevdiğin yemeği otuz yaşında hâlâ her gün önüne koyuyorlar.|Your childhood favorite is still served daily at thirty.|Uşaqlıq yeməyini otuz yaşında da hər gün önünə qoyurlar.
Telefonu anneannene verdin. Şimdi bütün rehberin dua alıyor.|You lend grandma your phone. Your contacts receive blessings.|Telefonu nənənə verdin. Bütün kontaktların xeyir-dua alır.
Bayramda elini öptüğün akraba “Sen kimin çocuğuydun?” diyor.|After the holiday greeting, they ask whose child you are.|Bayram görüşündən sonra kimin uşağı olduğunu soruşurlar.
Babanın “Gel, bir şuna bak” dediği iş çatıda.|Dad's tiny favor requires going up on the roof.|Atanın balaca işi üçün dama çıxmalısan.
Misafire ayrılan terlikler senden daha iyi muamele görüyor.|The guest slippers get better treatment than you.|Qonaq başmaqları səndən yaxşı münasibət görür.
Evde tek başınasın. Annen komşudan canlı konum raporu alıyor.|You're home alone. Mum gets live reports from the neighbor.|Evdə təksən. Anan qonşudan canlı hesabat alır.
Aile sohbetinde uzmanlık alanın ne olursa olsun sana modem soruluyor.|Whatever your degree, your family asks you about the modem.|İxtisasın nə olur olsun, ailən səndən modem soruşur.
Annen senin için açtığı sandığı misafire göstermeye başladı.|Mum starts giving guests a tour of your future wedding supplies.|Anan cehiz sandığını qonaqlara nümayiş etdirməyə başladı.
Kardeşin senin odanda uyuyor. Horladığını söyleyen de o.|Your sibling sleeps in your room and complains you snore.|Otağında yatan bacı-qardaşın sənin xoruldamağından şikayət edir.
Ailenin yanında telefonuna “Aşkım” diye bildirim geldi. Yemek uygulamasıymış.|A darling notification appears at dinner. It's your food app.|Ailə yanında “Əzizim” bildirişi gəldi. Yemək tətbiqi imiş.
Baban fatura gelince ışığı açık bırakanı dedektif gibi arıyor.|The electricity bill turns dad into a forensic investigator.|İşıq hesabı atanı kriminalistə çevirir.
Misafir çocuğu koleksiyonuna oyuncak muamelesi yapıyor.|The visiting child treats your collection as free toys.|Qonaq uşağı kolleksiyanı oyuncaq hesab edir.
Annenin “Evde yiyecek var” dediği şey pişmemiş mercimek.|Mum says there's food at home. It's uncooked lentils.|Ananın evdə var dediyi yemək bişməmiş mərcidir.
Bütün gün evdesin. Kapı çaldığında kimse evde değilmiş gibi davranılıyor.|Everyone's home. The doorbell makes the entire house disappear.|Hamı evdədir. Qapı zəngi bütün ailəni yoxa çıxarır.
Hastayken çay içtin. Ailen tedaviyi tamamlanmış sayıyor.|You drink tea while ill. The family declares treatment complete.|Xəstəykən çay içdin. Ailə müalicəni bitmiş sayır.
Annen “İstersen git” dedi. Gitmek istediğine artık emin değilsin.|Mum says go if you want. You're no longer sure.|Anan “İstəyirsən get” dedi. Artıq getməkdən əmin deyilsən.
Kuzenin evleniyor. Bütün sorular yine sana geliyor.|Your cousin gets married. Somehow the questions are for you.|Əmioğlun evlənir. Bütün suallar yenə sənə gəlir.
Baban aynı hikâyeyi anlatıyor. Bu yıl araba biraz daha hızlıymış.|Dad retells the story. This year his car was even faster.|Atan hekayəni yenə danışır. Bu il maşını daha sürətli imiş.
Annen alışveriş poşetinden çıkardığın şeyi markete geri götürüyor.|Mum sends your shopping choice straight back to the store.|Anan aldığın şeyi birbaşa marketə qaytarır.
Aile ziyaretinde çocuk masasına yönlendirildin. Ehliyetin var.|You're assigned to the kids' table. You have a driving license.|Səni uşaqların masasına yönəltdilər. Sürücülük vəsiqən var.
Büyüklerin yanında “Eskiden” diye cümleye girdin. Güldüler.|You begin with back in my day. The elders laugh.|Böyüklərin yanında “Bizim vaxtımızda” dedin. Güldülər.
Annen odanı toplarken gizli sandığın bütün eşyaları masaya dizmiş.|Mum's cleaning puts all your hidden belongings on display.|Anan otağı yığışdırıb bütün gizli əşyalarını nümayişə qoyub.
Evde sessizlik var. Kardeşin bir şeyi kırmış olabilir.|The house is quiet. Your sibling may have broken something.|Ev sakitdir. Bacı-qardaşın nəsə sındırmış ola bilər.
Babana yeni televizyonu anlattın. Eski kumandayı kullanmaya devam ediyor.|You explain the new TV. Dad keeps the old remote.|Yeni televizoru izah etdin. Atan köhnə pultu saxlayır.
Evdeki son baklavayı yedin. Üstüne misafir için olduğu açıklandı.|You eat the last baklava. It was reserved for guests.|Son paxlavanı yedin. Qonaqlar üçün saxlanıbmış.
Annen seni çağırdı ama neden çağırdığını sen gelene kadar unuttu.|Mum calls you over, then forgets why.|Anan səni çağırdı, sonra niyə çağırdığını unutdu.
Akraban seni sosyal medyada ekledi. Paylaşım arşivine girdin.|A relative follows you. Time to archive your entire profile.|Qohumun səni izləməyə başladı. Profili arxivləmək vaxtıdır.
Kardeşine sır verdin. Beş dakika sonra aile toplantısı başladı.|You tell your sibling a secret. A family meeting follows.|Bacı-qardaşına sirr dedin. Beş dəqiqəyə ailə iclası başladı.
Babana adres attın. Sana yine telefonda yol tarif ettiriyor.|Dad has your location but still needs spoken directions.|Atana yerini göndərdin, yenə telefonda yolu izah edirsən.
Annenin “Çöpe atılacak” kutusunu açtın. Bütün çocukluğun içeride.|Mum's rubbish box contains your entire childhood.|Ananın atılacaq qutusunda bütün uşaqlığın var.
Ailene diyette olduğunu söyledin. Tabağına gizlice pilav ekliyorlar.|You announce a diet. They secretly add rice to your plate.|Pəhrizdəyəm dedin. Boşqabına gizlincə düyü artırırlar.
Kuzenler buluşmasında en büyük sensin. Organizasyon da sana kaldı.|You're the oldest cousin. You automatically become event staff.|Ən böyük əmiuşağı sənsən. Təşkilatçılıq da sənə qaldı.
Ailene internetten çalıştığını anlatıyorsun. Seni bütün gün boş sanıyorlar.|Working online means your family thinks you're always available.|Onlayn işlədiyin üçün ailən səni həmişə boş bilir.
Anneannen senin için ayırdığı parayı herkesin önünde gizlice veriyor.|Grandma secretly gives you money in front of absolutely everyone.|Nənən pulu hamının gözü qarşısında gizlicə verir.
Düğünde “Sıradaki sensin” diyen akrabadan kaçarken bir başkasına yakalandın.|Dodging one wedding interrogation lands you in another.|Toyda bir sorğu-sualdan qaçıb başqasına tutuldun.
Eve geç geldin. Annen salonda montuyla seni bekliyor.|You're home late. Mum waits in the living room wearing her coat.|Evə gec gəldin. Anan paltosunda səni gözləyir.
`.trim().split('\n'),
  internet: `
Kimseye anlatmadığın derdi algoritma sana reklam olarak gösteriyor.|The algorithm advertises the problem you told absolutely nobody.|Heç kimə demədiyin dərdi alqoritm reklamla göstərir.
Bir hesabı gizlice incelerken yanlışlıkla canlı yayına katıldın.|Secretly browsing a profile, you accidentally join their live stream.|Profili gizli araşdırarkən səhvən canlı yayına qoşuldun.
Çok ciddi yazdığın yoruma tek cevap “abi sakin” oldu.|Your serious comment gets one reply: calm down, mate.|Ciddi şərhinə tək cavab “Sakit ol” gəldi.
Bir tartışmada haklıydın. Yazım hatanı yakaladılar.|You were winning the argument until they spotted your typo.|Mübahisədə haqlı idin. Yazı səhvini tutdular.
Ağlamaklı story attın. Kuzenin altına mangal fotoğrafı istedi.|Your sad story gets a cousin asking for barbecue photos.|Kədərli hekayənə əmioğlun manqal şəkli istəyərək cavab verdi.
Telefonuna bakmıyordun. Bildirim de gelmiyordu zaten.|You weren't checking your phone. Nobody was messaging anyway.|Telefona baxmırdın. Onsuz da heç kim yazmırdı.
Yan hesaptan yazacağın yorumu kendi adınla gönderdin.|Your anonymous comment goes out under your real name.|Anonim şərhini öz adından göndərdin.
Bir videoyu anlamak için yorumlara girdin. Herkes senden daha kayıp.|You check comments for context. Everyone's even more lost.|Videonu anlamaq üçün şərhlərə girdin. Hamı səndən betər çaşıb.
“Bu kim?” diye sordun. Adam senin mesajını beğendi.|You ask who that is. That person likes your message.|“Bu kimdir?” soruşdun. Həmin adam mesajını bəyəndi.
Havalı bir alıntı paylaştın. Sözü yazan kişi yoruma itiraz etti.|You share a wise quote. Its author disputes it.|Havalı sitat paylaşdın. Müəllifi şərhdə etiraz etdi.
Story atmak için çıktığın gezide telefonun evde kaldı.|You go out for story content and leave your phone home.|Hekayə üçün gəzməyə çıxdın, telefon evdə qaldı.
Birini sessize almayı düşünürken o seni takipten çıktı.|While considering muting them, they unfollow you.|Onu səssizə almağı düşünərkən o səni izləmədən çıxdı.
Arkadaşının gönderdiği videoyu açtın. Metroya da açmış oldun.|Your friend's video plays for the entire metro carriage.|Dostunun videosunu bütün metro vaqonuna açdın.
Çok güvendiğin bilgiye kaynak soruldu. Kaynak kuzeninin story'si.|Your trusted source turns out to be your cousin's story.|Etibarlı mənbən əmioğlunun hekayəsi imiş.
Sosyal medyayı bırakma kararını beş ayrı platformda duyurdun.|You announce quitting social media on five different platforms.|Sosial şəbəkədən getdiyini beş platformada elan etdin.
Birinin profilinde o kadar eskilere indin ki dekorasyon değişti.|You've browsed so far back their house decor has changed.|Profilin elə keçmişinə endin ki, evin dekoru dəyişdi.
Yorumunu sildin ama birisi ekran görüntüsünü cevap olarak attı.|You delete the comment. Someone replies with its screenshot.|Şərhini sildin, biri ekran görüntüsünü cavab göndərdi.
“Bu benim son paylaşımım” dedikten sonra güzel bir fotoğraf buldun.|You announce your final post, then find a really good photo.|Son paylaşımını elan etdin, sonra əla foto tapdın.
Bir internet şakasını gerçek sanıp bütün gruba açıklama yaptın.|You mistake a joke for news and brief the entire group.|İnternet zarafatını xəbər sanıb bütün qrupa izah verdin.
Yakın arkadaş listene yanlış kişiyi ekledin. Çok yakın oldunuz.|You add the wrong close friend. Now they know everything.|Səhv adamı yaxın dostlara əlavə etdin. İndi hər şeyi bilir.
Derdini yazdığın gönderi değil, anlamsız yorumun viral oldu.|Your meaningful post flops; your nonsense comment goes viral.|Dərdli paylaşımın yox, mənasız şərhin viral oldu.
Videodaki gülme efekti bitince kendi gülüşün tek başına kaldı.|The laugh track ends. Your laugh keeps going alone.|Videonun gülüş effekti bitdi. Sənin gülüşün tək qaldı.
Biri “link bırak” dedi. Sen de ne sattığını yeni öğrendin.|Someone asks for the link. You discover you're selling something.|Link istədilər. Sən də nə satdığını indi öyrəndin.
Yorumlarda kavga ettiğin kişi ertesi gün iş görüşmende karşında.|Yesterday's comment-section opponent is today's job interviewer.|Dünən şərhlərdə dalaşdığın adam bu gün müsahibəni aparır.
İnternette seni çok iyi tanıyan biri adını yanlış yazıyor.|Someone who knows you so well online gets your name wrong.|İnternetdə səni əla tanıyan biri adını səhv yazır.
Filtre kapanınca görüntülü konuşmada ışığı suçluyorsun.|The filter drops. You blame the lighting.|Filtr söndü. Günahı işığa atırsan.
Eski gönderine dönen bildirim seni kendi fikirlerinden utandırdı.|An old-post notification introduces you to your past opinions.|Köhnə paylaşım bildirişi səni keçmiş fikirlərindən utandırdı.
Biri sana beş paragraflık mesaj attı. Sen sadece emojiyi beğendin.|They write five paragraphs. You react to the emoji.|Sənə beş abzas yazdılar. Sən emojini bəyəndin.
Gruba yazdığın mesajı kimlerin okuduğunu kontrol ederken kendinle yüzleştin.|Checking who read your message becomes an uncomfortable self-reflection.|Mesajı kimin oxuduğunu yoxlamaq özünlə üzləşməyə çevrildi.
Bir gönderiyi “kendim için” paylaştın, belirli birinin görmesini bekliyorsun.|Your post is for yourself, pending one specific viewer.|Paylaşım özün üçündür, amma konkret bir baxış gözləyirsən.
Arkadaşın seni videoya çekmiş. Sen arka planda hayatla savaşıyorsun.|Your friend films you battling life in the background.|Dostun çəkərkən sən arxa planda həyatla döyüşürsən.
Otomatik altyazı söylediğin şeyi aile krizine çevirdi.|Automatic captions turn your words into a family crisis.|Avtomatik altyazı sözlərini ailə böhranına çevirdi.
“Telefona çok bakıyorum” videosunu izlerken ikinci saatin doldu.|Two hours into videos about spending less time on your phone.|Telefonu az işlətmək videolarında ikinci saatın bitdi.
Birine yanlışlıkla takip isteği yolladın. O da bekletiyor.|Your accidental follow request is deliberately left pending.|Səhvən göndərdiyin izləmə istəyini bilərəkdən gözlədirlər.
Gizemli görünmek için paylaşım yapmadın. Kimse fark etmedi.|You stop posting to seem mysterious. Nobody notices.|Sirli görünmək üçün paylaşmadın. Heç kim fərq etmədi.
Mesajı görmediğini söyleyecektin. O sırada story'sine baktın.|You were about to claim you missed the text, then view their story.|Mesajı görmədiyini deyəcəkdin, həmin an hekayəsinə baxdın.
Kendi gönderine başka hesaptan destek verirken hesap değiştirmeyi unuttun.|You praise your post without switching to your other account.|Paylaşımını tərifləyəndə başqa hesaba keçməyi unutdun.
Bir uygulama yaşını tahmin etti. Telefonu yere koydun.|An app estimates your age. You put the phone down.|Tətbiq yaşını təxmin etdi. Telefonu yerə qoydun.
Sana özel sandığın motivasyon mesajı toplu gönderi çıktı.|Your personal pep talk turns out to be a broadcast message.|Sənə xüsusi dəstək mesajı kütləvi göndəriş imiş.
Kısa cevap verdin diye tartışma çıktı. Uzun açıklamaya da “uzatma” dediler.|Short answers start a fight. Your explanation gets called too long.|Qısa cavab mübahisə yaratdı. İzahına da “Uzatma” dedilər.
Paylaşımı sildin ama aileden biri çoktan çıktı almış.|You delete the post. A relative has already printed it.|Paylaşımı sildin, qohumun artıq çap edib.
Ciddi bir konuyu anlatırken telefonun yüzüne komik filtre taktı.|Your phone adds a silly face during a serious explanation.|Ciddi danışarkən telefon üzünə gülməli filtr taxdı.
Arkadaşının “bunu izle” diye attığı video senin ona dün attığın.|Your must-watch recommendation is the video you sent them yesterday.|Dostunun göndərdiyi mütləq bax videosunu dünən sən göndərmişdin.
Bir emojiyle bitirdiğin sohbet üç kişinin analizine konu oldu.|Your single emoji becomes the subject of three people's analysis.|Bir emojin üç nəfərin təhlil mövzusuna çevrildi.
Takipten çıktığın kişi sana “Nasılsın?” yazdı. Zamanlama kusursuz.|They text how are you right after you unfollow them.|İzləmədən çıxdığın adam dərhal “Necəsən?” yazdı.
Arkadaşın “Fotoğraf doğal olsun” dedi. On yedinci merdiveni tırmanıyorsunuz.|They want a candid photo. You're on take seventeen.|Təbii foto istəyirlər. Artıq on yeddinci cəhddəsiniz.
İnternetteki kişilik testinde kendi burcunu bile tutturamadın.|The personality quiz can't even identify your own star sign.|Şəxsiyyət testində öz bürcünü də tapa bilmədin.
Sildiğin uygulamaya tarayıcıdan girerek iradeni koruyorsun.|You honor quitting the app by using its website.|Sildiyin tətbiqə brauzerdən girib iradəni qoruyursan.
Anonim soru kutusunda kendine soru sordun. Cevaplarken heyecanlandın.|You ask yourself an anonymous question and get excited answering.|Anonim qutuda özünə sual verdin. Cavablayanda həyəcanlandın.
Her şeyi bildiğin tartışma bitti. Şimdi hiçbir şey hatırlamıyorsun.|The argument you knew everything about ends. Your memory vanishes.|Hər şeyi bildiyin mübahisə bitdi. İndi heç nə xatırlamırsan.
`.trim().split('\n'),
  gaming: `
“Son el” dediğin oyunda güneş ekranına yansımaya başladı.|Sunrise hits your screen during your last game.|Son oyunun zamanı günəş ekranına vurmağa başladı.
Takımı tek başına taşıdın. En çok konuşan sonuncu oldu.|You carry the team. The loudest teammate finishes last.|Komandanı daşıdın. Ən çox danışan axırıncı oldu.
Arkadaşının “Rahat kazanırız” dediği maçta rakip ısınma yapıyor.|Your easy-win opponents are merely warming up.|Asan udacağınız rəqib hələ isinmə edir.
Oyunun en kritik anında annen tam adınla seslendi.|Mum uses your full name at the game's crucial moment.|Oyunun ən vacib anında anan tam adınla səsləndi.
İnternet gitmedi. Sadece senin kazanacağın anda düşündü.|Your connection pauses to reflect exactly when you could win.|İnternet məhz udacağın anda düşünmək üçün dayandı.
Takıma taktik verdin, ilk sen elendin.|You give tactical advice and get eliminated first.|Komandaya taktika verdin, ilk sən çıxdın.
Nadir eşya sandığını açtın. Aynısından üçüncüsü çıktı.|The rare loot box gives you your third identical item.|Nadir sandıqdan eyni əşyanın üçüncüsü çıxdı.
Yeni başlayan arkadaşın bütün kuralları yanlış bilerek seni yendi.|Your beginner friend beats you while misunderstanding every rule.|Yeni başlayan dostun bütün qaydaları səhv bilib səni uddu.
Gizli gizli oynuyordun. Kazanırken zafer çığlığı attın.|Your secret gaming session ends with a victory scream.|Gizli oynayırdın. Udanda zəfər qışqırığı atdın.
Oyuna girmek için güncelledin. Şimdi oyun içi güncelleme istiyor.|You update to launch. It asks for another update inside.|Oyunu açmaq üçün yenilədin. İçəridə yenə yeniləmə istəyir.
Arkadaşın “Sesim geliyor mu?” diye bağırırken bütün mahalle duyuyor.|Your friend shouts can you hear me to the whole neighborhood.|Dostun “Səsim gəlir?” deyə bütün məhəlləyə qışqırır.
Bütün kaynaklarını biriktirdin. Yanlış karaktere harcadın.|You save every resource and spend it on the wrong character.|Bütün resursları yığıb səhv personaja xərclədin.
Tek canla kaçıyorsun. Takım arkadaşın kapıyı kapattı.|Escaping on one health; your teammate shuts the door.|Bir canla qaçırsan. Komanda yoldaşın qapını bağladı.
Okeyde taş bekliyorsun. Beklediğin taş başından beri elinde.|Your missing Okey tile has been on your rack all along.|Okeydə gözlədiyin daş əvvəldən əlindədir.
“Ben bu oyunu bıraktım” dediğin gün yeni kostüm çıktı.|The day you quit, a new skin drops.|Oyunu buraxdığın gün yeni görünüş çıxdı.
Rakiple kavga ettin. Sonraki maç aynı takımdasınız.|You argue with an opponent. Next match you're teammates.|Rəqiblə dalaşdın. Növbəti oyunda eyni komandadasınız.
Arkadaşın kuralları anlatmayı oyunu kazandıktan sonra bitirdi.|Your friend finishes explaining the rules after winning.|Dostun qaydaların izahını udandan sonra bitirdi.
Kurtarmaya koştuğun kişi sen gelene kadar oyundan çıkmış.|The teammate you're rescuing logs off before you arrive.|Xilasına qaçdığın yoldaş sən çatmamış oyundan çıxdı.
Oyunu zor modda bitirdin. Başarı rozeti internete bağlıymış.|You beat hard mode. The achievement needed an internet connection.|Çətin rejimi bitirdin. Nailiyyət üçün internet lazımmış.
Mikrofonu açık unuttun. Rakibe değil kendine kızdığını herkes öğrendi.|Your open mic reveals all that anger was aimed at yourself.|Açıq mikrofon hamıya özünə hirsləndiyini eşitdirdi.
Gerçekte çok sakin olan arkadaşın sıralamalı maça girdi.|Your peaceful friend enters a ranked match.|Sakit dostun reytinq oyununa girdi.
Zafer ekranında bağlantın koptu. İstatistiklerde yenilgi yazıyor.|Disconnected at victory. Your stats say defeat.|Zəfər ekranında əlaqə kəsildi. Statistikada məğlubiyyət yazılır.
İyi oynayan yabancıyı ekledin. Seninle oynamayı kabul etmedi.|You add the skilled stranger. They decline playing again.|Yaxşı oyunçunu əlavə etdin. Səninlə oynamaq istəmədi.
Arkadaşın “Ben destek oynarım” dedi. Bütün ödülleri topladı.|Your support player collects every reward for themselves.|Dəstək oynayan dostun bütün mükafatları özünə topladı.
Oyunda para biriktirme disiplinin gerçek hayatta hiç yok.|Your in-game saving discipline doesn't exist in real life.|Oyunda qənaət intizamın gerçək həyatda yoxdur.
Gizlilik görevinde yanlış tuşla kornaya bastın.|You sound the horn during a stealth mission.|Gizli tapşırıqda səhv düymə ilə siqnal verdin.
Yenilginin sebebini anlatırken kendi tekrarın ekranda açıldı.|Explaining the loss as the replay shows your mistake.|Məğlubiyyəti izah edərkən təkrarda sənin səhvin açıldı.
Yeni oyun aldın ama yine eski oyunun lobisindesin.|You buy a new game and return to the old lobby.|Yeni oyun aldın, yenə köhnə oyunun otağındasan.
Arkadaşın senden yardım istedi. Sen de gizlice rehber açtın.|They ask for help. You secretly open the walkthrough.|Səndən kömək istədilər. Gizlicə keçid təlimatını açdın.
Tam mola verecekken takım seni ilk kez övdü.|You're about to leave. Your team finally praises you.|Çıxacaqdın. Komanda səni ilk dəfə təriflədi.
Oyundaki evini dekore ettin. Kendi odanda yere basılmıyor.|Your game house is immaculate. Your actual room is impassable.|Oyundakı evin səliqəlidir. Öz otağında yerimək olmur.
Turnuvaya ciddi hazırlanmıştın. Rakibin kullanıcı adı “patates”.|You train seriously. Your opponent's name is potato.|Ciddi hazırlaşmısan. Rəqibin adı kartofdur.
UNO'da tek kartın kaldı. Rengi söylemeyi bile kutlayarak yaptın.|One UNO card left. Even naming a color feels victorious.|UNO-da bir kartın qalıb. Rəng deməyi də qeyd edirsən.
Herkes çok iyi kartlarını saklamış. Sen oyunu bitirdim sanıyordun.|Everyone saved their best cards. You thought you'd finished.|Hamı yaxşı kartlarını saxlayıb. Sən bitirdiyini düşünürdün.
Takım arkadaşın “Beni izle” dedi. İzlenmeyecek bir şey yaptı.|Your teammate says watch this, then makes it unwatchable.|Yoldaşın “Bax” deyib baxılmayacaq bir şey etdi.
Goygoy'da çok güldüğün kartı oynadın. Masada çıt yok.|Your hilarious Goygoy pick meets total silence.|Goygoy-da gülməli kartını oynadın. Masada səs yoxdur.
Bir saattir savaştığın bölümün öğretici kısmındaymışsın.|An hour into the struggle, you're still in the tutorial.|Bir saatdır əziyyət çəkirsən. Hələ təlim hissəsindəsən.
Sana “Oyunu sil” diyen kişi seni gruba yeniden davet etti.|The friend who said uninstall invites you back.|“Oyunu sil” deyən dostun səni yenə qrupa çağırdı.
Düşmanı buldum sandın. Aynada kendine saldırdın.|You find the enemy and attack your own reflection.|Düşməni tapdığını sanıb güzgüdə özünə hücum etdin.
Kazanmak için değil eğlenmek için girdin. Şimdi puan hesabı yapıyorsun.|You join for fun. Now you're calculating ranking points.|Əylənmək üçün girdin. İndi reytinq balı hesablayırsan.
Oyunda kaçırdığın tek yan görev en iyi ödülü veriyormuş.|Your one skipped side quest had the best reward.|Buraxdığın tək əlavə tapşırıq ən yaxşı mükafatı verirmiş.
En zor düşmanı yendin. İkinci sağlık çubuğu açıldı.|You beat the hardest enemy. A second health bar appears.|Ən çətin düşməni yendin. İkinci can zolağı açıldı.
Kaydı almayı unuttun. Hayatının en iyi hamlesi buydu.|Your greatest play happens when you forget to record.|Ən yaxşı hərəkətini yazmağı unutdun.
Arkadaşın senin hesabında deneme yaparken sıralaman eriyor.|Your friend experiments on your account. Your rank evaporates.|Dostun hesabında təcrübə edir. Reytinqin əriyir.
Sadece günlük ödülü alacaktın. Akşam yemeğini kaçırdın.|You log in for the daily reward and miss dinner.|Gündəlik mükafata girdin, axşam yeməyini qaçırdın.
Birlikte oynayalım diye aldığın oyunu arkadaşın iade etmiş.|Your co-op partner refunds the game you bought together.|Birgə oynamaq üçün aldığınız oyunu dostun qaytarıb.
Oyundaki diplomasi görüşmesinde gerçek hayattaki borcun gündeme geldi.|Your real debt comes up during in-game diplomacy.|Oyundakı diplomatiyada gerçək borcun müzakirəyə çıxdı.
“Lag var” diyecektin. Bütün takım senin ekranını izliyor.|You consider blaming lag. Everyone's watching your screen.|Donmanı günahlandıracaqdın. Hamı ekranını izləyir.
Okey masasının en sessiz oyuncusu elini açtı. Herkes hesap makinesi arıyor.|The quiet Okey player finishes. Everyone reaches for a calculator.|Okeydə sakit oyunçu əlini açdı. Hamı kalkulyator axtarır.
Rövanş istedin. İlk maçın tesadüf olmadığını anladın.|You demand a rematch. The first loss wasn't a fluke.|Əvəz oyunu istədin. İlk məğlubiyyət təsadüf deyilmiş.
`.trim().split('\n'),
  awkward: `
Yan masanın doğum günü şarkısına katıldın. Doğum günü değilmiş.|You join the next table's birthday song. Wrong occasion.|Qonşu masanın ad günü mahnısına qoşuldun. Ad günü deyilmiş.
Sana el sallıyor sandığın kişiye koştun. Arkandaki köpeği çağırıyormuş.|You run toward their wave. They were calling the dog behind you.|Əl yelləyənə qaçdın. Arxandakı iti çağırırmış.
Kendinden emin yanlış kapıyı çaldın. İçeridekiler seni bekliyormuş gibi.|You knock confidently on the wrong door. They seem to expect you.|Səhv qapını əminliklə döydün. Sanki səni gözləyirdilər.
Konuşurken tükürüğün karşıya gitti. İkiniz de görmediniz sayılıyor.|You accidentally spit mid-sentence. Both agree not to notice.|Danışanda tüpürcəyin qarşıya getdi. İkiniz də görməmiş sayılırsınız.
Birinin adını unuttun. Üçüncü seneniz birlikte çalışmakla geçiyor.|You forget the name of a three-year colleague.|Üç ildir işlədiyin adamın adını unutdun.
“Karnım tok” dedin. Karnın mikrofonsuz itiraz etti.|You say you're full. Your stomach loudly disagrees.|Tox olduğunu dedin. Qarnın ucadan etiraz etdi.
Kendine söylenirken arkanı döndün. Arka sıra dinliyormuş.|Muttering to yourself, you discover an attentive audience behind you.|Öz-özünə danışarkən arxada dinləyici kəşf etdin.
“Size de” cevabını garsonun “Afiyet olsun”una değil başka sorusuna verdin.|Your automatic you too lands on the wrong waiter question.|Avtomatik “Sizə də” cavabın ofisiantın səhv sualına düşdü.
Birine kapıyı tuttun. Mesafe yüzünden koşmak zorunda kaldı.|You hold the door from so far away they must run.|Qapını elə uzaqdan saxladın ki, adam qaçmalı oldu.
Vedalaştığın kişiyle otoparka kadar aynı yönde yürüyorsun.|Your dramatic goodbye continues into the same parking lot.|Vidalaşdığın adamla dayanacağa qədər eyni yoldasan.
Telefonunun feneri açıkken gizlice birini izlediğini sanıyorsun.|You think you're discreet. Your phone torch is on.|Gizli baxdığını düşünürsən. Telefonun fənəri açıqdır.
Gülüşünü bastırdıkça daha şüpheli sesler çıkarıyorsun.|Suppressing laughter produces increasingly suspicious noises.|Gülüşü saxladıqca daha şübhəli səslər çıxarırsan.
Ciddi bir özür sırasında yanlış kişinin adını söyledin.|You use the wrong name during a serious apology.|Ciddi üzr istəyərkən səhv ad dedin.
Birinin omzuna dokundun. Tanıdığın insan iki masa ileride.|You tap a shoulder. Your actual friend is two tables away.|Bir çiyinə toxundun. Dostun iki masa irəlidədir.
Asansörde yalnızsın sandın. Aynadaki kişi ayna değilmiş.|You think you're alone in the lift. That's not a mirror.|Liftdə təksən sandın. Qarşındakı güzgü deyilmiş.
Anlamadığın cümleye güldün. Karşı taraf kötü haber veriyormuş.|You laugh at a sentence you missed. It was bad news.|Eşitmədiyin cümləyə güldün. Pis xəbər imiş.
Ayakkabının sesini kesmek için yürüyüşünü değiştirdin. Artık herkes bakıyor.|Fixing your squeaky walk makes you even more noticeable.|Ayaqqabı səsini kəsmək üçün yerişini dəyişdin. Hamı baxır.
Sohbete katkı diye söylediğin şey zaten on dakika önce konuşulmuş.|Your contribution repeats what everyone discussed ten minutes ago.|Söhbətə əlavən on dəqiqə əvvəl danışılan şey imiş.
İsmini duyup “Efendim?” dedin. Aynı isimli kedi çağrılıyormuş.|You answer your name. They were calling their cat.|Adını eşidib cavab verdin. Pişiklərini çağırırmışlar.
El sıkışmak için uzandın, karşı taraf yumruk uzattı. Koreografi başladı.|Handshake meets fist bump. An improvised dance follows.|Əl uzatdın, qarşı tərəf yumruq uzatdı. Rəqs başladı.
Toplu taşımada uyandın. Başın yabancının omzunda kira sözleşmesi yapmış.|You wake up renting space on a stranger's shoulder.|Nəqliyyatda oyandın. Başın yad çiyində kirayə qalıb.
Kalabalıkta düşmedin, düşmemek için yaptıkların daha çok izlendi.|You don't fall. Your recovery is far more entertaining.|Yıxılmadın. Yıxılmamaq üçün etdiklərin daha çox izləndi.
Bir fotoğraftaki kişiyi kendine benzettin. Herkes sessiz kaldı.|You point out a resemblance. Everyone goes quiet.|Birinə oxşadığını dedin. Hamı susdu.
Birine “Hamile misiniz?” dememeyi son anda başardın, devamını toparlayamıyorsun.|You avoid the pregnancy question but can't rescue the conversation.|Hamiləlik sualını vermədin, amma söhbəti xilas edə bilmirsən.
Kahveni havalı sipariş ettin. Barista ne dediğini sana soruyor.|You order fancy coffee. The barista asks you to explain it.|Havalı qəhvə sifariş etdin. Barista səndən izah istəyir.
Sıra sana geldi. Bütün konuşma provan beyninden silindi.|Your turn arrives. Every rehearsed sentence disappears.|Növbən çatdı. Məşq etdiyin bütün cümlələr silindi.
Yabancı dilde üç kelime biliyorsun. İkisi karşındaki kişinin adı.|You know three foreign words. Two are their name.|Xarici dildə üç söz bilirsən. İkisi qarşıdakının adıdır.
Sessiz odada sandalyeni çektin. Herkesin düşüncesini okuyabiliyorsun.|Your chair makes a noise. You can read everyone's thoughts.|Stulun səs çıxardı. Hamının fikrini oxuya bilirsən.
Yanlış arabaya bindin. Şoför senden adres bekliyor.|You get into the wrong car. The driver awaits directions.|Səhv maşına mindin. Sürücü ünvan gözləyir.
Birini tanımış gibi konuştun. O da seni çıkaramıyor ama devam ediyor.|You both pretend to recognize each other and keep talking.|İkiniz də bir-birinizi tanımadan söhbəti davam etdirirsiniz.
Kalabalıkta esprini duyurmak için üç kere tekrar ettin. Değmedi.|You repeat the joke three times. It wasn't worth it.|Zarafatını üç dəfə təkrarladın. Dəyməzmiş.
Ceketini çıkarınca yanlışlıkla bütün masanın örtüsünü sürükledin.|Taking off your jacket nearly takes the tablecloth with it.|Gödəkçəni çıxaranda masa örtüsünü də dartdın.
İnsanlara yol gösterirken aslında sen de aynı yeri arıyorsun.|You're giving directions to the place you're also searching for.|Özün də axtardığın yerə yol göstərirsən.
“Dün seni gördüm” dediler. Dün izinliydin, evde değildin.|Someone saw you yesterday. You were supposedly home on leave.|Dünən səni görüblər. Guya evdə məzuniyyətdə idin.
Kulaklığın bağlı değilmiş. Duygusal şarkına bütün otobüs ortak oldu.|Your headphones disconnected. The bus shares your breakup playlist.|Qulaqlıq bağlı deyilmiş. Bütün avtobus ayrılıq mahnını dinlədi.
Market kasasında ürün senin değil ama sen savunuyorsun.|You defend a purchase at checkout. It's not even yours.|Kassada özünə aid olmayan məhsulu müdafiə edirsən.
Çocuğun sorusuna cevap veremedin. Annesi de senden umutluydu.|A child stumps you. Their mother expected better too.|Uşağın sualına cavab verə bilmədin. Anası da ümidli idi.
Spor salonunda aleti ters kullanırken biri senden yardım istedi.|Using the gym machine backwards, you get asked for help.|İdman alətini tərs işlədirkən səndən kömək istədilər.
Buluşmada telefonun çaldı. Kendine kurduğun kaçış alarmıymış.|Your date hears the escape alarm you set for yourself.|Görüşdə özünə qurduğun qaçış zəngi səsləndi.
Bir lokmayı ağzına attığın anda bütün masa sana soru sordu.|The entire table asks a question as you take a huge bite.|Ağzına tikə qoyan kimi bütün masa sənə sual verdi.
Alkışın bittiğini fark eden son kişi sensin.|You're the last person to notice the applause has stopped.|Alqışın bitdiyini son anlayan sənsən.
Birinin yeni saçına tepki verirken ne hissettiğin yüzünden okunuyor.|Your reaction to their haircut refuses to stay diplomatic.|Yeni saçına reaksiyan diplomatik qala bilmir.
Herkesle samimi sandın, yanlarına gidince konuşma durdu.|You approach your supposed friends. Conversation stops.|Dost sandıqlarına yaxınlaşdın. Söhbət dayandı.
Fotoğraf çekerken arka plandaki adamın poz verdiğini yeni fark ettin.|The stranger in your photo has been posing the whole time.|Fotodakı yad adamın poz verdiyini indi gördün.
Bir şeyi dinlememiştin. Şimdi “Sen ne diyorsun?” diye soruyorlar.|You weren't listening. Now they want your opinion.|Qulaq asmırdın. İndi fikrini soruşurlar.
“Burası boş mu?” diye sordun. Kendi çantanı gösterdin.|You ask if the seat is taken. It's your own bag.|Yerin boşluğunu soruşdun. Öz çantanı göstərdin.
İçeri geçmek için ittin, çektin, kapının otomatik olduğunu öğrendin.|Push, pull, and finally discover the automatic door.|İtələdin, dartdın, qapının avtomatik olduğunu öyrəndin.
Gizli konuşmak için fısıldadın. Ortam tam o anda sessizleşti.|Your secret whisper coincides with complete silence.|Gizli pıçıldayanda otaq tam sakitləşdi.
Konuyu değiştirmek istedin. Açtığın konu daha kötü çıktı.|You change the subject. The new one is worse.|Mövzunu dəyişdin. Yenisi daha pis çıxdı.
Kendini tanıttın. Karşı taraf “Dün de tanıştık” dedi.|You introduce yourself. They say we met yesterday.|Özünü təqdim etdin. “Dünən də tanış olduq” dedilər.
`.trim().split('\n'),
  work: `
İş ilanı yeni mezun arıyor. Yeni mezundan beş yıl deneyim istiyor.|The graduate job requires five years of graduate experience.|Yeni məzun işində məzundan beş il təcrübə istəyirlər.
Patron “Biz bir aileyiz” dedi. Mesai ücreti konuşuyordunuz.|The boss calls you family during the overtime-pay discussion.|Əlavə maaş söhbətində müdir sənə ailə dedi.
Toplantıyı bitirmek için soru sordun. Yeni toplantı açıldı.|Your closing question creates a whole new meeting.|İclası bitirmək üçün sual verdin. Yeni iclas açıldı.
Maildeki “küçük düzeltme” ekinde on iki dosya var.|The tiny revision email contains twelve attachments.|Balaca düzəliş məktubunda on iki əlavə fayl var.
İzin gününde “Bir bakıp çıkarım” diyerek iş grubunu açtın.|You check the work chat on leave for just a second.|İstirahətdə iş qrupuna bir saniyəlik baxdın.
Yeni işe başlayan kişi senden fazla maaş alıyor, eğitimi sana verildi.|You train the new hire who earns more than you.|Səndən çox qazanan yeni işçini sən öyrədirsən.
Çok çalıştığın fark edildi. Ödül olarak daha çok iş geldi.|Your hard work is noticed and rewarded with more work.|Zəhmətin görüldü. Mükafat kimi daha çox iş verildi.
“Mailimi gördünüz mü?” diye arayan kişinin maili şimdi geldi.|The caller checking their email sent it just now.|Məktubunu soruşan adam onu elə indi göndərdi.
Müşterinin “Size güveniyorum” dediği işte her renge itirazı var.|Your trusting client objects to every single color.|Sənə güvənən müştəri bütün rənglərə etiraz edir.
Çalışıyor gibi görünmek için açtığın dosya güncellenmeye başladı.|Your looking-busy file starts installing updates.|Məşğul görünmək üçün açdığın fayl yenilənməyə başladı.
İş arkadaşın “Bir dakikan var mı?” dedi. Öğle arası bitti.|Your colleague's quick question consumes your entire lunch break.|İş yoldaşının bir dəqiqəlik sualı nahar fasiləni bitirdi.
Toplantıda bulduğun çözümü patron kendi cümlesiyle keşfetti.|The boss independently discovers the solution you just gave.|Müdir sənin həllini öz cümlələri ilə yenidən kəşf etdi.
İstifa mektubunu yazarken maaş bildirimi geldi.|Your salary arrives halfway through the resignation letter.|İstefa məktubunun ortasında maaşın gəldi.
Mülakatta güçlü yönlerini sordular. Şu an aklına gelmiyor.|Your strengths vanish when the interviewer asks for them.|Müsahibədə güclü tərəflərin soruşuldu. Hamısı yadından çıxdı.
“Ben hallettim” dediğin işin dosyası boş açıldı.|The file for the job you finished opens completely blank.|Bitirdiyini dediyin işin faylı boş açıldı.
Müdürün yaptığı şakaya güldün. İkinci şakayı da sana anlatıyor.|Your laugh earns you the boss's second joke.|Gülüşün müdirin ikinci zarafatını da sənə qazandırdı.
Mesai bitimine iki dakika kala “Çok acil değil ama…” mesajı geldi.|Two minutes before leaving: a not-urgent-but message.|Çıxmağa iki dəqiqə qalmış təcili deyil amma mesajı gəldi.
İş yerinde sessizsin diye her sırrı sana emanet ediyorlar.|Your quietness makes you the office's secret storage.|Sakitliyin səni ofisin sirr anbarına çevirib.
Bilgisayarını yenilediler. Şifrelerin eski bilgisayarda kaldı.|New computer arrives. Your passwords remain on the old one.|Yeni kompüter gəldi. Şifrələrin köhnəsində qaldı.
Stajyerken patron sandığın kişi yazıcıya senden yardım istiyor.|The person you thought was boss needs your printer help.|Müdir sandığın adam printer üçün səndən kömək istəyir.
İş ararken “esnek çalışma” istedin. İş her saate esniyor.|You wanted flexible hours. Work stretches into every hour.|Çevik iş istədin. İş bütün saatlara uzanır.
Yaptığın işi anlatmak için toplantıya çağrıldın. İşini yapacak vaktin kalmadı.|Meetings about your work leave no time to do it.|İşini izah edən iclaslar işləməyə vaxt qoymadı.
Maaş beklentini söyledin. Odadaki herkes su içti.|You name your salary expectation. Everyone takes a drink.|Maaş gözləntini dedin. Otaqdakılar su içdi.
“Son hâli” dosyasının sonundaki sayıyı artık sayamıyorsun.|You lose count of the numbers after final version.|Son versiyanın sonundakı rəqəmləri artıq saya bilmirsən.
Yemek kartın bitti ama ay seninle aynı fikirde değil.|Your meal allowance ends. The month disagrees.|Yemək kartın bitdi. Ay səninlə razı deyil.
Ekip gezisine katılmak istemedin. Katılım zorunluymuş.|The optional team outing turns out to be compulsory.|İxtiyari komanda gəzintisi məcburi imiş.
Zor müşteriyi sana yönlendirdiler çünkü “iletişimin iyi”.|Your communication skills earn you the impossible client.|Ünsiyyət bacarığın sənə ən çətin müştərini qazandırdı.
Bir işi otomatikleştirdin. Şimdi otomasyonu her gün elle düzeltiyorsun.|You automate a task and manually fix it every day.|İşi avtomatlaşdırdın, hər gün əl ilə düzəldirsən.
“Yeni fikir bekliyoruz” dediler. İlk fikrine “Biz öyle yapmıyoruz” dediler.|They want fresh ideas, just not how you do things.|Yeni fikir istəyirlər, amma sənin dediyin kimi yox.
Öğle yemeğinde işle ilgili konuşmayalım dedin. Konuşacak şey kalmadı.|You ban work talk at lunch. Nobody has anything left.|Naharda iş söhbətini qadağan etdin. Danışmağa mövzu qalmadı.
Patron izindeyken çok hızlı biten işler patron dönünce yavaşladı.|Work mysteriously slows down when the boss returns from leave.|Müdir məzuniyyətdən qayıdanda işlər müəmmalı şəkildə yavaşladı.
Başvurduğun şirket seni reddetti, aynı ilanı tekrar paylaştı.|The company rejects you and reposts the same vacancy.|Şirkət səni rədd edib eyni elanı yenə paylaşdı.
Kahve almaya gittin. Yokluğunda bütün görevler dağıtılmış, hepsi sana.|You fetch coffee. Every task assigned in your absence is yours.|Qəhvəyə getdin. Yoxluğunda bütün işlər sənə bölünüb.
Müşteri tasarımı beğendi. Sadece bütünü değişse olacakmış.|The client likes the design. Just change absolutely everything.|Müştəri dizaynı bəyəndi. Sadəcə hamısı dəyişsə yaxşıdır.
İş bilgisayarın dondu. İlk kez seninle aynı tempoda.|Your work computer freezes. Finally, it matches your pace.|İş kompüterin dondu. Nəhayət sənin tempindədir.
Mülakatta boş zaman hobini anlattın. İş tanımına eklendi.|Your interview hobby gets added to the job description.|Müsahibədə dediyin hobbi iş öhdəliyinə əlavə edildi.
Ekip arkadaşın “Mailde seni de ekledim” dedi. Tartışma üç haftalık.|You're added to an email argument already three weeks old.|Səni üç həftəlik məktub mübahisəsinə əlavə etdilər.
Yeni sistem işleri kolaylaştıracakmış. Eski sisteme dönüş eğitimi başladı.|The new system simplifies work. Training to revert starts now.|Yeni sistem işi asanlaşdıracaqdı. Köhnəyə dönüş təlimi başladı.
“Bugün erken çıkarım” diye düşündün. Yazıcı bunu duydu.|You plan to leave early. The printer hears you.|Tez çıxmağı düşündün. Printer səni eşitdi.
İşi bitirdin ama işin bitmesi için onay bekliyorsun.|The work is done, pending permission to call it done.|İş bitib, bitmiş sayılması üçün icazə gözləyirsən.
Sunum sırasında ekran paylaşımında iş arama sekmen göründü.|Your job-search tab appears during the presentation screen share.|Təqdimat paylaşımında iş axtarışı səhifən göründü.
Dertleştiğin iş arkadaşın insan kaynaklarına geçti.|Your workplace confidant transfers to human resources.|İşdə dərdləşdiyin adam insan resurslarına keçdi.
Patron “Beş dakika sonra görüşelim” dedi. Bütün kariyerini düşündün.|The boss wants a quick chat. You review your entire career.|Müdir beş dəqiqəyə görüşək dedi. Bütün karyeranı düşündün.
Günlük toplantıda dün yaptığını açıklamak için bugünü harcıyorsun.|Today's work is explaining yesterday's work at the daily meeting.|Bugünkü işin dünənki işi gündəlik iclasda izah etməkdir.
İşin teslim tarihi öne çekildi. Başlangıç tarihi henüz gelmedi.|The deadline moves forward before the start date arrives.|Başlama tarixi gəlməmiş təhvil tarixi qabağa çəkildi.
Ofiste herkes izinde. Bitkileri sulamak için sen çağrıldın.|Everyone is on leave. You get called in to water the plants.|Ofisdə hamı məzuniyyətdədir. Bitkiləri sulamağa səni çağırdılar.
“Tatilde rahatsız etmiyoruz” mesajından sonra üç arama geldi.|Three calls follow the message promising not to disturb your holiday.|Tətildə narahat etmərik mesajından sonra üç zəng gəldi.
Deneme süren bitti. Seni denemeye devam ediyorlar.|Your probation ends. They keep testing you anyway.|Sınaq müddətin bitdi. Səni sınamağa davam edirlər.
Ekibin başarısı kutlanıyor. Sen kutlama sunumunu hazırlıyorsun.|The team celebrates success. You're preparing the celebration slides.|Komanda uğuru qeyd edir. Sən təbrik slaydlarını hazırlayırsan.
İş yerinden gelen meyve tabağıyla motivasyonunun tamir edilmesi bekleniyor.|An office fruit platter is supposed to repair your motivation.|Ofisin meyvə boşqabı motivasiyanı bərpa etməlidir.
`.trim().split('\n'),
  money: `
Maaş yattı bildirimi geldi. Otomatik ödemeler senden önce sevindi.|Payday arrives. Your direct debits celebrate first.|Maaş gəldi. Avtomatik ödənişlər səndən əvvəl sevindi.
İndirim kuponunu kullanmak için ihtiyacın olmayan üç şey aldın.|You buy three unnecessary things to use a discount code.|Endirim kodu üçün üç lazımsız şey aldın.
“Bu ay para biriktireceğim” dediğin gün arkadaşın evleniyor.|You plan to save this month. Your friend announces a wedding.|Qənaət edəcəyin ay dostun toy edir.
Ücretsiz kargo için eklediğin ürün kargodan pahalı çıktı.|Your free-shipping filler costs more than the shipping.|Pulsuz çatdırılma üçün aldığın şey çatdırılmadan bahadır.
Cüzdanın boş ama sadakat kartlarınla küçük bir banka açabilirsin.|You're broke but could open a bank with your loyalty cards.|Pulsuzsan, amma endirim kartlarınla bank aça bilərsən.
Fiyat sormaya girdin. Çıkışa kadar satıcıyla göz teması kurmuyorsun.|You ask the price, then avoid eye contact all the way out.|Qiyməti soruşdun, çıxana qədər satıcıya baxmırsan.
Bankanın sana güveni senden fazla. Kredi limitin artmış.|Your bank has more faith in you. Your credit limit rises.|Bank sənə özündən çox inanır. Kredit limitin artıb.
“Ufak ufak birikiyor” dediğin borçlar gerçekten birikmiş.|Those tiny debts really have added up.|Xırda-xırda yığılan borclar həqiqətən yığılıb.
Sana borçlu arkadaşın tatil fotoğraflarını yeni telefonundan gönderiyor.|Your debtor friend sends holiday photos from a brand-new phone.|Sənə borclu dostun tətil şəkillərini yeni telefonundan göndərir.
Ay başında zengindin. Şu an çorbanın yanında ekmek sınırsız mı bakıyorsun.|Payday royalty now checks whether soup includes unlimited bread.|Aybaşı varlı idin. İndi şorbanın çörək limitini yoxlayırsan.
Kendine yatırım yaptın. Taksitleri sana yatırım yapmaya başladı.|You invest in yourself. The installments take an interest in you.|Özünə yatırım etdin. Taksitlər səninlə maraqlanmağa başladı.
“En ucuzu olsun” dedin. Satıcı yüzüne bakıp zaten onu çıkarmış.|You ask for the cheapest. The seller already guessed.|Ən ucuzunu istədin. Satıcı artıq onu çıxarıbmış.
Arkadaşına IBAN attın. Numaran değişmiş gibi davranıyor.|You send your bank details. Your friend acts like you changed numbers.|Hesab nömrəni göndərdin. Dostun səni tanımırmış kimi davranır.
Zam haberine sevindin. Market çalışanı etiket tabancasıyla yanından geçti.|You celebrate a raise. The shelf repricer walks past.|Maaş artımına sevindin. Yanından qiymət dəyişən işçi keçdi.
İkinci el eşyanı sattın. Alıcı senden zengin görünmedi.|You sell secondhand stuff. The buyer doesn't look richer than you.|İkinci əl əşyanı satdın. Alıcı səndən varlı görünmədi.
Ucuz diye uzağa gittin. Dönüş yoluna paran kalmadı.|You travel for a bargain and can't afford the return.|Ucuzluğa uzağa getdin. Qayıtmağa pul qalmadı.
Menüde fiyat yazmıyor. Su içerken bile geriliyorsun.|The menu has no prices. Even water feels risky.|Menyuda qiymət yoxdur. Su içmək də risklidir.
Herkes kampanyadan yararlandı. Sen kampanya bitince haberdar oldun.|Everyone gets the deal. You find out after it ends.|Hamı kampaniyadan yararlandı. Sən bitəndə xəbər tutdun.
Bütçe uygulaman tasarruf önerisi olarak kendini silmeni tavsiye ediyor.|Your budgeting app's best savings tip is uninstalling itself.|Büdcə tətbiqi qənaət üçün özünü silməyi tövsiyə edir.
Ucuza aldığın ürünün yedek parçası üründen pahalı.|The replacement part costs more than your bargain purchase.|Ucuz məhsulunun ehtiyat hissəsi özündən bahadır.
“Bir kereden bir şey olmaz” harcamalarının aylık toplamını gördün.|You total the month's just-this-once purchases.|Ayın bir dəfədən heç nə olmaz xərclərini topladın.
Parayı nerede harcadığını buldun. Her yerde harcamışsın.|You find where your money went: absolutely everywhere.|Pulun hara getdiyini tapdın: hər yerə gedib.
Arkadaşın yatırımını anlatıyor. Soru sorunca konuyu değiştiriyor.|Your friend pitches an investment, then dodges your questions.|Dostun investisiyanı izah edir, sualda mövzunu dəyişir.
Taksit bitince rahatlayacaktın. Eşyanın ömrü de bitmiş.|The installments end just as the item stops working.|Taksitlər bitəndə əşyanın da ömrü bitdi.
Çok iyi pazarlık yaptın. Satıcı seni çıkarken alkışladı.|You negotiate fiercely. The seller applauds as you leave.|Əla bazarlıq etdin. Satıcı çıxanda səni alqışladı.
Küçük bozuklukları sayarak büyük kararlar vermeye çalışıyorsun.|Making major life decisions while counting minor coins.|Xırda pulları sayaraq böyük həyat qərarları verirsən.
Dolabındaki etiketi duran kıyafet senden daha iyi yatırım yapmış.|Your unworn clothes have appreciated more wisely than you.|Etiketli geyimin səndən yaxşı yatırım edib.
Aboneliği iptal ettin. Zaten ödediğin yıllık paketmiş.|You cancel a subscription. It was prepaid for the year.|Abunəliyi ləğv etdin. İllik pulunu ödəmisənmiş.
Borç isteyeceğin kişiye önce “Nasılsın?” yazıp cevap bekliyorsun.|Your loan request waits behind a suspicious how are you?|Borc istəyəcəyin adama əvvəl “Necəsən?” yazıb gözləyirsən.
Kira ilanında “samimi yaşam alanı” yazıyor. Yatağın yanında ocak var.|The cozy apartment listing puts the stove beside the bed.|Səmimi mənzil elanında soba yatağın yanındadır.
Sepetine indirim gelmiş. Sepetin toplamı geçen haftadan yüksek.|Your cart gets a discount yet costs more than last week.|Səbətinə endirim gəlib, qiyməti keçən həftədən çoxdur.
Paraya değil deneyime önem veriyorsun. Özellikle ücretsiz deneyime.|You value experiences over money. Especially free experiences.|Pula yox, təcrübəyə üstünlük verirsən. Xüsusilə pulsuzuna.
Ev arkadaşın “Masrafları yarı yarıya” dedi. O evde hiç kalmıyor.|Your absent roommate has strong opinions on splitting bills.|Evdə qalmayan yoldaşın hesabların bölünməsində çox qətidir.
İade yapmaya gittin, üstüne fark verip başka bir şey aldın.|You go for a refund and pay extra for something else.|Qaytarmağa getdin, üstünə pul verib başqa şey aldın.
Bedava denemeyi iptal etmeyi hatırladın. Kartın hatırlamadı.|You remember cancelling the free trial. Your bank card disagrees.|Sınağı ləğv etdiyini xatırlayırsan. Bank kartın razı deyil.
Yanlışlıkla pahalı bir ürünü beğendin. Satıcı paketlemeye başladı.|You admire something expensive. The seller starts wrapping it.|Bahalı şeyi bəyəndin. Satıcı bükməyə başladı.
Arkadaşın zengin olmuş. Sana “Para her şey değil” anlatıyor.|Your friend gets rich and explains money isn't everything.|Dostun varlanıb sənə pulun hər şey olmadığını izah edir.
Bir kahve parası diye başlayan harcamalar ev kirasına yaklaştı.|Just-a-coffee purchases approach the size of your rent.|Bir qəhvəlik xərclər kirayə puluna yaxınlaşıb.
Hesap öderken uygulama sadakat puanı verdi. Sadakatin sonu görünmüyor.|You pay and earn loyalty points. Loyalty seems endless.|Ödənişdə sədaqət balı qazandın. Sədaqətin sonu görünmür.
Arkadaşın “Çok uygun buldum” dediği tatilin rakamını söyledi.|Your friend's budget holiday comes with an unbelievable price.|Dostun münasib tətilinin qiymətini dedi. İnanılmazdır.
Paranı çekmek için ATM'ye gittin. ATM de para bekliyor.|You visit the ATM. It's waiting for money too.|Bankomata pul çəkməyə getdin. O da pul gözləyir.
“Sadece bakacağım” dediğin mağazanın poşetini saklayarak eve giriyorsun.|You sneak home with bags from your just-looking trip.|Ancaq baxacağın mağazanın torbasını gizlədib evə girirsən.
Ortak hediye alındı. Senin payın hediyeyi hiç görmeden kesildi.|Your share of a group gift is charged before you see it.|Ortaq hədiyyəni görməmiş payını tutdular.
Kendi doğum gününde hesabı sana bıraktılar. Sürpriz buymuş.|Your birthday surprise is paying the entire bill.|Ad gününün sürprizi bütün hesabı ödəmək imiş.
Sana gelen promosyonun yarısı işlem ücretine gitti.|Half your bonus disappears into transaction fees.|Bonusunun yarısı əməliyyat haqqına getdi.
İnternette zengin görünüyorsun. Kargonun kapıda ödeme olduğunu unuttun.|You look rich online. Your parcel is cash on delivery.|İnternetdə varlısan. Bağlamanın qapıda ödənişini unutdun.
Acil durum paranı acil canın tatlı çekince kullandın.|Your emergency fund meets an emergency dessert craving.|Təcili ehtiyat pulunu təcili şirniyyat istəyinə xərclədin.
Kuponu arkadaşına önerdin. Sadece yeni üyelereymiş, sen kullanamıyorsun.|Your friend uses your referral discount. You're not eligible.|Dostun tövsiyə etdiyin endirimdən istifadə edir. Sən edə bilmirsən.
Zengin akraba “Hepiniz benim misafirimsiniz” deyince menü büyüdü.|Your rich relative offers to pay. The menu suddenly expands.|Varlı qohum qonaqlıq verəndə menyu birdən böyüdü.
Ayın sonunu getirdin. Takvimde hâlâ on gün var.|You reach the end of your month. The calendar has ten days left.|Ayını bitirdin. Təqvimdə hələ on gün var.
`.trim().split('\n'),
  everyday: `
Dolmuşta şoföre para uzattın. Arka sıranın muhasebecisi oldun.|You pass a fare forward and become the minibus accountant.|Marşrutda pulu uzatdın, arxa sıranın mühasibi oldun.
Berbere “Az al” dedin. Adam geçmişini siliyor.|You ask for a trim. The barber erases your past.|Bərbərə az kəs dedin. Adam keçmişini silir.
Otobüsün boş koltuğuna yürüdün. Çanta senden hızlı oturdu.|You approach the empty bus seat. A bag gets there first.|Boş avtobus yerinə getdin. Çanta səndən tez oturdu.
Vapurda havalı görünmeye çalışırken martı simidini aldı.|Trying to look cool on the ferry, you lose your simit to a gull.|Bərədə havalı görünəndə qağayı simitini apardı.
Navigasyon “Hedefe ulaştınız” dedi. Karşında duvar var.|Navigation announces arrival. You're facing a wall.|Naviqasiya çatdığını dedi. Qarşında divar var.
Sadece su içecektin. Dolabın önünde peynir kesiyorsun.|You only wanted water. Now you're slicing cheese by the fridge.|Ancaq su içəcəkdin. İndi soyuducunun yanında pendir kəsirsən.
Düğüne sadece yemek için gittin. Masanı dansa kaldırdılar.|You attend for the food. Your entire table is sent dancing.|Toya yeməyə getdin. Bütün masanı rəqsə qaldırdılar.
Pazarda “Başka isteğin?” sorusuna hayatındaki sorunlarla cevap veresin geliyor.|The market seller asks anything else. Your life has a list.|Satıcının başqa nə sualına həyatının siyahısını vermək istəyirsən.
Çok acıktın ama sipariş durumunda aşçı hâlâ düşünceli görünüyor.|You're starving. Your order status suggests the chef is still thinking.|Acından ölürsən. Sifarişdə aşpaz hələ düşünür.
Kargocu aradı. Sen evdesin, o başka bir hayatın kapısında.|The courier calls from the doorway of somebody else's life.|Kuryer zəng etdi. Sən evdəsən, o başqa həyatın qapısındadır.
Spor yapmaya çıktın. Yolun üzerindeki börekçi de yeni açılmış.|You start exercising. The pastry shop opens right on your route.|İdmana çıxdın. Yolundakı piroq dükanı təzə açılıb.
Çorbayı üfledin. Yine de acele edip dilini yaktın.|You blow on the soup and burn your tongue anyway.|Şorbanı üfürdün, yenə tələsib dilini yandırdın.
Bir şeyi tamir etmeye başladın. Artık iki şey bozuk.|You start fixing one thing. Now two things are broken.|Bir şeyi düzəltməyə başladın. İndi ikisi xarabdır.
Evden çıkmadan tuvalete gittin. Otobüse binince vücudun fikir değiştirdi.|You use the bathroom before leaving. Your body revises on the bus.|Çıxmamış tualetə getdin. Avtobusda bədənin fikrini dəyişdi.
Kahvaltıya çağırıldın. Sofrada akşam planı tartışılmaya başlandı.|Breakfast begins with an argument about dinner plans.|Səhər yeməyi axşam planının mübahisəsi ilə başladı.
Çamaşır makinesi son bir dakikayı senden daha uzun yaşıyor.|The washer experiences its final minute in a different time zone.|Paltaryuyan son dəqiqəni başqa zaman qurşağında yaşayır.
Kuaför “Beğendin mi?” diye sordu. Yüzün diplomasi bilmiyor.|The stylist asks if you like it. Your face fails diplomacy.|Bərbər bəyənib-bəyənmədiyini soruşdu. Üzün diplomatiya bilmir.
Balkona çıktın. Bütün komşular aynı anda hayatına dâhil oldu.|You step onto the balcony. Every neighbor joins your life.|Balkona çıxdın. Bütün qonşular həyatına qoşuldu.
Sahilde sakin oturuyorsun. Bir futbol topu seni oyuna aldı.|A stray football recruits you from your peaceful beach seat.|Sahildə sakit oturarkən top səni oyuna qatdı.
“Erken yatacağım” dedin. Tavandaki lekeyi araştırmaya başladın.|You plan an early night and investigate a ceiling stain.|Tez yatacaqdın, tavandakı ləkəni araşdırmağa başladın.
Market listeni evde unuttun. Evin bütün listesini aldın.|You forget the shopping list and buy the entire house instead.|Siyahını unutdun, əvəzində bütün evi aldın.
Takside sohbet açıldı. Şoför seni kendi oğluyla kıyaslıyor.|Your taxi chat becomes a comparison with the driver's son.|Taksi söhbəti səni sürücünün oğlu ilə müqayisəyə çevirdi.
Asansör bozukken aldığın karpuz kişisel bir karara dönüştü.|The broken lift turns your watermelon into a life decision.|Xarab lift aldığın qarpızı həyat qərarına çevirdi.
Yanında kitap taşıdığın gün bütün yol telefonla geçti.|You carry a book and spend the entire journey on your phone.|Kitab götürdüyün gün bütün yol telefona baxdın.
Diyet yemeğini hazırladın. Komşu elinde sıcak börekle geldi.|Your diet meal is ready. The neighbor arrives with hot pastries.|Pəhriz yeməyin hazırdır. Qonşu isti piroqla gəldi.
Çaycı “Her zamankinden mi?” dedi. Buraya bağımlı olduğunu öğrendin.|The tea seller knows your usual. You discover your dependency.|Çayçı adət etdiyini soruşdu. Asılılığını kəşf etdin.
Önünden kaçtığın yağmur gidip oturduğun kafenin içine damlıyor.|You escape the rain into a café with a leaking roof.|Yağışdan kafeyə qaçdın, tavan damır.
Bir günlüğüne sağlıklı beslendin. Aynadan sonuç bekliyorsun.|One healthy eating day and you're demanding mirror results.|Bir gün sağlam yedin. Güzgüdən nəticə gözləyirsən.
Anahtarını kaybettim diye paniklerken kapıyı elindeki anahtarla açtın.|You panic over lost keys while unlocking the door with them.|Açarı itirdin deyə qorxanda əlindəki açarla qapını açdın.
Uyumak için koyduğun sakin ses kaydı kuş kavgasına döndü.|Your calming sleep sounds turn into a bird argument.|Yuxu üçün sakit səs yazısı quş davasına çevrildi.
Kendi yemeğinin fotoğrafını çekene kadar herkes tatlıya geçti.|While photographing dinner, everyone else reaches dessert.|Yeməyinin şəklini çəkənədək hamı şirniyyata keçdi.
Sabah erken kalktın. Günü kullanmayıp kalktığınla kaldın.|You wake early and accomplish nothing but waking early.|Tez durdun. Günün yeganə nailiyyəti tez durmaq oldu.
Apartman grubunda “İsim vermiyorum” diye senin katını tarif ediyorlar.|The building chat avoids names while describing your exact floor.|Bina qrupu ad çəkmədən sənin mərtəbəni təsvir edir.
Açık büfede doydun. Gözünün istediği bölüm henüz başlamadı.|You're full at the buffet. Your eyes haven't started yet.|Bufetdə doydun. Gözünün istədiyi hissə hələ başlamayıb.
Yeni ayakkabının seni şık değil topal yaptığını fark ettin.|Your new shoes make you limp rather than look stylish.|Yeni ayaqqabı səni şıq yox, axsaq etdi.
Büyük temizlik için aldığın malzemelerin tozunu alıyorsun.|You're dusting the cleaning supplies you never used.|İşlətmədiyin təmizlik ləvazimatlarının tozunu alırsan.
Telefonu başka odada unuttun. Evde kendinle tanıştın.|You leave your phone elsewhere and meet yourself at home.|Telefon başqa otaqda qaldı. Evdə özünlə tanış oldun.
Sıra beklerken önündeki kişi bütün akrabalarının işlemini yapıyor.|The person ahead handles paperwork for their entire family.|Növbədəki adam bütün qohumlarının sənədlərini həll edir.
Elinde kahveyle koşmuyorsun. Kahve seninle bağımsız hareket ediyor.|You run with coffee. The coffee declares independence.|Qəhvə ilə qaçırsan. Qəhvə müstəqillik elan edir.
Valizi hafif hazırladın. Dönüşte valizin kendi valizi var.|You pack light. On return your suitcase needs its own suitcase.|Yüngül yığışdın. Qayıdanda çamadanının öz çamadanı var.
Otobüste ineceğin durağı kaçırdın, yeni bir semti keşfediyorsun.|You miss your stop and begin exploring a new district.|Dayanacağı keçdin, yeni məhəllə kəşf edirsən.
Yemek yaparken tarife baktın. Tarif sana güvenmiyor gibi.|You consult the recipe. It seems worried about you.|Yemək bişirərkən reseptə baxdın. Sənə güvənmir kimi görünür.
Mis gibi kahve kokusu aldın. Elindekinin döküldüğünü fark ettin.|Lovely coffee aroma. It's your spilled coffee.|Əla qəhvə qoxusudur. Sənin qəhvən tökülübmüş.
Bir sandviç hazırlamaya girdin. Mutfak olay yerine döndü.|You make a sandwich. The kitchen becomes a crime scene.|Sendviç hazırladın. Mətbəx hadisə yerinə çevrildi.
Parkta biraz oturdun. Pantolonun artık belediyenin renginde.|You sit in the park. Your trousers now match municipal paint.|Parkda oturdun. Şalvarın indi bələdiyyənin rəngindədir.
Yastığı çevirdin, pencereyi açtın. Sivrisinek seni buldu.|Pillow flipped, window open. A mosquito finds you.|Yastığı çevirdin, pəncərəni açdın. Ağcaqanad səni tapdı.
Gece mutfağa sessiz girdin. Bir kaşık bütün çekmeceyi peşine taktı.|Sneaking into the kitchen, one spoon brings the whole drawer.|Mətbəxə gizli girdin. Bir qaşıq bütün siyirməni ardınca apardı.
Her şeyi planladığın tatilde güzel olan tek şey plansız gündü.|The best day of your planned holiday was the unplanned one.|Planlı tətilinin ən gözəl günü plansız gün oldu.
Temiz havaya çıktın. Komşu hemen mangalı yaktı.|You go out for fresh air. The neighbor fires up the barbecue.|Təmiz havaya çıxdın. Qonşu dərhal manqalı yandırdı.
Bugün sakin kalmaya karar verdin. Kapı zili takılı kaldı.|You choose a peaceful day. The doorbell gets stuck.|Sakit gün seçdin. Qapı zəngi ilişib qaldı.
`.trim().split('\n'),
}
