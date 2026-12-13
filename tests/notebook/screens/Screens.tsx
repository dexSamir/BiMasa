import {useLayoutEffect, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Gamepad2, LayoutGrid, Menu, Moon, Sun, User, Users} from 'lucide-react'
import {MotionConfig} from 'motion/react'
import '../../../apps/web/public/tokens.css'
import '../../../apps/web/src/fonts.css'
import {Button, Navigation, Sheet, mark} from './cast'
import {Friends, Lounge} from './Conversation'
import {Results} from './Results'
import {Directory, Profile, Settings} from './Pages'
import {Drawing, Felt, Goygoy, Waiting} from './Tables'
import './screens.css'
import './chat.css'
import './tables.css'

const titles=['Maç sonrası','Arkadaşlar','Sonuçlar','Oyunlar','Masalar','Masa hazırlığı','Renk','Okey','Goygoy','Çizgi Zinciri','Profil','Ayarlar']
const destinations=[3,4,1,10]
const icons=[Gamepad2,LayoutGrid,Users,User]
function Screens() {
  const [dark,theme]=useState(false)
  const [index,select]=useState(0)
  const [drawer,menu]=useState(false)
  const screens=[<Lounge/>,<Friends/>,<Results/>,<Directory/>,<Directory rooms/>,<Waiting/>,<Felt/>,<Felt tiles/>,
    <Goygoy/>,<Drawing/>,<Profile/>,<Settings dark={dark} theme={theme}/>]
  useLayoutEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light'},[dark])
  useLayoutEffect(()=>{
    document.title='BiMasa · Taslak · '+titles[index]
    window.scrollTo(0,0)
  },[index])
  return <MotionConfig reducedMotion="user">
    <header className="mast">
      <div className="line brand"><img src={mark} alt="" width="32"/>BiMasa</div>
      <Navigation label="Ana görünümler">{destinations.map((id,i)=>{
        const Icon=icons[i]
        return <Button key={id} aria-pressed={id===index} onClick={()=>select(id)}><Icon/>{titles[id]}</Button>
      })}</Navigation>
      <Button tone="icon" aria-label={dark?'Açık tema':'Koyu tema'} onClick={()=>theme(!dark)}>{dark?<Sun/>:<Moon/>}</Button>
      <Button className="menu" onClick={()=>menu(true)} aria-haspopup="dialog"><Menu/>Ekranlar</Button>
    </header>
    <div className="proof"><b>{titles[index]}</b>
      <button popoverTarget="about" aria-label="Taslak bilgisi" title="Taslak hakkında">Çevrimdışı taslak · Kurgusal içerik</button>
      <div popover="auto" id="about">Bu dosya çevrimdışı çalışır. Kişiler ve puanlar kurgusaldır. Mesaj gönderilmez, değişiklikler kaydedilmez.</div>
    </div>
    <main key={index} className={index<=1?'full':''}>{screens[index]}</main>
    {drawer && <Sheet title="Ekranlar" closeLabel="Kapat" drawer onClose={()=>menu(false)}>
      <div className="index">{titles.map((title,i)=><Button key={title} aria-pressed={i===index}
        onClick={()=>{select(i);menu(false)}}><i>{String(i+1).padStart(2,'0')}</i>{title}</Button>)}</div>
    </Sheet>}
  </MotionConfig>
}
createRoot(document.getElementById('root')!).render(<Screens/>)
