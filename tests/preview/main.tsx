import '../../apps/web/src/fonts.css'
import '../../apps/web/src/i18n'
import '../../apps/web/src/styles.css'
import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {BrowserRouter} from 'react-router-dom'
import {useTranslation} from 'react-i18next'
import Table from '../../apps/web/src/Table'
import {GameSetup,WaitingRoom} from '../../apps/web/src/Lobby'
import {TeachingPreference} from '../../apps/web/src/teaching-preference'
import type {Command,SessionView} from '../../packages/shared/src'

function Preview(){
 const {t}=useTranslation()
 const [data,setData]=useState<{generation:number;serverNow:number;session:SessionView}>(),[error,setError]=useState(''),[setup,setSetup]=useState(false)
 const [seat,setSeat]=useState(0)
 async function refresh(){const response=await fetch(`/__preview/view?seat=${seat}`);setData(await response.json())}
 useEffect(()=>{void refresh();const timer=setInterval(()=>void refresh(),400);return()=>clearInterval(timer)},[seat])
 const command=async(value:Command)=>{const result=await fetch(`/__preview/command?seat=${seat}`,{method:'POST',body:JSON.stringify(value)});const ack=await result.json();setError(ack.error??'');await refresh();return ack.ok===true}
 const session=data?.session,room=session?.room
 return <><header style={{padding:12,display:'flex',gap:12,flexWrap:'wrap',alignItems:'center',borderBottom:'1px solid var(--border)'}}><strong>BiMasa · Sentetik önizleme</strong><span>Hesap ve gerçek hizmet bağlantısı yok</span>
 {(['okey','renk','goygoy','kelime'] as const).map(game=><button className="quiet-button" key={game} onClick={()=>{setSeat(0);void fetch(`/__preview/setup?game=${game}`).then(refresh)}}>{t(game)}</button>)}
 <button className="quiet-button" onClick={()=>void fetch('/__preview/setup?game=goygoy&stage=final').then(refresh)}>Final gösterimi</button>
 <button className="quiet-button" onClick={()=>void fetch('/__preview/setup?game=renk&stage=ready').then(refresh)}>Hazırlık</button>
 <button className="quiet-button" onClick={()=>setSetup(!setup)}>Parti erişimi</button>
 <select aria-label="Sentetik koltuk" value={seat} onChange={e=>setSeat(Number(e.target.value))}>{room?.players.map((p,i)=><option value={i} key={p.id}>{p.nickname}</option>)}</select><TeachingPreference/></header>
 {error&&<p role="alert">{t(error,{defaultValue:error})}</p>}
 {setup&&<section style={{maxWidth:460,margin:'auto'}}><GameSetup game="kelime" method="private" language="tr" busy={false} onStart={()=>{}}/></section>}
 {session&&room&&(room.status==='ready'||room.status==='waiting'?<WaitingRoom key={room.id} room={room} profile={session.profile} command={command} busy={false}/>:<Table key={`${data.generation}:${seat}`} room={room} player={session.profile} friends={session.friends} requests={session.requests} language="tr" command={command} busy={false} gameplayState={error?'rejected':'idle'} gameplayError={error} clockOffset={session.serverNow-Date.now()} findNew={()=>{}} goHome={()=>{}} openDirect={()=>{}} lobbyTransition={()=>{}} connection="good" rtt={0} mobileTools={null}/>)}
 </>
}
createRoot(document.getElementById('root')!).render(<BrowserRouter><Preview/></BrowserRouter>)
