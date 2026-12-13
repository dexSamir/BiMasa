import {useState} from 'react'
import {Award, BookOpen, Flag, HelpCircle, ShieldBan, Star, WifiOff} from 'lucide-react'
import {Button, Choices, Face, Group, Notice, SearchField, Sheet, Statistics, empty, games, spread, table} from './cast'

export function Directory({rooms=false}:{rooms?:boolean}) {
  const [category,setCategory]=useState('Tümü')
  const [query,setQuery]=useState('')
  const items=games.filter(([name,,type])=> (category==='Tümü'||category===type) &&
    name.toLocaleLowerCase('tr').includes(query.trim().toLocaleLowerCase('tr')))
  return <>
    <div className="welcome">
      <div><h1>{rooms?'Masalar':<>Bir masa,<br/><em>bin hikâye.</em></>}</h1>
        <p>{rooms?'Çay Molası · Pazar akşamı':'Oyun bahane, sohbet şahane.'}</p></div>
      <img src={rooms?table:spread} alt=""/>
    </div>
    <div className="filters line"><Choices label="Kategori" options={['Tümü','Kart','Taş','Parti','Sözcük']} value={category} onChange={setCategory}/>
      <SearchField label="Oyun ara" value={query} onChange={setQuery}/></div>
    {items.length===0 && <div className="empty"><img src={empty} alt=""/>Bu aramada oyun bulunamadı.
      <Button onClick={()=>{setCategory('Tümü');setQuery('')}}>Filtreleri temizle</Button></div>}
    <div className={rooms?'rooms':'catalog'}>{items.map(([name,art,category,seats],i)=>
      <article key={name}>
        <img src={art} alt=""/><div><h2>{name}</h2>
          <small>{rooms?['Çay Molası','Gün Batımı','Bir Fincan','Kâğıt Kuş','Nar Ağacı'][i]:category+' · '+seats+' kişi'}</small></div>
        {rooms && <><Group ids={i%2?[0,2]:[1,2,3]}/><b>{i%2?2:3} / 4</b></>}
      </article>)}</div>
    <footer>BiMasa &nbsp; · &nbsp; Örnek içerik</footer>
  </>
}

const profiles=['Kendi profilim','Ziyaretçi','Düzenleme'] as const
export function Profile(){
  const [mode,setMode]=useState<typeof profiles[number]>(profiles[0])
  return <div className="profile">
    <Choices label="Profil görünümü" options={profiles} value={mode} onChange={setMode}/>
    <div className="banner"><img src={table} alt=""/><Face id={2} size={104}/></div>
    {mode==='Düzenleme' ? <div className="edit">
      <label className="field">Görünen ad<input defaultValue="Deniz"/></label>
      <label className="field">Biyografi<textarea defaultValue="Vapur eskizleri, demli çay ve pazar bulmacaları."/></label>
      <label className="field">Favori oyun<select defaultValue="Okey">{games.map(([g])=><option key={g}>{g}</option>)}</select></label>
      <Button disabled tone="primary">Kaydet</Button>
    </div> : <div className="bio">
      <section>
        <h1>Deniz</h1><small>@deniz.kalem</small>
        <p>Vapur eskizleri, demli çay ve pazar bulmacaları.</p>
        <h3>İlgi alanları</h3><p>İllüstrasyon · Sahaflar · Caz</p>
        <h3>Rozetler</h3>
        <p className="line"><Award/>Usta çizer <Star/>İyi komşu</p>
        {mode==='Ziyaretçi' ? <div className="line"><Button disabled><Flag/>Bildir</Button><Button disabled><ShieldBan/>Engelle</Button></div> :
          <Button tone="primary" onClick={()=>setMode('Düzenleme')}>Profili düzenle</Button>}
      </section>
      <section>
        <div className="favorite line"><img src={games[1][1]} alt=""/><div><small>Favori oyun</small><h2>Okey</h2></div></div>
        <Statistics items={[{name:'maç',value:40},{name:'galibiyet',value:24},{name:'hikâye',value:13}]}/>
        <label>Kazanma oranı · %60<progress value={60} max={100}/></label>
        <h3>Son etkinlikler</h3>
        <p className="line"><BookOpen/>Ayda uyuyan kedi <small>12 Ara</small></p>
        <p className="line"><Star/>Okey · Galibiyet <small>11 Ara</small></p>
      </section>
    </div>}
  </div>
}

export function Settings({dark,theme}:{dark:boolean; theme:(dark:boolean)=>void}) {
  const [dialog,show]=useState('')
  const [state,setState]=useState('Çevrimdışı')
  const [toast,setToast]=useState(false)
  return <section className="settings">
    <h1>Ayarlar</h1>
    <div className="line"><b>Tema</b><Choices label="Tema" options={['Açık','Koyu']} value={dark?'Koyu':'Açık'} onChange={v=>theme(v==='Koyu')}/></div>
    <label className="field">Dil örneği<select><option>Türkçe</option><option>Azərbaycanca</option><option>English</option></select></label>
    <h2>Hesap ve gizlilik</h2>
    <div className="line"><Face id={2}/>Deniz · @deniz.kalem</div>
    <p>Profil ayrıntıları ve istatistiklerin görünürlüğü paylaşım izinlerine bağlıdır.</p>
    <div className="line"><Button onClick={()=>show('Yardım')}><HelpCircle/>Yardım</Button>
      <Button onClick={()=>show('Engelleme')}><ShieldBan/>Engelle</Button>
      <Button onClick={()=>show('Bildirim')}><Flag/>Bildir</Button></div>
    <h2>Bağlantı durumları</h2>
    <Choices label="Durum" options={['Çevrimdışı','Yükleniyor','Hata','404']} value={state} onChange={setState}/>
    <div className="line">
      {state==='Çevrimdışı' && <><WifiOff/><Notice tone="warning">İnternet bağlantısı yok.</Notice></>}
      {state==='Yükleniyor' && <Notice>Yükleniyor… <progress value={48} max={100} aria-label="Yükleme"/></Notice>}
      {state==='Hata' && <Notice tone="error">Sayfa yüklenemedi. Daha sonra tekrar dene.</Notice>}
      {state==='404' && <><img width="94" src={empty} alt=""/><Notice>404 · Aradığın sayfa bulunamadı.</Notice></>}
    </div>
    {toast && <div className="toast line"><Notice tone="success">Önizleme kapatıldı.</Notice><Button onClick={()=>setToast(false)}>Tamam</Button></div>}
    {dialog && <Sheet title={dialog} closeLabel="Kapat" onClose={()=>show('')}>
      <p>{dialog==='Yardım'?'Ekranlar menüsünden bir taslak seç. Bu örnekte hiçbir bilgi kaydedilmez.' :
        dialog==='Engelleme'?'Bu kişiyi engellemek istiyor musun?':'Bu içeriği bildirmek istiyor musun?'}</p>
      <Button onClick={()=>{show('');setToast(true)}}>{dialog==='Yardım'?'Anladım':'Vazgeç'}</Button>
      {dialog!=='Yardım' && <Button tone="primary" disabled>Onayla</Button>}
    </Sheet>}
  </section>
}
