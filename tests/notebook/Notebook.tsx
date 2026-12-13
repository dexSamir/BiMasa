import {useLayoutEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Bookmark, BookOpen, ChevronRight, Info, List, Moon, Sun} from 'lucide-react'
import '../../apps/web/public/tokens.css'
import '../../apps/web/src/fonts.css'
import {Button, Excerpt, Indicator, SearchField, Sheet, Statistics, Timestamp} from '../../apps/web/src/ui/Reading'
import {labels, languages, notes, type Language} from './copy'
import mark from '../../apps/web/public/art/mark.svg'
import art from './tea.svg'
import './notebook.css'

type Entry = typeof notes[number]

function Notebook() {
  const [lang,setLang] = useState<Language>('tr')
  const [dark,setDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches)
  const [saved,setSaved] = useState([notes[0].date, notes[3].date])
  const [onlySaved,setOnlySaved] = useState(false)
  const [query,setQuery] = useState('')
  const [panel,setPanel] = useState<Entry | 'index' | 'info'>()
  const list = useRef<HTMLDivElement>(null)
  const t = (key:keyof typeof labels) => labels[key][lang]
  const locale = {tr:'tr-TR', az:'az-AZ', en:'en-GB'}[lang]
  const day = new Intl.DateTimeFormat(locale, {day:'numeric', month:'short'})
  const normal = (input:string) => input.trim().toLocaleLowerCase(lang)
  const visible = notes.filter(note => (!onlySaved || saved.includes(note.date)) &&
    normal([note.title[lang], note.body[lang], note.quote?.[lang]].join(' ')).includes(normal(query)))
  useLayoutEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    document.title = 'BiMasa · ' + labels.heading[lang] + ' ' + labels.italic[lang]
  },[lang,dark])
  useLayoutEffect(() => { list.current?.scrollTo(0,0) },[query,onlySaved])
  function toggle(date:string) {
    setSaved(values => values.includes(date) ? values.filter(item => item !== date) : [...values,date])
  }
  function excerpt(entry:Entry) {
    return <>
      <p>{entry.body[lang]}</p>
      {entry.quote && <Excerpt source={t('quote')}>{entry.quote[lang]}</Excerpt>}
    </>
  }
  function bookmark(entry:Entry) {
    const active = saved.includes(entry.date)
    return <Button tone="icon" aria-pressed={active} aria-label={t('mark') + ' · ' + entry.title[lang]}
      onClick={() => {
        if (onlySaved && active && !panel) list.current?.focus({preventScroll:true})
        toggle(entry.date)
      }}>
      <Bookmark size={19} fill={active ? 'currentColor' : 'none'} aria-hidden="true"/>
    </Button>
  }
  const stats = <Statistics items={[{name:t('notes'),value:notes.length},{name:t('marked'),value:saved.length}]}/>
  return <>
    <header className="journal-bar">
      <strong><img src={mark} alt="" width="32" height="32"/>BiMasa</strong>
      <nav aria-label={t('sections')}>
        <Button aria-pressed={!onlySaved} onClick={() => setOnlySaved(false)}><BookOpen size={17}/>{t('all')}</Button>
        <Button aria-pressed={onlySaved} onClick={() => setOnlySaved(true)}><Bookmark size={17}/>{t('saved')}</Button>
      </nav>
      <div className="preferences">
        <select aria-label={t('language')} value={lang} onChange={event=>setLang(event.target.value as Language)}>
          {languages.map(code=><option key={code} value={code}>{code.toUpperCase()}</option>)}
        </select>
        <Button tone="icon" aria-label={t(dark?'light':'dark')} onClick={()=>setDark(!dark)}>{dark?<Sun size={20}/>:<Moon size={20}/>}</Button>
      </div>
    </header>
    <main>
      <aside className="cover">
        <img src={art} width="440" height="300" alt=""/>
        <div>
          <h1>{t('heading')} <em>{t('italic')}</em></h1>
          <p>{t('sub')}</p>
          {stats}
        </div>
        <Button className="about" onClick={()=>setPanel('info')}><Info size={16}/>{t('offline')}</Button>
      </aside>
      <section className="paper" aria-label={t(onlySaved?'saved':'all')}>
        <div className="tools">
          <SearchField label={t('search')} value={query} onChange={setQuery}/>
          <Button tone="primary" aria-haspopup="dialog" onClick={()=>setPanel('index')}><List size={18}/>{t('index')}</Button>
        </div>
        <div className="pages" ref={list} role="region" tabIndex={0} aria-label={t('matches')}>
          {visible.map(entry => <article key={entry.date}>
            <header>
              <Indicator symbol={entry.symbol} label={entry.title[lang]}/>
              <span>{day.format(new Date(entry.date))}</span>
              <Timestamp date={new Date(entry.date)} locale={locale}/>
              {bookmark(entry)}
            </header>
            <h2><button onClick={()=>setPanel(entry)} aria-haspopup="dialog">{entry.title[lang]}<ChevronRight size={18}/></button></h2>
            {excerpt(entry)}
          </article>)}
          {!visible.length && <div className="empty">
            <p role="status">{t('empty')}</p>
            <Button tone="primary" onClick={()=>{setOnlySaved(false);setQuery('');list.current?.focus()}}>{t('clear')}</Button>
          </div>}
        </div>
      </section>
    </main>
    {panel && <Sheet key={typeof panel==='string'?panel:panel.date}
      title={typeof panel==='string'?t(panel):panel.title[lang]} closeLabel={t('close')}
      drawer={panel==='index'} onClose={()=>setPanel(undefined)}>
      {panel==='index' ? notes.map(note=><Button className="index-row" key={note.date} onClick={()=>setPanel(note)}>
        <Indicator symbol={note.symbol} label={note.title[lang]}/>{note.title[lang]}<ChevronRight size={16}/>
      </Button>) : panel==='info' ? <>{stats}<p>{t('about')}</p></> : <>
        <div className="meta">{day.format(new Date(panel.date))}<Timestamp date={new Date(panel.date)} locale={locale}/>{bookmark(panel)}</div>
        {excerpt(panel)}
      </>}
    </Sheet>}
  </>
}

createRoot(document.getElementById('root')!).render(<Notebook/>)
