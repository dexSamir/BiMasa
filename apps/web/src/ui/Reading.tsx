import {useId, useMemo, useState, type ButtonHTMLAttributes, type ReactNode} from 'react'
import {Search, X} from 'lucide-react'
import {useNativeModal} from './useNativeModal'
import './reading.css'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {tone?: 'primary' | 'plain' | 'icon'}
export function Button({tone = 'plain', className = '', ...props}: ButtonProps) {
  return <button type="button" className={`bm-button ${className}`} data-tone={tone} {...props}/>
}

export function Navigation({label, className, children}: {label: string; className?: string; children: ReactNode}) {
  return <nav className={className} aria-label={label}>{children}</nav>
}

export function LanguageSelect<T extends string>({label, value, languages, names, onChange}: {
  label: string
  value: T
  languages: readonly T[]
  names: Record<T, string>
  onChange: (value: T) => void
}) {
  return <select aria-label={label} value={value} onChange={event => {
    const choice = languages.find(language => language === event.currentTarget.value)
    if (choice) onChange(choice)
  }}>
    {languages.map(language => <option key={language} lang={language} value={language}>{names[language]}</option>)}
  </select>
}

export function SearchField({label, value, onChange, className = ''}: {
  label: string
  value: string
  onChange: (text: string) => void
  className?: string
}) {
  return <label className={`bm-search ${className}`}><Search size={18} aria-hidden="true"/>
    <input type="search" autoComplete="off" aria-label={label} placeholder={label} value={value}
      onChange={event => onChange(event.target.value)}/>
  </label>
}

const timeFormats = {
  time: {hour:'2-digit', minute:'2-digit'},
  message: {hour:'numeric', minute:'2-digit'},
  day: {day:'numeric', month:'short'},
} as const

export function useTimestampFormat(locale: string, timeZone?: string, format: keyof typeof timeFormats = 'time') {
  return useMemo(() => ({
    short: new Intl.DateTimeFormat(locale, {timeZone, ...timeFormats[format]}),
    full: new Intl.DateTimeFormat(locale, {timeZone, dateStyle:'long', timeStyle:'short'}),
  }), [locale, timeZone, format])
}

export function LocalizedTime({date, format, className = '', children}: {
  date: Date | number
  format: ReturnType<typeof useTimestampFormat>
  className?: string
  children?: ReactNode
}) {
  return <time className={`bm-time ${className}`} dateTime={new Date(date).toISOString()} title={format.full.format(date)}>
    {format.short.format(date)}{children}
  </time>
}

export function Timestamp({date, locale, timeZone}: {date: Date; locale: string; timeZone?: string}) {
  const format = useTimestampFormat(locale, timeZone)
  return <LocalizedTime date={date} format={format}/>
}

export function QuotedText({source, children}: {source?: string; children: ReactNode}) {
  return <blockquote className="bm-quote">
    {source && <strong>{source}</strong>}<span>{children}</span>
  </blockquote>
}

export function Excerpt({source, children}: {source: string; children: ReactNode}) {
  return <figure className="bm-excerpt">
    <figcaption>{source}</figcaption>
    <blockquote>{children}</blockquote>
  </figure>
}

export function Indicator({symbol, label, compact = false}: {symbol: string; label?: string; compact?: boolean}) {
  return <span role={label ? 'img' : undefined} className="bm-indicator" data-compact={compact}
    aria-hidden={label ? undefined : true} aria-label={label} title={label}>{symbol}</span>
}

export function Statistics({items}: {items: {name:string; value:number}[]}) {
  return <dl className="bm-stats">{items.map(({name, value}) =>
    <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
}

export function Sheet({title, closeLabel, onClose, children, drawer = false}: {
  title: string
  closeLabel: string
  onClose: () => void
  children: ReactNode
  drawer?: boolean
}) {
  const ref = useNativeModal()
  const label = useId()
  return <dialog ref={ref} className="bm-sheet" data-drawer={drawer} aria-labelledby={label}
    onCancel={event => { event.stopPropagation(); event.preventDefault(); onClose() }}
    onClick={event => { if (event.target === event.currentTarget) onClose() }}>
    <div>
      <header><h2 id={label}>{title}</h2>
        <Button tone="icon" aria-label={closeLabel} onClick={onClose}><X aria-hidden="true" size={20}/></Button>
      </header>
      <div className="bm-sheet-content bm-scroll">{children}</div>
    </div>
  </dialog>
}

export function Choices<T extends string>({label, options, value, onChange, optionLabel = option => option, className = ''}: {
  label: string
  options: readonly T[]
  value: T
  onChange: (option: T) => void
  optionLabel?: (option: T) => ReactNode
  className?: string
}) {
  return <div role="group" aria-label={label} className={`bm-choices ${className}`}>
    {options.map(option => <Button key={option} aria-pressed={value === option}
      onClick={() => onChange(option)}>{optionLabel(option)}</Button>)}
  </div>
}

export function Notice({children, tone = 'info'}: {
  children: ReactNode
  tone?: 'success' | 'warning' | 'error' | 'info'
}) {
  return <div role={tone === 'error' ? 'alert' : 'status'} data-tone={tone} className="bm-notice">{children}</div>
}

export function Tabs<T extends string>({label, options, children}: {
  label: string
  options: readonly T[]
  children: (value: T) => ReactNode
}) {
  const id = useId()
  const [active,select] = useState(0)
  return <>
    <div role="tablist" aria-label={label} className="bm-tabs">
      {options.map((option,i) => <Button key={option} role="tab" id={id+i}
        aria-controls={id+'panel'+i} aria-selected={i===active} tabIndex={i===active?0:-1}
        onClick={()=>select(i)} onKeyDown={event=>{
          const keys:Record<string,number> = {
            ArrowLeft:(i+options.length-1)%options.length, ArrowRight:(i+1)%options.length,
            Home:0, End:options.length-1,
          }
          const next = keys[event.key]
          if (next===undefined) return
          event.preventDefault()
          select(next)
          document.getElementById(id+next)?.focus()
        }}>{option}</Button>)}
    </div>
    {options.map((option,i)=><div role="tabpanel" key={option} id={id+'panel'+i}
      aria-labelledby={id+i} hidden={active!==i} tabIndex={0}>
      {i===active && children(option)}
    </div>)}
  </>
}
