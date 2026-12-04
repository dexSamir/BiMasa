import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Ban, ChevronDown, ChevronUp, Ellipsis, Flag, MessageCircle, Palette, Reply, Send, Smile, Zap, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Command, Message, Profile, RoomView } from '@bimasa/shared'
import { prompts } from '@bimasa/i18n'
import { challengeById } from '@bimasa/i18n/challenges'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'
import { ChatThemeEditor } from './ChatThemeEditor'
import { chatThemeStyle, useChatTheme } from './chat-theme'
import './conversation.css'

export type RunCommand = (command: Command) => Promise<boolean>
const reactions = ['👏', '💚', '😄', '✨']
const emojis = ['😀', '😄', '😂', '😉', '🥳', '😮', '🤔', '👋', '👍', '👏', '🙌', '💚', '❤️', '✨', '🎉', '🔥']
const quickMessages = ['hello', 'niceMove', 'goodGame', 'surprise', 'almost', 'revengeMessage', 'oneMore', 'thankYou'] as const
const aftergameQuickMessages = ['aftergameGoodGame', 'aftergameRematch', 'oneMore'] as const
const moreAftergameMessages = ['aftergameWellPlayed', 'aftergameAlmost', 'thankYou'] as const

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

export function Conversation({ recent, player, command, direct, room, promptReply, clearPromptReply, historyRevision = 0, draft, onDraft, visible = true, connected = true, aftergame = false, activity, openProfile }: {
  recent: Message[]; player: Profile; command: RunCommand; direct?: string; room?: RoomView; promptReply?: number; clearPromptReply?: () => void; historyRevision?: number; draft?: string; onDraft?: (value: string) => void; visible?: boolean; connected?: boolean; aftergame?: boolean; activity?: ReactNode
  openProfile?: (player: Message['author'], anchor: HTMLElement) => void
}) {
  const { t, i18n } = useTranslation()
  const chatTheme = useChatTheme(player)
  const themeStyle = useMemo(() => chatThemeStyle(chatTheme), [chatTheme])
  const [themeOpen, setThemeOpen] = useState(false)
  const language = i18n.language === 'az' || i18n.language === 'en' ? i18n.language : 'tr'
  const [localDraft, setLocalDraft] = useState('')
  const text = draft ?? localDraft
  const setText = onDraft ?? setLocalDraft
  const [selectedReply, setReply] = useState<Message | null>(null)
  const hiddenAuthors = room?.hiddenMessageAuthors
  const reply = selectedReply && !hiddenAuthors?.includes(selectedReply.author.id) &&
    (!selectedReply.challenge?.prediction || !hiddenAuthors?.includes(selectedReply.challenge.prediction.peer)) ? selectedReply : null
  const [report, setReport] = useState<Message | null>(null)
  const [reactionMenu, setReactionMenu] = useState<string | null>(null)
  const [tools, setTools] = useState<'emoji' | 'quick' | null>(null)
  const [messageMenu, setMessageMenu] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)
  const [pending, setPending] = useState(false)
  const [older, setOlder] = useState<Message[]>([])
  const [history, setHistory] = useState<boolean | null>(null)
  const [status, setStatus] = useState('')
  const lastTyping = useRef(0)
  const pagination = useRef<AbortController | null>(null)
  useEffect(() => {
    setOlder([])
    setHistory(null)
    setReply(null)
    setReport(null)
    return () => pagination.current?.abort()
  }, [historyRevision])
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const nearBottom = useRef(true)
  const scrollAnchor = useRef<{ height: number; top: number } | null>(null)
  const byId = useMemo(() => new Map([...older, ...recent]
    .filter(item => !hiddenAuthors?.includes(item.author.id) && (!item.challenge?.prediction || !hiddenAuthors?.includes(item.challenge.prediction.peer)))
    .map(item => [item.id, item])), [older, recent, hiddenAuthors])
  const messages = useMemo(() => [...byId.values()].sort((left, right) => left.time - right.time), [byId])
  const formatter = useMemo(() => new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }), [i18n.language])
  const endpoint = direct ? '/api/dm/' + encodeURIComponent(direct) : '/api/chat'
  const lastMessage = recent.at(-1)
  const lastId = lastMessage?.id
  const lastAuthor = lastMessage?.author.id
  const previousLast = useRef<string | undefined>(undefined)
  const messageText = (message: Message) => message.challenge?.choice !== undefined
    ? challengeById[message.challenge.promptId]?.quickAnswers?.[language][message.challenge.choice] ?? message.text
    : message.text

  function scrollToLatest() {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
    nearBottom.current = true
    setUnread(false)
  }

  useLayoutEffect(() => {
    if (!visible || !log.current) return
    const isNew = previousLast.current !== lastId
    previousLast.current = lastId
    if (nearBottom.current || (isNew && lastAuthor === player.id)) scrollToLatest()
    else if (isNew) setUnread(true)
  }, [lastId, lastAuthor, player.id, visible, aftergame])

  useLayoutEffect(() => {
    if (!scrollAnchor.current || !log.current) return
    log.current.scrollTop = scrollAnchor.current.top + log.current.scrollHeight - scrollAnchor.current.height
    scrollAnchor.current = null
  }, [older])

  async function loadOlder() {
    const first = messages[0]
    if (!first || (pagination.current && !pagination.current.signal.aborted)) return
    const request = new AbortController()
    pagination.current = request
    try {
      const response = await fetch(endpoint + '?before=' + encodeURIComponent(first.id), { signal: request.signal })
      if (!response.ok) throw new Error('error')
      const page = await response.json() as { messages: Message[]; before: string | null }
      if (request.signal.aborted) return
      if (log.current) scrollAnchor.current = { height: log.current.scrollHeight, top: log.current.scrollTop }
      setOlder((current) => [...page.messages, ...current])
      setHistory(Boolean(page.before))
    } catch {
      if (!request.signal.aborted) setStatus(t('error'))
    } finally {
      if (pagination.current === request) pagination.current = null
    }
  }

  async function submit(content: string, clearDraft = true) {
    if (!content.trim() || pending || !connected) return
    setPending(true)
    setStatus('')
    const details = { text: content, ...(reply ? { replyTo: reply.id } : {}) }
    try {
      if (await command(direct ? { type: 'dm.send', player: direct, ...details } : { type: 'chat.send', ...details, prompt: promptReply })) {
        if (clearDraft) setText('')
        setReply(null)
        clearPromptReply?.()
        setTools(null)
      } else {
        setStatus(t('messageNotSent'))
      }
    } catch {
      setStatus(t('messageNotSent'))
    } finally {
      setPending(false)
    }
  }

  function typing(value: string) {
    setText(value)
    const now = Date.now()
    if (connected && !direct && value && now - lastTyping.current > 1000) {
      lastTyping.current = now
      void command({ type: 'chat.typing' })
    }
  }

  function insertEmoji(emoji: string) {
    const field = input.current
    if (!field) return
    const start = field.selectionStart ?? text.length
    const end = field.selectionEnd ?? start
    const next = text.slice(0, start) + emoji + text.slice(end)
    if (next.length > field.maxLength) return
    typing(next)
    setTools(null)
    requestAnimationFrame(() => {
      field.focus()
      field.setSelectionRange(start + emoji.length, start + emoji.length)
    })
  }

  const swipe = useRef<{ id: number; x: number; y: number; active: boolean; offset: number } | null>(null)
  const swipeThreshold = 52
  function startReply(message: Message) {
    setReply(message)
    clearPromptReply?.()
    setMessageMenu(null)
    setReactionMenu(null)
    input.current?.focus({ preventScroll: true })
  }

  function startSwipe(event: PointerEvent<HTMLElement>) {
    const target = event.target as HTMLElement
    if (event.button !== 0 || !event.isPrimary || target.closest('button, a, input, textarea')) return
    if (event.pointerType === 'mouse' && target.closest('p, blockquote')) return
    swipe.current = { id: event.pointerId, x: event.clientX, y: event.clientY, active: false, offset: 0 }
  }

  function moveSwipe(event: PointerEvent<HTMLElement>) {
    const gesture = swipe.current
    if (!gesture || event.pointerId !== gesture.id) return
    const x = event.clientX - gesture.x
    const y = event.clientY - gesture.y
    if (!gesture.active) {
      if (Math.abs(y) >= 9 && Math.abs(y) >= Math.abs(x)) swipe.current = null
      if (!swipe.current || Math.abs(x) < 10 || Math.abs(x) < Math.abs(y) * 1.4) return
      gesture.active = true
      event.currentTarget.setPointerCapture(event.pointerId)
      event.currentTarget.dataset.swiping = 'true'
    }
    gesture.offset = x
    event.currentTarget.style.setProperty('--reply-offset', `${Math.sign(x) * Math.min(Math.abs(x) * .72, 64)}px`)
    event.currentTarget.dataset.swipeSide = x < 0 ? 'left' : 'right'
    event.currentTarget.dataset.swipeReady = String(Math.abs(x) >= swipeThreshold)
  }

  function finishSwipe(event: PointerEvent<HTMLElement>, message?: Message) {
    const gesture = swipe.current
    if (!gesture || event.pointerId !== gesture.id) return
    swipe.current = null
    delete event.currentTarget.dataset.swiping
    delete event.currentTarget.dataset.swipeReady
    delete event.currentTarget.dataset.swipeSide
    event.currentTarget.style.removeProperty('--reply-offset')
    if (message && gesture.active && Math.abs(gesture.offset) >= swipeThreshold) startReply(message)
  }

  const typingPlayer = room?.players.find(({ id }) => room.typing.includes(id))
  return <div className={`conversation modern-conversation chat-theme ${direct ? 'direct-conversation' : ''}`}
    data-chat-pattern={chatTheme.pattern} data-chat-bubble={chatTheme.bubble} style={themeStyle}>
    <div className="chat-log" ref={log} role="log" aria-live="polite" aria-label={t('chat')} onScroll={(event) => {
      const list = event.currentTarget
      nearBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48
      if (nearBottom.current) setUnread(false)
    }}>
      {(history ?? recent.length >= 40) && <button className="quiet-button history-button" onClick={() => { void loadOlder() }}><ChevronUp size={16}/>{t('olderMessages')}</button>}
      {!messages.length && <p className="empty-chat">{t('emptyChat')}</p>}
      {messages.map((message, index) => {
        const quoting = message.replyTo ? byId.get(message.replyTo) : undefined
        const mine = message.author.id === player.id
        const previous = messages[index - 1]
        const grouped = previous?.author.id === message.author.id && message.time - previous.time < 90_000
        const reactionList = reactionMenu === message.id ? reactions : Object.keys(message.reactions).filter(reaction => message.reactions[reaction].length)
        return <article className={`chat-message ${mine ? 'mine' : ''} ${grouped ? 'grouped' : ''}`} key={message.id} onDoubleClick={event => {
          if (!(event.target as HTMLElement).closest('button, a')) startReply(message)
        }} onPointerDown={startSwipe} onPointerMove={moveSwipe}
          onPointerUp={event => finishSwipe(event, message)} onPointerCancel={finishSwipe}
          onPointerLeave={event => { if (!swipe.current?.active) finishSwipe(event) }}
          id={message.challenge ? `chat-message-${message.id}` : undefined} tabIndex={message.challenge ? -1 : undefined}
          onLostPointerCapture={event => { if (event.target === event.currentTarget) finishSwipe(event) }}>
          <Reply className="swipe-reply-icon" size={18} aria-hidden="true"/>
          {!mine && !grouped && (openProfile
            ? <button type="button" className="chat-author-profile" aria-label={t('openPlayerProfile', {name:message.author.nickname})}
              onClick={event => openProfile(message.author, event.currentTarget)}><Avatar animal={message.author.avatar} appearance={message.author.avatarStyle} size={25}/></button>
            : <Avatar animal={message.author.avatar} appearance={message.author.avatarStyle} size={25}/>)}
          <div className="message-content">
            {!mine && !grouped && <strong className="message-author">{message.author.nickname}</strong>}
            {message.replyTo && <blockquote>
              {quoting ? <><strong>{quoting.author.nickname}</strong><span>{messageText(quoting)}</span></> : t('quoteUnavailable')}
            </blockquote>}
            {message.prompt !== undefined && <blockquote>{prompts[message.prompt]?.text[language]}</blockquote>}
            {message.challenge && (!message.challenge.prediction || message.challenge.id !== quoting?.challenge?.id) &&
              <blockquote>{challengeById[message.challenge.promptId]?.text[language]}</blockquote>}
            {message.challenge?.prediction && <small className="challenge-kicker">{t(message.challenge.prediction.role === 'guess' ? 'challengeGuessLabel' : 'challengePreferenceLabel')}</small>}
            <p>{messageText(message)}</p>
            {message.challenge && !mine && <div className="challenge-message-actions">
              <button type="button" className="quiet-button challenge-follow-up" onClick={() => {
                startReply(message)
                if (!text.trim()) typing(t('challengeWhy'))
              }}>{t('challengeFollowUp')}</button>
              <button type="button" className="quiet-button challenge-follow-up" aria-expanded={reactionMenu === message.id}
                onClick={() => setReactionMenu(reactionMenu === message.id ? null : message.id)}><Smile size={15}/>{t('react')}</button>
            </div>}
            <div className="message-meta">
              <time dateTime={new Date(message.time).toISOString()}>{formatter.format(message.time)}</time>
              {aftergame && !mine && !message.challenge && <button type="button" className="icon-button message-menu-button"
                title={t('react')} aria-label={t('react')} aria-expanded={reactionMenu === message.id} onClick={() => {
                  setReactionMenu(reactionMenu === message.id ? null : message.id)
                  setMessageMenu(null)
                }}><Smile size={15}/></button>}
              <button type="button" className="icon-button message-menu-button" title={t('messageActions')} aria-label={t('messageActions')} aria-expanded={messageMenu === message.id}
                onClick={() => { setMessageMenu(messageMenu === message.id ? null : message.id); setReactionMenu(null) }}><Ellipsis size={15}/></button>
            </div>
            {messageMenu === message.id && <div className="message-actions">
              <button className="icon-button" title={t('reply')} aria-label={t('reply')} onClick={() => startReply(message)}><Reply size={16}/></button>
              {!direct && (!aftergame || mine) && <button className="icon-button" title={t('react')} aria-label={t('react')} aria-expanded={reactionMenu === message.id} onClick={() => setReactionMenu(reactionMenu === message.id ? null : message.id)}><Smile size={16}/></button>}
              {!mine && <button className="icon-button" title={t('reportMessage')} aria-label={t('reportMessage')} onClick={() => setReport(message)}><Flag size={15}/></button>}
            </div>}
            {!direct && reactionList.length > 0 && <div className="reaction-row">
              {reactionList.map((reaction) => <button key={reaction} aria-pressed={message.reactions[reaction]?.includes(player.id) ?? false} aria-label={`${t('react')} ${reaction}`} disabled={!connected} onClick={() => {
                void command({ type: 'chat.react', message: message.id, reaction }).then((ok) => {
                  if (ok) { setReactionMenu(null); setMessageMenu(null); setStatus('') }
                  else setStatus(t('error'))
                })
              }}>{reaction} {message.reactions[reaction]?.length || ''}</button>)}
            </div>}
          </div>
        </article>
      })}
      {activity}
    </div>
    {unread && <button type="button" className="quiet-button history-button" onClick={scrollToLatest}><ChevronDown size={16}/>{t('newMessages')}</button>}
    {typingPlayer && <p className="typing" role="status">{t('typing', { name: typingPlayer.nickname })}</p>}
    {(!connected || status) && <p className="typing chat-status" role="status">{!connected ? t('offline') : status}</p>}
    {reply && <div className="compose-reply">
      <div><strong>{t('replying', { name: reply.author.nickname })}</strong><span>{messageText(reply)}</span></div>
      <button type="button" className="icon-button" onClick={() => { setReply(null); input.current?.focus() }} aria-label={t('cancelReply')} title={t('cancelReply')}><X size={16}/></button>
    </div>}
    {promptReply !== undefined && <div className="compose-reply">
      <div><span>{prompts[promptReply]?.text[language]}</span></div>
      <button type="button" className="icon-button" onClick={clearPromptReply} aria-label={t('cancelReply')} title={t('cancelReply')}><X size={16}/></button>
    </div>}
    {aftergame && <div className="quick-messages aftergame-quick-messages" role="group" aria-label={t('quickMessages')}>
      {aftergameQuickMessages.map(key => <button type="button" key={key} disabled={!connected || pending} onClick={() => void submit(t(key), false)}>{t(key)}</button>)}
    </div>}
    {tools === 'quick' && <div className="quick-messages">{(aftergame ? moreAftergameMessages : quickMessages).map(key =>
      <button type="button" key={key} disabled={!connected || pending} onClick={() => void submit(t(key), false)}>{t(key)}</button>)}</div>}
    {tools === 'emoji' && <div className="emoji-picker" role="group" aria-label={t('chooseEmoji')}>
      {emojis.map(emoji => <button key={emoji} type="button" disabled={pending} onClick={() => insertEmoji(emoji)}>{emoji}</button>)}
    </div>}
    {tools && !direct && <button type="button" className="quiet-button chat-tool-switch" onClick={() => setTools(tools === 'emoji' ? 'quick' : 'emoji')}>
      {tools === 'emoji' ? <Zap size={16}/> : <Smile size={16}/>}
      {t(tools === 'emoji' ? 'quickMessages' : 'chooseEmoji')}
    </button>}
    <form className="composer" onSubmit={(event) => { event.preventDefault(); void submit(text) }}>
      <button type="button" className="icon-button" aria-label={t('chooseEmoji')} title={t('chooseEmoji')} aria-expanded={tools !== null} onClick={() => setTools(tools ? null : 'emoji')}><Smile size={19}/></button>
      <button type="button" className="icon-button chat-theme-trigger" aria-haspopup="dialog"
        aria-label={t('chatTheme')} title={t('chatTheme')} onClick={() => setThemeOpen(true)}><Palette size={17} aria-hidden="true"/></button>
      <input ref={input} aria-label={t('findMessage')} placeholder={t('findMessage')} autoComplete="off" value={text} readOnly={pending} onChange={(event) => typing(event.target.value)} maxLength={400}/>
      <button className="button primary send-button" disabled={!connected || pending || !text.trim()} aria-label={t('sendMessage')} title={t('sendMessage')}><Send size={17}/></button>
    </form>
    {themeOpen && <ChatThemeEditor key={player.id} player={player} initial={chatTheme} connected={connected} onClose={() => setThemeOpen(false)}/>}
    {report && <ReportDialog onClose={() => setReport(null)} onReport={async (reason) => { const ok = await command({ type: 'social.report', player: report.author.id, message: report.id, reason }); if (ok) setStatus(t('reported')); return ok }}/>}
  </div>
}

export function RoomChat({ room, player, command, open, setOpen, historyRevision, promptReply, clearPromptReply, foldOnTurn, setFoldOnTurn, speechBubbles, setSpeechBubbles, connected, compactToggleHost, aftergame = false, participants, activity, openProfile }: {
  room: RoomView; player: Profile; command: RunCommand; open: boolean; setOpen: (open: boolean) => void; historyRevision: number; promptReply?: number; clearPromptReply: () => void; foldOnTurn: boolean; setFoldOnTurn: (next: boolean) => void; speechBubbles: boolean; setSpeechBubbles: (next: boolean) => void; connected: boolean; aftergame?: boolean; participants?: ReactNode; activity?: ReactNode; compactToggleHost?: HTMLElement | null
  openProfile?: (player: Message['author'], anchor: HTMLElement) => void
}) {
  const { t } = useTranslation()
  const draftKey = `bimasa.chat.${player.id}.${room.id}`
  const [draft, setDraft] = useState(() => sessionStorage.getItem(draftKey) ?? '')
  const latest = room.messages.at(-1)
  const latestId = latest?.id
  const latestTime = latest?.time
  const [seen, setSeen] = useState({ id: latestId, time: latestTime ?? 0 })
  const [settings, setSettings] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const compactToggle = useRef<HTMLButtonElement>(null)
  const settingsButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (open && latestId && latestTime !== undefined) setSeen({ id: latestId, time: latestTime })
  }, [open, latestId, latestTime])
  function updateDraft(value: string) {
    setDraft(value)
    if (value) sessionStorage.setItem(draftKey, value)
    else sessionStorage.removeItem(draftKey)
  }
  const panel = useRef<HTMLElement>(null)
  const panelId = useId()
  const settingsId = useId()
  useEffect(() => {
    const viewport = window.visualViewport
    const element = panel.current
    if (aftergame || !open || !viewport || !element) return
    function position() {
      if (!viewport || !element) return
      const keyboard = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      element.toggleAttribute('data-keyboard', keyboard > 0)
      element.style.setProperty('--chat-keyboard', `${keyboard}px`)
      element.style.setProperty('--chat-height', `${Math.min(455, viewport.height * (keyboard > 0 ? .92 : .65))}px`)
    }
    position()
    viewport.addEventListener('resize', position)
    viewport.addEventListener('scroll', position)
    return () => {
      viewport.removeEventListener('resize', position)
      viewport.removeEventListener('scroll', position)
      element.style.removeProperty('--chat-keyboard')
      element.style.removeProperty('--chat-height')
      element.removeAttribute('data-keyboard')
    }
  }, [open, aftergame])
  const seenIndex = room.messages.findIndex(message => message.id === seen.id)
  const unseen = seenIndex >= 0 ? room.messages.slice(seenIndex + 1) : room.messages.filter(message => message.time > seen.time)
  const unread = unseen.filter(message => message.author.id !== player.id).length
  function closeChat() {
    setOpen(false)
    if (!compactToggleHost) toggle.current?.focus()
    else requestAnimationFrame(() => {
      const mobileButton = compactToggle.current
      const button = mobileButton?.getClientRects().length ? mobileButton : toggle.current
      button?.focus()
    })
  }
  return <>
    {compactToggleHost && createPortal(<button ref={compactToggle} type="button" className="icon-button compact-chat-toggle"
      aria-expanded={open} aria-controls={panelId} aria-label={open ? `${t('chat')} · ${t('closeChat')}` : t('openChat')} title={t(open ? 'closeChat' : 'openChat')}
      onClick={() => {
        if (open) { closeChat(); return }
        setOpen(true)
        requestAnimationFrame(() => {
          toggle.current?.focus({ preventScroll: true })
          panel.current?.scrollIntoView({ block:'nearest' })
        })
      }}><MessageCircle size={19} aria-hidden="true"/>{unread > 0 && <span className="unread" aria-label={`${t('newMessages')} · ${unread}`}>{unread}</span>}</button>, compactToggleHost)}
    <aside ref={panel} className={`room-chat ${open ? 'open' : ''} ${aftergame ? 'aftergame-chat' : ''}${compactToggleHost ? ' has-compact-toggle' : ''}`} aria-label={t('chat')} onKeyDown={(event) => {
    if (event.key !== 'Escape' || !open || event.defaultPrevented || (event.target as HTMLElement).closest('dialog')) return
    if (settings) {
      event.preventDefault()
      setSettings(false)
      settingsButton.current?.focus()
    } else if (!aftergame) {
      event.preventDefault()
      closeChat()
    }
  }}>
    <header className="chat-heading"><h2><MessageCircle size={19}/>{t('chat')}{!open && unread > 0 && <span className="unread" aria-label={`${t('newMessages')} · ${unread}`}>{unread}</span>}</h2>
      {aftergame && participants}
      <div className="chat-heading-actions">
        {open && <button ref={settingsButton} type="button" className="icon-button" aria-expanded={settings} aria-controls={settingsId} aria-label={t('chatSettings')} title={t('chatSettings')} onClick={() => setSettings(value => !value)}><Ellipsis size={18}/></button>}
        {!aftergame && <button ref={toggle} type="button" className="icon-button" aria-expanded={open} aria-controls={panelId} aria-label={t(open ? 'closeChat' : 'openChat')} title={t(open ? 'closeChat' : 'openChat')} onClick={() => open ? closeChat() : setOpen(true)}>{open ? <ChevronDown size={18}/> : <ChevronUp size={18}/>}</button>}
      </div>
    </header>
    <div id={settingsId} className="table-chat-settings" hidden={!open || !settings}>
      <label className="chat-fold-setting"><input type="checkbox" checked={speechBubbles} onChange={event => setSpeechBubbles(event.target.checked)}/>{t('tableSpeechBubbles')}</label>
      {!aftergame && <label className="chat-fold-setting"><input type="checkbox" checked={foldOnTurn} onChange={event => setFoldOnTurn(event.target.checked)}/>{t('foldChatOnTurn')}</label>}
    </div>
    {!open && <p className="chat-preview" aria-live="polite">{latest && `${latest.author.nickname}: ${latest.text}`}</p>}
    <div id={panelId} className="chat-state"><Conversation connected={connected} visible={open} aftergame={aftergame} activity={activity} draft={draft} onDraft={updateDraft} historyRevision={historyRevision} recent={room.messages} room={room} promptReply={promptReply} clearPromptReply={clearPromptReply} player={player} command={command} openProfile={openProfile}/></div>
    {aftergame && room.idleMinutes && <p className="table-idle-note">{t('tableIdleNote', { count:room.idleMinutes })}</p>}
    </aside>
  </>
}

export function BlockButton({ player, name, command }: { player: string; name: string; command: RunCommand }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const sending = useRef(false)
  async function confirm() {
    if (sending.current) return
    sending.current = true
    setPending(true)
    setFailed(false)
    try {
      if (await command({type:'social.block', player})) setOpen(false)
      else setFailed(true)
    } catch { setFailed(true) }
    finally { sending.current = false; setPending(false) }
  }
  return <>
    <button type="button" className="button secondary" onClick={() => { setFailed(false); setOpen(true) }}>
      <Ban size={15} aria-hidden="true"/>{t('block')}
    </button>
    {open && <Dialog title={t('blockConfirmTitle')} onClose={() => { if (!sending.current) setOpen(false) }} className="block-confirmation">
      <p>{t('blockConfirmDescription', {name})}</p>
      {failed && <p role="alert">{t('blockConfirmError')}</p>}
      <div className="actions">
        <button type="button" className="button secondary" autoFocus disabled={pending} onClick={() => setOpen(false)}>{t('cancel')}</button>
        <button type="button" className="button danger" disabled={pending} onClick={() => void confirm()}>
          <Ban size={15} aria-hidden="true"/>{t(pending ? 'loading' : 'block')}
        </button>
      </div>
    </Dialog>}
  </>
}
