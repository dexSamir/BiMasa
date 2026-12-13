import {useLayoutEffect, useRef, useState} from 'react'
import {ArrowLeft, ArrowUp, Check, ChevronDown, ChevronUp, Expand, MessageCircle, Minimize2, MoreHorizontal, Palette, Reply, SmilePlus, X} from 'lucide-react'
import {motion} from 'motion/react'
import {Button, Choices, Face, Group, Indicator, QuotedText, SearchField, Sheet, Timestamp, empty, names} from './cast'
import {Score} from './Results'

const palettes = ['Adaçayı', 'Şeftali', 'Çini'] as const
const locales = ['tr-TR','az-AZ','en-US'] as const
const reactions = [['👏','Alkış'],['💛','Kalp'],['😂','Kahkaha'],['🙌','Kutlama'],['🍵','Çay']]
type Line = {who:number; text:string; minute:number; quote?:number; emoji?:number}
const chat:Line[] = [
  {who:1, text:'Son kartı gören oldu mu?', minute:12},
  {who:0, text:'Ben de bir an nerede kaldığını unuttum.', minute:13},
  {who:0, text:'Meğer çay bardağının arkasındaymış!', minute:13, emoji:2},
  {who:2, text:'Bence bu masanın adını Çay Molası koyalım. Her seferinde birimiz çayı unutuyoruz.', minute:14, quote:2},
  {who:3, text:'Anlaştık!', minute:15},
  {who:1, text:'O zaman benden de tarçınlı kurabiye.', minute:16, emoji:1},
  {who:2, text:'İki tane ayır bana.', minute:16},
]
const threads = [
  ['Defne', 'İskelenin oradaki kediyi çizdim.', 'O turuncu olan mı?', 'Evet, bir de kaptan şapkası ekledim.'],
  ['Ege', 'Kitabı buldum!', 'Nerede çıktı?', 'Defterlerin arasında.'],
  ['Can', 'Bu sabah yağmur yağdı.', 'Saksılar şimdi nasıldır?', 'Fesleğenler sonunda canlandı.'],
]
function Quote({line}:{line:Line}) {
  return <QuotedText source={names[line.who]}>{line.text}</QuotedText>
}

function Conversation({direct, back, expanded, expand}: {
  direct?:number; back?:()=>void; expanded?:boolean; expand?:()=>void
}) {
  const [palette,setPalette] = useState<typeof palettes[number]>('Adaçayı')
  const [locale,setLocale] = useState<typeof locales[number]>('tr-TR')
  const [options,setOptions] = useState(false)
  const [reply,setReply] = useState<Line>()
  const [picker,setPicker] = useState<number>()
  const [marks,setMarks] = useState<Record<number,number>>({})
  const scroll = useRef<HTMLDivElement>(null)
  const draft = useRef<HTMLInputElement>(null)
  const last = useRef(true)
  const person = direct === undefined ? undefined : [0,1,3][direct]
  const lines:Line[] = direct === undefined ? chat : threads[direct].slice(1).map((text,i) =>
    ({text, who:i === 1 ? 2 : person!, minute:14+i, quote:i === 1 ? 0 : undefined, emoji:i === 2 ? 1 : undefined}))
  useLayoutEffect(() => {
    const el = scroll.current!
    const bottom = () => { if (last.current) el.scrollTop = el.scrollHeight }
    bottom()
    const observer = new ResizeObserver(bottom)
    observer.observe(el)
    return () => observer.disconnect()
  },[reply,marks,expanded,locale])
  function beginReply(line:Line) {
    setReply(line)
    setPicker(undefined)
    requestAnimationFrame(()=>draft.current?.focus())
  }
  return <section className="conversation" aria-label="Sohbet" data-palette={palette}>
    <header className="line">
      {back && <Button tone="icon" className="back" aria-label="Konuşmalar" onClick={back}><ArrowLeft/></Button>}
      {person === undefined ? <Group ids={[0,1,3]}/> : <Face id={person}/>}
      <div className="grow"><h2>{person === undefined ? 'Masa sohbeti' : names[person]}</h2>
        <small>{person === undefined ? '4 kişi · Çay Molası' : 'Ortak ilgi · Çizim'}</small></div>
      <Button tone="icon" title="Sohbet renkleri ve saat" aria-label="Sohbet renkleri ve saat" onClick={()=>setOptions(true)}><Palette/></Button>
      {expand && <Button tone="icon" aria-label={expanded?'Sonuçları göster':'Sohbeti genişlet'} onClick={expand}>
        {expanded?<Minimize2/>:<Expand/>}</Button>}
    </header>
    <div ref={scroll} className="messages bm-scroll" role="region" aria-label="Örnek mesajlar" tabIndex={0}
      onScroll={e=>{const el=e.currentTarget;last.current=el.scrollHeight-el.scrollTop-el.clientHeight<12}}>
      <div className="date">12 Aralık 2026</div>
      {lines.map((line,i)=>{
        const own=line.who===2
        const first=lines[i-1]?.who!==line.who
        const mark=marks[i]
        return <div key={i} className="message bm-hover-region" data-own={own} data-first={first}>
          {!own && <div className="portrait">{first && <Face id={line.who} size={32}/>}</div>}
          <div className="post">
            <div className="bubble">
              {!own && first && <b>{names[line.who]}</b>}
              {line.quote !== undefined && <Quote line={lines[line.quote]}/>}
              {line.text}
              <span className="stamp"><Timestamp date={new Date(Date.UTC(2026,11,12,18,line.minute))} locale={locale} timeZone="Europe/Istanbul"/></span>
            </div>
            {(line.emoji !== undefined || mark !== undefined) && <div className="reactions">
              {[...new Set([line.emoji,mark])].map(r=>r!==undefined &&
                <motion.span key={r} initial={{opacity:0}} animate={{opacity:1}} transition={{duration:.14}}>
                  <Indicator compact label={reactions[r][1]} symbol={reactions[r][0]}/>
                  {(line.emoji===r?2:0)+(mark===r?1:0)}
                </motion.span>)}
            </div>}
          </div>
          <div className="tools bm-hover-controls">
            <Button className="context" tone="icon" aria-label={names[line.who]+' mesajı için seçenekler'} aria-haspopup="dialog"
              onClick={()=>setPicker(i)}><MoreHorizontal/></Button>
            <Button tone="icon" aria-label={names[line.who]+' mesajını yanıtla'} title="Yanıtla"
              onClick={()=>beginReply(line)}><Reply/></Button>
            <Button tone="icon" aria-label={names[line.who]+' mesajına tepki'} title="Tepki seç" onClick={()=>setPicker(i)}><SmilePlus/></Button>
          </div>
        </div>
      })}
    </div>
    <div className="compose bm-anchored-input">
      {reply && <div className="preview line"><Quote line={reply}/>
        <Button tone="icon" aria-label="Yanıtı kaldır" onClick={()=>{setReply(undefined);draft.current?.focus()}}><X/></Button></div>}
      <div className="line">
        <input ref={draft} aria-label="Yerel taslak" placeholder="Mesaj yaz…" autoComplete="off"/>
        <Button disabled tone="icon" aria-label="Gönderim kapalı"><ArrowUp/></Button>
      </div>
    </div>
    {options && <Sheet title="Sohbet görünümü" closeLabel="Kapat" onClose={()=>setOptions(false)}>
      <div className="swatches">{palettes.map(p=><Button key={p} data-palette={p} aria-pressed={p===palette}
        onClick={()=>setPalette(p)}><i/>{p}{p===palette && <Check/>}</Button>)}</div>
      <h3>Saat biçimi</h3><Choices options={locales} value={locale} label="Saat biçimi" onChange={setLocale}/>
    </Sheet>}
    {picker!==undefined && <Sheet title="Mesaj seçenekleri" closeLabel="Kapat" onClose={()=>setPicker(undefined)}>
      <Quote line={lines[picker]}/>
      <Button onClick={()=>beginReply(lines[picker])}><Reply/>Yanıtla</Button>
      <div className="emoji-picker">{reactions.map(([symbol,label],r)=>
        <Button key={label} aria-label={label} aria-pressed={marks[picker]===r} onClick={()=>{
          const next={...marks}
          if(next[picker]===r) delete next[picker]
          else next[picker]=r
          setMarks(next)
          setPicker(undefined)
        }}>{symbol}</Button>)}</div>
    </Sheet>}
  </section>
}

export function Lounge() {
  const [wide,setWide]=useState(false)
  const [open,setOpen]=useState(false)
  return <div className="split lounge" data-wide={wide}>
    <div className="summary" data-open={open}>
      <Button aria-expanded={open} onClick={()=>setOpen(!open)}><Face id={0} size={34}/>Defne kazandı
        <span>Renk · 84 puan</span>{open?<ChevronUp/>:<ChevronDown/>}</Button>
      <Score index={0}/>
    </div>
    {wide && <div className="mini line"><Face id={0} size={32}/>Defne kazandı · Renk · 84 puan</div>}
    <Conversation expanded={wide} expand={()=>{setWide(!wide);setOpen(false)}}/>
  </div>
}

export function Friends() {
  const [query,search]=useState('')
  const [selected,select]=useState<number>()
  const filtered=threads.map((t,i)=>({t,i})).filter(({t})=>t[0].toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')))
  return <div className="split friends" data-detail={selected!==undefined}>
    <aside><h1>Arkadaşlar</h1><SearchField value={query} label="Konuşmalarda ara" onChange={search}/>
      {filtered.map(({t,i})=><Button key={i} aria-pressed={(selected??0)===i} onClick={()=>select(i)}>
        <Face id={[0,1,3][i]}/><div><b>{t[0]}</b><small>{t[3]}</small></div><MessageCircle/></Button>)}
      {!filtered.length && <div className="empty"><img src={empty} alt=""/>Konuşma bulunamadı.</div>}
    </aside>
    <Conversation key={selected??0} direct={selected??0} back={()=>select(undefined)}/>
  </div>
}
