import {useState} from 'react'
import {TabletopSuit} from '../../../apps/web/src/ui/TabletopSuit'
import {Check, Circle, Eraser, Pencil, Square, Timer, Undo2} from 'lucide-react'
import {Button, Choices, Face, Notice, games, names, table, tea} from './cast'

function Seat({id}:{id:number}) {
  return <div className="seat"><Face id={id} size={44}/>{names[id]}{id===2 && ' (sen)'}</div>
}

const colors=['#923d2b','#1e5775','#8d530b','#254c39']
const suitLabels=['Nar','Yelken','Limon','Zeytin']
const motifs=['✿','☾','✧','❧']
function Card({value,suit}:{value:number; suit:number}) {
  return <span className="playing-card" style={{color:colors[suit]}}>
    {value}<b><TabletopSuit suit={suit} label={suitLabels[suit]}/></b><i>{value}</i>
  </span>
}
function Tile({value,suit}:{value:number; suit:number}) {
  return <span className="tile" style={{color:colors[suit]}}>{value}<i>{motifs[suit]}</i></span>
}

export function Felt({tiles=false}:{tiles?:boolean}) {
  return <section className="felt">
    <div className="line"><h1>{tiles?'Okey':'Renk'}</h1><span>3. el · Sıra Ege’de</span></div>
    <div className="board">
      <Seat id={0}/><Seat id={1}/><Seat id={3}/>
      <div className="piles">
        {tiles ? <><div><Tile value={6} suit={2}/>Gösterge</div><div><Tile value={12} suit={1}/>Son taş</div></>
          : <><div><span className="playing-card reverse">✧</span>Deste</div>
            <div><Card suit={0} value={5}/>Son kart</div></>}
      </div>
      <Seat id={2}/>
    </div>
    {tiles ? <>
      <div className="rack">{[2,3,4,8,8,8,1,9,10,11,5,6,7,12].map((n,i)=>
        <Tile key={i} value={n} suit={[1,1,1,0,1,3,2,3,3,3,0,0,0,2][i]}/>)}</div>
      <div className="line sort"><Button disabled>Seri diz</Button><Button disabled>Çift diz</Button></div></>
      : <div className="fan">{[7,2,4,9,1,8,3].map((n,i)=><div key={n}
        style={{transform:'translateY('+Math.abs(i-3)*6+'px) rotate('+(i-3)*6+'deg)'}}>
        <Card value={n} suit={[0,1,2,3,1,0,2][i]}/></div>)}</div>}
  </section>
}

const stages=['Seçim','Oylama','Tur özeti','Final'] as const
export function Goygoy() {
  const [stage,setStage]=useState<typeof stages[number]>('Seçim')
  const end=stage==='Final'
  return <section className="studio">
    <Choices options={stages} label="Goygoy sahnesi" value={stage} onChange={setStage}/>
    <div className="prompt"><small>Goygoy · {end?'5. tur':'2. tur'}</small>
      <h1>{end?'Defne 9 puanla birinci!':'“Beş dakikaya hazırım” dediğimde…'}</h1></div>
    <div className="memes">{['Hâlâ rüyadayım.','Çayı yeni koydum.','Hangi gün?'].map((text,i)=>
      <div key={text} data-chosen={i===1 && !end}>
        {i===0 ? <Sketch/> : i===1 ? <img src={tea} alt="Çay"/> : <Face id={1} size={120}/>}
        <b>{text}</b>
        <span>{end ? ['Ege · 7','Defne · 9','Can · 5'][i] : stage==='Tur özeti' ? ['1 oy','Defne · 2 oy','0 oy'][i] :
          i===1 && <><Check/>{stage==='Oylama'?'Oy verdiğin kart':'Seçimin'}</>}</span>
      </div>)}</div>
  </section>
}

const drawings=['Çizim','Hikâye','Hikâyeler'] as const
function Sketch() {
  return <svg className="sketch" viewBox="0 0 420 260" role="img" aria-label="Ayda uyuyan kedi">
    <g stroke="#493d34" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="#f2c468">
      <path d="M236 21C82 76 221 263 331 129 321 257 124 287 104 145 96 86 152 15 236 21Z"/>
      <path fill="#d68451" d="M203 155Q203 100 264 113L280 84 290 111 320 100 317 142Q316 170 269 167C230 173 178 167 184 129Q186 113 196 122L203 155Z"/>
      <path fill="none" d="M271 136q6 7 12 0m15 0q6 6 11 0m-24 8 6 4 4-4m-67-23 4 13m12-17 4 11M87 56l-4 25m-10-15 23 5m229-26 4 22m-13-8 23-6"/>
      <path d="m238 52 5 12 13 2-10 8 1 13-11-8-13 6 5-13-9-9 14 1z"/>
    </g>
  </svg>
}
export function Drawing() {
  const [mode,setMode]=useState<typeof drawings[number]>('Çizim')
  return <section className="studio drawing">
    <Choices options={drawings} label="Çizgi Zinciri sahnesi" value={mode} onChange={setMode}/>
    {mode==='Çizim' ? <>
      <div className="line"><h1>Ayda uyuyan kedi</h1><b className="line"><Timer/>00∶42</b></div>
      <div className="pad"><Sketch/></div>
      <div className="art-tools line">
        <div className="line">{[Pencil,Eraser,Circle,Square,Undo2].map((Icon,i)=>
          <Button key={i} disabled tone="icon" aria-label={['Kalem','Silgi','Daire','Kare','Geri al'][i]}><Icon/></Button>)}</div>
        <label>Fırça <input type="range" disabled defaultValue={35}/> 6 px</label>
        <div className="line">{['#493d34','#d68451','#f2c468','#549884','#5184a4'].map(c=>
          <i key={c} style={{background:c}}/>)}</div>
      </div></> :
      <><h1>{mode==='Hikâye'?'Defne’nin hikâyesi':'Hikâyeler'}</h1>
        <div className="memes">{(mode==='Hikâye' ? ['Ayda uyuyan kedi','Çizim','Kedinin yıldızlı yatağı'] :
          ['Ayda uyuyan kedi','Kaybolan demlik','Boş sandalye']).map((text,i)=>
          <div key={text}>{mode==='Hikâye' ? i===1 && <Sketch/> : i===0 ? <Sketch/> : <img src={i===1?tea:table} alt=""/>}
            <b>{text}</b><span>{names[i]} · {mode==='Hikâye'?(i+1)+'. adım':'4 katkı'}</span></div>)}</div></>}
  </section>
}

const waits=['Ayarlar','Bekleme','Yeniden bağlanma'] as const
export function Waiting() {
  const [view,setView]=useState<typeof waits[number]>('Ayarlar')
  const [mode,setMode]=useState('Klasik')
  return <section className="setup studio">
    <Choices label="Masa görünümü" options={waits} value={view} onChange={setView}/>
    <div className="line"><img src={games[0][1]} alt=""/><h1>Çay Molası</h1></div>
    {view==='Ayarlar' ? <>
      <h3>Renk · Oyun biçimi</h3><Choices label="Oyun biçimi" options={['Klasik','Takım']} value={mode} onChange={setMode}/>
      <label className="field">Süre<select disabled><option>30 sn</option></select></label>
      <label className="line"><input type="checkbox" defaultChecked disabled/> Masa sesleri</label></> :
      <><div className="places">{[0,1,2].map(id=><Seat key={id} id={id}/>)}<div className="seat">+<br/>Boş</div></div>
        {view==='Bekleme'? <Notice>3 / 4 kişi · Bir koltuk boş</Notice> :
          <Notice tone="warning">Bağlantı kesildi. Yeniden bağlanılıyor…</Notice>}
        <progress aria-label="Masa durumu" max={4} value={view==='Bekleme'?3:1}/></>}
  </section>
}
