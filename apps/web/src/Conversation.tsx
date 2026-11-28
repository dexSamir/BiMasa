import { useEffect, useId, useRef, useState } from 'react'
import { Ban, ChevronDown, ChevronUp, Flag, MessageCircle, Reply, Send, Smile, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Command, Message, Profile, RoomView } from '@bimasa/shared'
import { prompts } from '@bimasa/i18n'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'

export type RunCommand = (command: Command) => Promise<boolean>
const reactions = ['👏', '💚', '😄', '✨']
const quickMessages = ['hello', 'niceMove', 'goodGame', 'surprise', 'oneMore'] as const

export function ReportDialog({ onClose, onReport }: { onClose: () => void; onReport: (reason: string) => Promise<boolean> }) {
  const { t } = useTranslation()
  const [reason, setReason] = useState('harassment')
  const [pending, setPending] = useState(false)
  return <Dialog title={t('report')} onClose={onClose}>
    <form className="form-stack" onSubmit={(event) => {
      event.preventDefault()
      setPending(true)
      void onReport(reason).then((ok) => { if (ok) onClose() }).finally(() => setPending(false))
    }}>
      <label className="field"><span>{t('reportReason')}</span><select value={reason} onChange={(event) => setReason(event.target.value)}>
        {['harassment', 'spam', 'underage', 'other'].map((value) => <option key={value} value={value}>{t(value)}</option>)}
      </select></label>
      <button className="button primary" disabled={pending}><Flag size={17}/>{t('report')}</button>
    </form>
  </Dialog>
}

export function Conversation({ recent, player, command, direct, room, promptReply, clearPromptReply, historyRevision = 0, draft, onDraft }: {
  recent: Message[]; player: Profile; command: RunCommand; direct?: string; room?: RoomView; promptReply?: number; clearPromptReply?: () => void; historyRevision?: number; draft?: string; onDraft?: (value: string) => void
}) {
  const { t, i18n } = useTranslation()
  const language = i18n.language === 'az' || i18n.language === 'en' ? i18n.language : 'tr'
  const [localDraft, setLocalDraft] = useState('')
  const text = draft ?? localDraft
  const setText = onDraft ?? setLocalDraft
  const [reply, setReply] = useState<Message | null>(null)
  const [report, setReport] = useState<Message | null>(null)
  const [reactionMenu, setReactionMenu] = useState<string | null>(null)
  const [quick, setQuick] = useState(false)
  const [pending, setPending] = useState(false)
  const [older, setOlder] = useState<Message[]>([])
  const [history, setHistory] = useState<boolean | null>(null)
  const [status, setStatus] = useState('')
  const lastTyping = useRef(0)
  useEffect(() => { setOlder([]); setHistory(null) }, [historyRevision])
  const log = useRef<HTMLDivElement>(null)
  const byId = new Map([...older, ...recent].map((item) => [item.id, item]))
  const messages = [...byId.values()].sort((left, right) => left.time - right.time)
  const endpoint = direct ? '/api/dm/' + encodeURIComponent(direct) : '/api/chat'
  const lastId = recent.at(-1)?.id

  useEffect(() => {
    if (!log.current) return
    log.current.scrollTop = log.current.scrollHeight
  }, [lastId])

  async function loadOlder() {
    const first = messages[0]
    if (!first) return
    try {
      const response = await fetch(endpoint + '?before=' + encodeURIComponent(first.id))
      if (!response.ok) throw new Error('error')
      const page = await response.json() as { messages: Message[]; before: string | null }
      setOlder((current) => [...page.messages, ...current])
      setHistory(Boolean(page.before))
    } catch {
      setStatus(t('error'))
    }
  }

  async function submit(content: string) {
    if (!content.trim() || pending) return
    setPending(true)
    setStatus('')
    const details = { text: content, ...(reply ? { replyTo: reply.id } : {}) }
    try {
      if (await command(direct ? { type: 'dm.send', player: direct, ...details } : { type: 'chat.send', ...details, prompt: promptReply })) {
        setText('')
        setReply(null)
        clearPromptReply?.()
        setQuick(false)
      } else {
        setStatus(t('messageNotSent'))
      }
    } finally {
      setPending(false)
    }
  }

  function typing(value: string) {
    setText(value)
    const now = Date.now()
    if (!direct && value && now - lastTyping.current > 1000) {
      lastTyping.current = now
      void command({ type: 'chat.typing' })
    }
  }

  const typingPlayer = room?.players.find(({ id }) => room.typing.includes(id))
  return <div className={`conversation ${direct ? 'direct-conversation' : ''}`}>
    <div className="chat-log" ref={log} role="log" aria-live="polite" aria-label={t('chat')}>
      {(history ?? recent.length >= 40) && <button className="quiet-button history-button" onClick={() => { void loadOlder() }}><ChevronUp size={16}/>{t('olderMessages')}</button>}
      {!messages.length && <p className="empty-chat">{t('emptyChat')}</p>}
      {messages.map((message) => {
        const replying = message.replyTo ? byId.get(message.replyTo) : undefined
        const mine = message.author.id === player.id
        return <article className={`chat-message ${mine ? 'mine' : ''}`} key={message.id}>
          <Avatar animal={message.author.avatar} size={29}/>
          <div className="message-content">
            <div className="message-meta"><strong>{message.author.nickname}</strong><time dateTime={new Date(message.time).toISOString()}>{new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(message.time)}</time></div>
            {replying && <blockquote>{replying.author.nickname} · {replying.text}</blockquote>}
            {message.prompt !== undefined && <blockquote>{prompts[message.prompt]?.text[language]}</blockquote>}
            <p>{message.text}</p>
            <div className="message-actions">
              <button className="icon-button" title={t('reply')} aria-label={t('reply')} onClick={() => setReply(message)}><Reply size={14}/></button>
              {!direct && <button className="icon-button" title={t('react')} aria-label={t('react')} aria-expanded={reactionMenu === message.id} onClick={() => setReactionMenu(reactionMenu === message.id ? null : message.id)}><Smile size={14}/></button>}
              {!mine && <button className="icon-button" title={t('reportMessage')} aria-label={t('reportMessage')} onClick={() => setReport(message)}><Flag size={13}/></button>}
            </div>
            {!direct && (reactionMenu === message.id || Object.keys(message.reactions).length > 0) && <div className="reaction-row">
              {(reactionMenu === message.id ? reactions : Object.keys(message.reactions)).map((reaction) => <button key={reaction} aria-pressed={message.reactions[reaction]?.includes(player.id) ?? false} aria-label={`${t('react')} ${reaction}`} onClick={() => { void command({ type: 'chat.react', message: message.id, reaction }); setReactionMenu(null) }}>
                {reaction} {message.reactions[reaction]?.length || ''}
              </button>)}
            </div>}
          </div>
        </article>
      })}
    </div>
    {typingPlayer && <p className="typing" role="status">{t('typing', { name: typingPlayer.nickname })}</p>}
    {status && <p className="typing" role="status">{status}</p>}
    {reply && <div className="compose-reply"><span>{t('replying', { name: reply.author.nickname })}</span><button className="icon-button" onClick={() => setReply(null)} aria-label={t('close')}><X size={15}/></button></div>}
    {quick && <div className="quick-messages">{quickMessages.map((key) => <button key={key} onClick={() => { void submit(t(key)) }}>{t(key)}</button>)}</div>}
    {promptReply !== undefined && <div className="compose-reply">
      <span>{prompts[promptReply]?.text[language]}</span>
      <button type="button" className="icon-button" onClick={clearPromptReply} aria-label={t('close')}><X size={16}/></button>
    </div>}
    <form className="composer" onSubmit={(event) => { event.preventDefault(); void submit(text) }}>
      {!direct && <button type="button" className="icon-button" aria-label={t('quickMessages')} aria-expanded={quick} onClick={() => setQuick(!quick)}><Smile size={18}/></button>}
      <input aria-label={t('findMessage')} placeholder={t('findMessage')} autoComplete="off" value={text} onChange={(event) => typing(event.target.value)} maxLength={400}/>
      <button className="button primary send-button" disabled={pending || !text.trim()} aria-label={t('sendMessage')} title={t('sendMessage')}><Send size={18}/></button>
    </form>
    {report && <ReportDialog onClose={() => setReport(null)} onReport={async (reason) => { const ok = await command({ type: 'social.report', player: report.author.id, message: report.id, reason }); if (ok) setStatus(t('reported')); return ok }}/>}
  </div>
}

export function RoomChat({ room, player, command, open, setOpen, historyRevision, promptReply, clearPromptReply, foldOnTurn, setFoldOnTurn }: {
  room: RoomView; player: Profile; command: RunCommand; open: boolean; setOpen: (open: boolean) => void; historyRevision: number; promptReply?: number; clearPromptReply: () => void; foldOnTurn: boolean; setFoldOnTurn: (next: boolean) => void
}) {
  const { t } = useTranslation()
  const [lastSeen, setLastSeen] = useState(() => Date.now())
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()
  useEffect(() => {
    const viewport = window.visualViewport
    const element = panel.current
    if (!open || !viewport || !element) return
    function position() {
      if (!viewport || !element) return
      const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      element.style.setProperty('--chat-keyboard', `${keyboard}px`)
      element.style.setProperty('--chat-height', `${Math.min(330, viewport.height * 0.56)}px`)
    }
    position()
    viewport.addEventListener('resize', position)
    viewport.addEventListener('scroll', position)
    return () => {
      viewport.removeEventListener('resize', position)
      viewport.removeEventListener('scroll', position)
      element.style.removeProperty('--chat-keyboard')
      element.style.removeProperty('--chat-height')
    }
  }, [open])
  const unread = room.messages.filter((message) => message.time > lastSeen && message.author.id !== player.id).length
  return <aside ref={panel} className={`room-chat ${open ? 'open' : ''}`}>
    <header className="chat-heading"><h2><MessageCircle size={19}/>{t('chat')}{!open && unread > 0 && <span className="unread">{unread}</span>}</h2>
      <button className="icon-button" aria-expanded={open} aria-controls={panelId} aria-label={t(open ? 'closeChat' : 'openChat')} onClick={() => { setLastSeen(Date.now()); setOpen(!open) }}>{open ? <ChevronDown size={18}/> : <ChevronUp size={18}/>}</button>
    </header>
    {open && room.status === 'playing' && <p className="chat-turn" role="status">{t(room.board?.turn === player.id ? 'yourTurn' : 'otherTurn', { name: room.players.find(seat => seat.id === room.board?.turn)?.nickname ?? '' })}</p>}
    {open && room.status === 'playing' && <label className="chat-fold-setting"><input type="checkbox" checked={foldOnTurn} onChange={event => setFoldOnTurn(event.target.checked)}/>{t('foldChatOnTurn')}</label>}
    {!open && <button className="quiet-button chat-quick-open" onClick={() => setOpen(true)}><Reply size={14}/>{t('reply')}</button>}
    {!open && room.messages.at(-1) && <p className="chat-preview">{room.messages.at(-1)?.text}</p>}
    <div id={panelId} className="chat-state" hidden={!open}><Conversation historyRevision={historyRevision} recent={room.messages} room={room} promptReply={promptReply} clearPromptReply={clearPromptReply} player={player} command={command}/></div>
  </aside>
}

export function BlockButton({ player, command }: { player: string; command: RunCommand }) {
  const { t } = useTranslation()
  return <button className="button secondary" onClick={() => { void command({ type: 'social.block', player }) }}><Ban size={15}/>{t('block')}</button>
}
