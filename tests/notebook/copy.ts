// Fictional journal, with no accounts or private content.
export const languages = ['tr', 'az', 'en'] as const
export type Language = typeof languages[number]
type Words = Record<Language, string>
const words = (tr:string, az:string, en:string): Words => ({tr,az,en})
export const labels = {
  heading:words('Masa','Masa','Table'),
  italic:words('defteri','dəftəri','journal'),
  sub:words('Bir fincan çayın yanında, günün küçük ayrıntıları.', 'Bir fincan çayla günün kiçik təfərrüatları.', 'Small observations over a glass of tea.'),
  sections:words('Bölümler','Bölmələr','Sections'),
  all:words('Tüm notlar','Bütün qeydlər','All notes'),
  saved:words('İşaretliler','Seçilmişlər','Bookmarks'),
  info:words('Defter hakkında','Dəftər haqqında','About this journal'),
  offline:words('Çevrimdışı örnek','Oflayn nümunə','Offline example'),
  about:words('Bu örnek yalnızca bu sayfada çalışır. İşaretler sayfa yenilendiğinde sıfırlanır.', 'Bu nümunə yalnız bu səhifədə işləyir. Səhifə yenilənəndə seçimlər sıfırlanır.', 'This example runs only on this page. Bookmarks reset on reload.'),
  search:words('Notlarda ara','Qeydlərdə axtar','Search notes'),
  index:words('Dizin','Mündəricat','Index'),
  language:words('Dil','Dil','Language'),
  light:words('Açık tema','Açıq mövzu','Light theme'),
  dark:words('Koyu tema','Tünd mövzu','Dark theme'),
  close:words('Kapat','Bağla','Close'),
  mark:words('İşaretle','İşarələ','Bookmark'),
  clear:words('Tüm notları göster','Bütün qeydləri göstər','Show all notes'),
  empty:words('Not bulunamadı','Qeyd tapılmadı','No notes found'),
  notes:words('not','qeyd','notes'),
  marked:words('işaretli','seçilmiş','bookmarked'),
  matches:words('Sonuç','Nəticə','Results'),
  quote:words('Defterin kenarından','Dəftərin kənarından','In the margin'),
}
export const notes = [
  {date:'2026-05-23T08:15:00Z', symbol:'🌿', title:words('Nane kokusu','Nanə ətri','Mint on the windowsill'),
    body:words('Pencerenin önündeki nane bu sabah iki yeni yaprak açmış.', 'Pəncərənin önündəki nanə bu səhər iki yeni yarpaq açıb.', 'The mint on the windowsill grew two new leaves this morning.'),
    quote:words('En küçük yaprak en keskin kokanıydı.', 'Ən balaca yarpağın ətri daha güclü idi.', 'The smallest leaf had the strongest scent.')},
  {date:'2026-05-22T14:42:00Z', symbol:'☕', title:words('İkindi çayı','Günorta çayı','Afternoon tea'),
    body:words('Çay bardağı masaya kehribar rengi bir gölge düşürdü.', 'Çay stəkanı masaya kəhrəba rəngli kölgə saldı.', 'The tea glass cast an amber shadow across the table.')},
  {date:'2026-05-21T10:05:00Z', symbol:'✏️', title:words('Kenar çizimleri','Haşiyə rəsmləri','Pencil sketches'),
    body:words('Bir daireyle başladım. Sayfanın kenarı papatyalarla doldu.', 'Bir dairə ilə başladım. Səhifənin kənarı çobanyastığı ilə doldu.', 'I started with a circle. Daisies filled the edge of the page.')},
  {date:'2026-05-20T12:11:00Z', symbol:'🍋', title:words('Limon kabuğu','Limon qabığı','Lemon peel'),
    body:words('Tek parça soyduğum limon kabuğu küçük bir yay gibi kıvrıldı.', 'Bütöv soyduğum limon qabığı kiçik bir yay kimi qıvrıldı.', 'A single strip of lemon peel curled into a tiny spring.')},
  {date:'2026-05-19T15:30:00Z', symbol:'🌧️', title:words('İlk damlalar','İlk damcılar','First drops'),
    body:words('Yağmurun sesini önce metal pencere pervazından duydum.', 'Yağışın səsini əvvəlcə pəncərənin metal çərçivəsindən eşitdim.', 'The rain announced itself on the metal windowsill.')},
  {date:'2026-05-18T07:00:00Z', symbol:'🪶', title:words('Bir tüy','Bir lələk','A feather'),
    body:words('Defterin arasından gri bir tüy çıktı. Hangi gün koyduğumu hatırlamıyorum.', 'Dəftərin arasından boz bir lələk çıxdı. Hansı gün qoyduğumu xatırlamıram.', 'A grey feather slipped out of the journal. I forget when I tucked it there.')},
]
