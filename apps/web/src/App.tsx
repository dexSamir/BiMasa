import { lazy, Suspense, useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, BookOpen, ChevronDown, CircleHelp, Gamepad2, Globe2, LoaderCircle, LogIn, Mail, Moon, Sun, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { languages, type Command, type Friend, type GameId, type Profile, type ProfileDetails, type QueueOptions, type SessionView } from '@bimasa/shared'
import { useNavigate } from 'react-router-dom'
import { Avatar } from './Avatar'
import AccountControls from './AccountControls'
import { Dialog } from './Dialog'
import { clearRoomInvitation, readRoomInvitation, rememberRoomInvitation } from './room-invite'
import { BrowserMessageSetting, useDirectAlerts } from './DirectNotification'
import { Landing, type PlayMethod } from './Landing'
import { GameSetup, JoinForm, Queue, languageNames } from './Lobby'
import { changeLanguage } from './i18n'
import { sendCommand, sessionRequest, useConnection } from './api'
import { createGuestSession, googleAccount, hasLinkedGoogle, restoreGoogleSession } from './auth'
import BetaSurvey from './BetaSurvey'
import './social-workspace.css'
import type { RunCommand } from './Conversation'

const Table = lazy(() => import('./Table'))
const DirectConversation = lazy(() => import('./DirectConversation'))
const ProfilePreferences = lazy(() => import('./PlayerProfile').then(module => ({ default: module.ProfilePreferences })))
const ContactProfile = lazy(() => import('./PlayerProfile').then(module => ({ default: module.ContactProfile })))

type ActionDialog =
  | { kind: 'chooser'; method: PlayMethod }
  | { kind: 'setup'; method: PlayMethod; game: GameId }
  | { kind: 'profile' | 'friends' }
  | { kind: 'join'; code?: string; viaLink?: boolean; inviteRoom?: string }
  | { kind: 'direct' | 'contact'; player: Friend }
type Modal = ActionDialog | { kind: 'rules' | 'guidelines' | 'feedback' | 'privacy' | 'survey' } | { kind: 'age'; next: ActionDialog }

function ProfileForm({ profile, busy, save, google, link }: {
  profile: Profile; busy: boolean
  save: (fields: Pick<Profile, 'nickname' | 'avatar' | 'recentAllowed'> & { details: ProfileDetails }) => void
  google: boolean; link: () => void
}) {
  const { t } = useTranslation()
  const [linked, setLinked] = useState(false)
  useEffect(() => { if (google) void hasLinkedGoogle().then(setLinked).catch(() => {}) }, [google])
  return <Suspense fallback={<p role="status">{t('loading')}</p>}><ProfilePreferences profile={profile} busy={busy} onSave={save}>
    {google && (linked ? <p className="muted">{t('googleLinked')}</p> : <button type="button" className="button secondary full-width" disabled={busy} onClick={link}><LogIn size={17}/>{t('googleLink')}</button>)}
  </ProfilePreferences></Suspense>
}

function FriendsPanel({ session, command, openDirect, openProfile }: { session: SessionView | null; command: RunCommand; openDirect: (player: Friend) => void; openProfile: (player: Friend) => void }) {
  const { t } = useTranslation()
  const inviting = session?.room?.status === 'waiting' && Boolean(session.room.code)
  const friends = session?.friends ?? []
  const requests = session?.requests ?? []
  const outgoing = new Set(requests.filter(({ incoming }) => !incoming).map(({ player }) => player.id))
  return <div className="form-stack">
    {requests.map(({ player, incoming }) => <div className="seat" key={player.id}><Avatar animal={player.avatar}/><strong className="seat-name">{player.nickname}</strong>
      {incoming ? <button className="quiet-button" onClick={() => { void command({ type: 'friend.accept', player: player.id }) }}>{t('friendAccept')}</button> : <span className="muted">{t('requestPending')}</span>}
    </div>)}
    {friends.length ? <ul className="seats">
      {friends.map((player) => <li className="seat friend-seat" key={player.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(player)}><Avatar animal={player.avatar}/><span className="seat-name"><strong>{player.nickname}</strong><small>{t(player.connected ? 'online' : 'notOnline')}</small></span></button>
        <div className="actions">
          <button className="quiet-button" onClick={() => openDirect(player)}><Mail size={16}/>{t('directMessage')}{Boolean(session?.unread[player.id]) && <span className="unread">{session?.unread[player.id]}</span>}</button>
          {inviting && player.connected && <button className="quiet-button" onClick={() => { void command({ type: 'friend.invite', player: player.id }) }}>{t('friendInvite')}</button>}
        </div>
      </li>)}
    </ul> : <p className="muted">{t('emptyFriends')}</p>}
    <h3>{t('recent')}</h3>
    {session?.recent.length ? <ul className="seats">
      {session.recent.map((player) => <li className="seat" key={player.id}>
        <button type="button" className="friend-name profile-open" onClick={() => openProfile(player)}><Avatar animal={player.avatar}/><strong className="seat-name">{player.nickname}</strong></button>
        {!outgoing.has(player.id) && !friends.some(({ id }) => id === player.id) && <button className="quiet-button" onClick={() => { void command({ type: 'friend.request', player: player.id }) }}>{t('friendRequest')}</button>}
      </li>)}
    </ul> : <p className="muted">{t('emptyRecent')}</p>}
  </div>
}

export function App() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const language = languages.find((candidate) => candidate === i18n.language) ?? 'tr'
  const [theme, setTheme] = useState(localStorage.getItem('bimasa.theme') === 'light' ? 'light' : 'dark')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [surveySent, setSurveySent] = useState<string>()
  const [modal, setModal] = useState<Modal | null>(null)
  const [busy, setBusy] = useState(false)
  const processing = useRef(false)
  const gameProcessing = useRef(false)
  const [gameplayError, setGameplayError] = useState('')
  const [gameplayState, setGameplayState] = useState<'idle' | 'sending' | 'synchronizing' | 'confirmed' | 'rejected'>('idle')
  const [error, setError] = useState('')
  const [online, setOnline] = useState<number | null>(null)
  const [adult, setAdult] = useState(false)
  const [ageGuide, setAgeGuide] = useState(false)
  const [beta, setBeta] = useState<{ enabled: boolean; admitted: boolean; feedback: boolean }>()
  const [betaCode, setBetaCode] = useState('')
  const [betaError, setBetaError] = useState(false)
  const [feedbackKind, setFeedbackKind] = useState<'feedback' | 'bug'>('feedback')
  const [feedbackText, setFeedbackText] = useState('')
  const [feedbackSent, setFeedbackSent] = useState(false)
  const [google, setGoogle] = useState(false)
  const visited = useRef(false)
  const { session, connected, expired, direct, directNotice, invite, setInvite, clockOffset } = useConnection(profile)
  const room = session?.room
  useEffect(() => { setGameplayState('idle'); setGameplayError('') }, [room?.id])
  const current = session?.profile ?? profile
  useEffect(() => { setDrafts({}) }, [current?.id, expired])
  const socialFocus = useRef<HTMLElement | null>(null)
  const openThread = modal?.kind === 'direct' ? modal.player.id : undefined
  useEffect(() => {
    if (modal?.kind === 'direct' || modal?.kind === 'friends') socialFocus.current?.focus({preventScroll:true})
  }, [modal?.kind, openThread])
  const directFriend = modal?.kind === 'direct' && session?.friends.some(({ id }) => id === modal.player.id)
  const openDirectAlert = useCallback((friend: Friend) => {
    setError('')
    setModal({ kind:'direct', player:friend })
  }, [])
  const dmAlert = useDirectAlerts(directNotice, session, openThread, openDirectAlert)

  useEffect(() => {
    if (modal?.kind === 'direct' && session && !directFriend) setModal({ kind: 'friends' })
  }, [directFriend, modal, session])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('bimasa.theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111914' : '#F5F2E8')
  }, [theme])

  async function restoreProfile() {
    setLoading(true)
    try {
      const result = await sessionRequest()
      const isCallback = new URLSearchParams(window.location.search).has('code')
      const canRestore = !result.profile && localStorage.getItem('bimasa.adult') === 'yes'
      const restored = isCallback || canRestore ? await restoreGoogleSession() : null
      setProfile(restored?.profile ?? result.profile)
      if (isCallback) {
        const url = new URL(window.location.href)
        url.searchParams.delete('code')
        history.replaceState(history.state, '', url)
      }
      setAuthError('')
    } catch (failure) {
      setAuthError(failure instanceof Error ? failure.message : 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetch('/api/config').then(async (response) => {
      if (!response.ok) throw new Error('error')
      const configuration = await response.json() as { beta?: typeof beta; supabase?: { google?: boolean } }
      setBeta(configuration.beta)
      setGoogle(Boolean(configuration.supabase?.google))
      if (!configuration.beta?.enabled || configuration.beta.admitted) await restoreProfile()
      else setLoading(false)
    }).catch(() => { void restoreProfile() })
  }, [])

  useEffect(() => {
    if (profile && connected) return
    const controller = new AbortController()
    async function updatePresence() {
      try {
        const response = await fetch('/api/presence', { signal: controller.signal })
        if (!response.ok) { setOnline(null); return }
        const payload = await response.json() as { online?: unknown }
        setOnline(typeof payload.online === 'number' ? payload.online : null)
      } catch {
        if (!controller.signal.aborted) setOnline(null)
      }
    }
    void updatePresence()
    const timer = window.setInterval(() => { void updatePresence() }, 30_000)
    return () => {
      window.clearInterval(timer)
      controller.abort()
    }
  }, [profile, connected])

  useEffect(() => {
    if (visited.current) return
    visited.current = true
    const returning = localStorage.getItem('bimasa.visited') === 'yes'
    localStorage.setItem('bimasa.visited', 'yes')
    void fetch('/api/visit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returning }), keepalive: true,
    }).catch(() => {})
  }, [])

  function show(next: Modal | null) {
    setError('')
    setModal(next)
  }

  function withGuest(next: ActionDialog) {
    if (loading) return
    setAdult(false)
    setAgeGuide(false)
    show(current ? next : { kind: 'age', next })
  }

  async function createGuest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!adult || busy || modal?.kind !== 'age') return
    setBusy(true)
    setError('')
    try {
      const { profile: result } = await createGuestSession()
      localStorage.setItem('bimasa.adult', 'yes')
      if (!result) throw new Error('error')
      setProfile(result)
      setAuthError('')
      show(modal.next)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'error')
    } finally {
      setBusy(false)
    }
  }

  const send = useCallback(async (value: Command, dismiss = false) => {
    if (value.type === 'chat.typing' || value.type === 'dm.read') return (await sendCommand(value)).ok
    if (value.type === 'game.action') {
      if (gameProcessing.current) return false
      gameProcessing.current = true
      setGameplayState('sending')
      setGameplayError('')
      try {
        let result = await sendCommand(value)
        if (!result.ok && result.error === 'ack_timeout') {
          setGameplayState('synchronizing')
          result = await sendCommand(value)
        }
        if (result.ok) setGameplayState('confirmed')
        else {
          setGameplayState('rejected')
          setGameplayError(result.error)
        }
        return result.ok
      } finally {
        gameProcessing.current = false
      }
    }
    if (processing.current) return false
    processing.current = true
    setBusy(true)
    setError('')
    try {
      const result = await sendCommand(value)
      if (!result.ok) {
        setError(result.error)
        return false
      }
      if (dismiss) setModal(null)
      return true
    } finally {
      processing.current = false
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (loading || modal || session?.queue || (beta?.enabled && !beta.admitted)) return
    const invitation = readRoomInvitation()
    if (!invitation) return
    if (invitation === 'invalid') {
      clearRoomInvitation()
      setError('invite_invalid')
      return
    }
    if (room) {
      if (room.code === invitation.code && (!invitation.inviteRoom || room.id === invitation.inviteRoom)) clearRoomInvitation()
      return
    }
    const next = { kind:'join' as const, ...invitation, viaLink:true }
    setModal(current ? next : { kind:'age', next })
  }, [beta, current, loading, modal, room, session?.queue])

  function setup(game: GameId, method: PlayMethod) {
    void fetch('/api/visit', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({event:'game_selected'})}).catch(() => {})
    withGuest({ kind: 'setup', method, game })
  }

  function start(options: QueueOptions) {
    if (modal?.kind !== 'setup') return
    const type = modal.method === 'quick' ? 'queue.join' : modal.method === 'private' ? 'room.create' : 'room.practice'
    void send({ type, ...options }, true)
  }

  async function save(fields: Pick<Profile, 'nickname' | 'avatar' | 'recentAllowed'> & { details: ProfileDetails }) {
    setBusy(true)
    setError('')
    try {
      const result = await sessionRequest('/api/profile', { ...fields, language })
      setProfile(result.profile)
      show(null)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'error')
    } finally {
      setBusy(false)
    }
  }

  async function useGoogle(link: boolean) {
    if (!link && !adult) return
    setBusy(true)
    try {
      localStorage.setItem('bimasa.adult', 'yes')
      if (modal?.kind === 'age' && modal.next.kind === 'join' && modal.next.code) {
        rememberRoomInvitation(modal.next.code, modal.next.inviteRoom)
      }
      await googleAccount(link)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'auth_failed')
    } finally {
      setBusy(false)
    }
  }

  async function findNew() {
    if (!room) return
    const options: QueueOptions = { game: room.game, mode: room.mode, capacity: room.capacity, chat: room.chat, challenges: room.challenges, language: room.language, length: room.length }
    if (await sendCommand({ type: 'room.leave' }).then(({ ok }) => ok)) {
      await send({ type: 'queue.join', ...options })
    }
  }

  function goToGames() {
    if (session?.room || session?.queue) return
    navigate('/#oyunlar')
    document.getElementById('oyunlar')?.scrollIntoView()
  }

  const errorMessage = error ? t(error, { defaultValue: t('error') }) : ''
  const count = connected ? session?.online ?? online : online
  const unreadTotal = Object.values(session?.unread ?? {}).reduce((sum, unread) => sum + unread, 0)
  const friendsLabel = unreadTotal ? t('dmUnreadFriends', { count:unreadTotal, friends:t('friends') }) : t('friends')
  const unreadBadge = unreadTotal > 0 && <span className="unread header-unread" aria-hidden="true">{unreadTotal > 99 ? '99+' : unreadTotal}</span>
  const socialOpen = modal?.kind === 'friends' || modal?.kind === 'direct'
  const modalTitle = modal?.kind === 'survey' ? 'surveyTitle' : modal?.kind === 'feedback' ? 'betaFeedback' : modal?.kind === 'age' ? 'adultTitle' : modal?.kind === 'rules' ? 'rules' : modal?.kind === 'guidelines' ? 'guidelines' : modal?.kind === 'chooser' ? 'chooseGame' : modal?.kind === 'setup' ? 'goTable' : modal?.kind === 'join' ? 'join' : modal?.kind === 'direct' ? 'directMessage' : modal?.kind === 'contact' ? 'profile' : modal?.kind
  const roomActive = room && current
  const canEvaluateTable = beta?.feedback && room?.status === 'aftergame' && (room.board?.result?.reason === 'finish' || room.board?.result?.reason === 'draw') && !room.practice && !room.casualRestart && surveySent !== `${room.id}:${room.board?.version}`
  const betaBlocked = beta?.enabled && !beta.admitted
  return (
    <>
      <a className="skip-link" href="#main">{t('skip')}</a>
      <header className="site-header">
        <div className="header-content">
          {room || session?.queue
            ? <span className="brand"><img src="/art/mark.svg" alt="" width="37" height="37"/><span>BiMasa</span></span>
            : <a href="/" className="brand" aria-label={`BiMasa · ${t('home')}`} onClick={(event) => { event.preventDefault(); navigate('/'); window.scrollTo({ top: 0 }) }}><img src="/art/mark.svg" alt="" width="37" height="37"/><span>BiMasa</span></a>}
          <nav className="site-nav" aria-label={t('rooms')}>
            {!room && !session?.queue && <button className="nav-link active" onClick={goToGames}><Gamepad2 size={17}/>{t('games')}</button>}
            <button className="nav-link" aria-label={friendsLabel} onClick={() => withGuest({ kind: 'friends' })}><UsersRound size={17}/>{t('friends')}{unreadBadge}</button>
            <button className="nav-link" onClick={() => show({ kind: 'rules' })}><CircleHelp size={17}/>{t('how')}</button>
          </nav>
          <div className="header-actions">
            {count !== null && <span className="presence" role="status"><i />{t('presence', { count })}</span>}
            <label className="language-control"><Globe2 size={18}/><select value={language} aria-label={t('language')} onChange={(event) => {
              const choice = languages.find((candidate) => candidate === event.currentTarget.value)
              if (choice) changeLanguage(choice)
            }}>{languages.map((option) => <option key={option} value={option}>{languageNames[option]}</option>)}</select><ChevronDown size={12}/></label>
            <button type="button" className="icon-button theme-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t(theme === 'dark' ? 'light' : 'dark')} title={t(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
            <button type="button" className="icon-button mobile-social-trigger" aria-label={friendsLabel} title={friendsLabel} onClick={() => withGuest({kind:'friends'})}><UsersRound size={19}/>{unreadBadge}</button>
            <button type="button" className="profile-button" onClick={() => withGuest({ kind: 'profile' })} aria-label={`${current?.nickname ?? t('guest')} · ${t('profile')}`} title={t('profile')}><Avatar size={34} animal={current?.avatar ?? 'fox'}/><span>{current?.nickname ?? t('guest')}</span><ChevronDown size={13}/></button>
          </div>
        </div>
      </header>
      {!betaBlocked && dmAlert}

      {((current && !connected) || authError || (!modal && errorMessage)) && <div className="notice" role="status">
        {(!modal && errorMessage) || (authError ? t(authError, { defaultValue: t('error') }) : expired ? t('sessionExpired') : t('offline'))}
        {(authError || expired) && <button className="quiet-button" onClick={() => { if (expired) window.location.reload(); else void restoreProfile() }}>{t('retry')}</button>}
      </div>}

      {invite && !socialOpen && <div className="notice" role="status">
        {t('friendInviteReceived', { name: invite.nickname })}
        <button className="quiet-button" onClick={() => { void send({ type: 'room.join', code: invite.code }).then((ok) => { if (ok) setInvite(null) }) }}>{t('acceptInvite')}</button>
        <button className="quiet-button" onClick={() => setInvite(null)}>{t('close')}</button>
      </div>}

      {betaBlocked ? <main id="main" className="site-main isolated">
        <section className="status-panel">
          <h1>{t('betaTitle')}</h1>
          <form className="form-stack" onSubmit={(event) => {
            event.preventDefault()
            setBetaError(false)
            setBusy(true)
            void fetch('/api/beta/access', {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ invite: betaCode }),
            }).then((response) => {
              if (!response.ok) throw new Error('beta_required')
              setBeta({ ...beta, admitted: true })
              setBetaCode('')
              return restoreProfile()
            }).catch(() => setBetaError(true)).finally(() => setBusy(false))
          }}>
            <label className="field"><span>{t('betaInvite')}</span><input value={betaCode} onChange={(event) => setBetaCode(event.target.value)} required autoComplete="off"/></label>
            <button className="button primary" disabled={busy || !betaCode.trim()}>{t('continue')}</button>
            {betaError && <p role="alert">{t('betaInvalid')}</p>}
          </form>
        </section>
      </main> : roomActive
        ? <Suspense fallback={<main id="main" className="site-main isolated" role="status">{t('loading')}</main>}>
          <Table key={room.id} room={room} player={current} friends={session.friends} requests={session.requests} language={language} command={send} busy={busy} gameplayBusy={gameplayState === 'sending' || gameplayState === 'synchronizing' || !connected} gameplayState={connected ? gameplayState : 'reconnecting'} gameplayError={gameplayError} clockOffset={clockOffset} findNew={() => { void findNew() }} evaluateTable={canEvaluateTable ? () => show({kind:'survey'}) : undefined} openDirect={player => show({ kind:'direct', player })} lobbyTransition={method => {
            const options = { game: room.game, mode: room.mode, capacity: room.capacity, chat: room.chat, challenges: room.challenges, language: room.language, length: room.length }
            void (async () => {
              if (!await send({ type: 'queue.cancel' })) return
              if (method === 'practice') await send({ ...options, type: 'room.practice', challenges: false })
              else if (method === 'invite') {
                if (await send({ ...options, type: 'room.create' })) show({ kind: 'friends' })
              } else show({ kind: 'setup', method, game: options.game })
            })()
          }} goHome={() => {
            void send({ type: 'room.leave' }).then(ok => {
              if (ok) { navigate('/'); window.scrollTo({ top: 0 }) }
            })
          }}/>
        </Suspense>
        : session?.queue
          ? <Queue queue={session.queue} clockOffset={clockOffset} busy={busy} cancel={() => { void send({ type: 'queue.cancel' }) }} transition={(method) => {
              const options = session.queue!
              void (async () => {
                if (!await send({ type: 'queue.cancel' })) return
                if (method === 'practice') await send({ ...options, type: 'room.practice', challenges: false })
                else if (method === 'invite') {
                  if (await send({ ...options, type: 'room.create' })) show({ kind: 'friends' })
                } else show({ kind: 'setup', method, game: options.game })
              })()
            }}/>
          : <Landing profile={profile} play={(game) => setup(game, 'quick')} choose={(method) => show({ kind: 'chooser', method })} join={() => withGuest({ kind: 'join' })} rules={() => show({ kind: 'rules' })} count={count}/>}



      <footer className="site-footer">
        {beta?.feedback && current && <button className="quiet-button" onClick={() => { setFeedbackSent(false); show({ kind: 'feedback' }) }}>{t('betaFeedback')}</button>}
        <span>BiMasa</span>
        <button className="quiet-button" onClick={() => show({ kind: 'rules' })}><BookOpen size={15}/>{t('rules')}</button>
        <button className="quiet-button" onClick={() => show({ kind: 'guidelines' })}>{t('guidelines')}</button>
        <button className="quiet-button" onClick={() => show({ kind: 'privacy' })}>{t('betaPrivacy')}</button>
      </footer>

      {modal && modalTitle && (!betaBlocked || modal.kind === 'rules' || modal.kind === 'guidelines' || modal.kind === 'privacy') && <Dialog key={socialOpen ? 'social' : modal.kind} className={socialOpen ? 'social-workspace' : modal.kind === 'setup' ? 'matchmaking-dialog' : undefined} animated={modal.kind === 'setup'} title={t(modalTitle === 'privacy' ? 'betaPrivacy' : modalTitle)} onClose={() => {
        if (modal.kind === 'join' || (modal.kind === 'age' && modal.next.kind === 'join')) clearRoomInvitation()
        show(null)
      }}>
        {modal.kind === 'survey' && room?.status === 'aftergame' && room.board && <BetaSurvey roomId={room.id} resultVersion={room.board.version} onSent={() => { setSurveySent(`${room.id}:${room.board?.version}`); show(null) }}/>}
        {modal.kind === 'feedback' && (feedbackSent ? <p role="status">{t('betaThanks')}</p> : <form className="form-stack" onSubmit={(event) => {
          event.preventDefault()
          setBusy(true)
          void fetch('/api/beta/feedback', {
            method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: feedbackKind, text: feedbackText }),
          }).then((response) => {
            if (!response.ok) throw new Error('error')
            setFeedbackSent(true)
            setFeedbackText('')
          }).catch(() => setError('error')).finally(() => setBusy(false))
        }}>
          <label className="field"><span>{t('betaFeedback')}</span><select value={feedbackKind} onChange={(event) => setFeedbackKind(event.target.value === 'bug' ? 'bug' : 'feedback')}><option value="feedback">{t('betaFeedback')}</option><option value="bug">{t('betaBug')}</option></select></label>
          <label className="field"><span>{t('findMessage')}</span><textarea value={feedbackText} onChange={(event) => setFeedbackText(event.target.value)} minLength={10} maxLength={1200} required/></label>
          <button className="button primary" disabled={busy}>{t('sendMessage')}</button>
        </form>)}
        {modal.kind === 'age' && <form className="form-stack" onSubmit={(event) => { void createGuest(event) }}>
          <p className="muted">{t('adultText')}</p>
          <label className="checkbox-row"><input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)}/><span>{t('adultAccept')}</span></label>
          <button type="button" className="quiet-button" aria-expanded={ageGuide} onClick={() => setAgeGuide(!ageGuide)}>{t('guidelines')} <ChevronDown size={16}/></button>
          {ageGuide && <Guidelines />}
          <button className="button primary full-width" disabled={!adult || busy}>{busy ? <LoaderCircle size={18} className="spinner"/> : <ArrowRight size={18}/>} {t('continue')}</button>
          {google && <button type="button" className="button secondary full-width" disabled={!adult || busy} onClick={() => { void useGoogle(false) }}><LogIn size={17}/>{t('googleSignIn')}</button>}
        </form>}
        {modal.kind === 'chooser' && <div className="form-stack chooser">
          {(['renk', 'okey'] satisfies GameId[]).map((game) => <button className="setup-summary" key={game} onClick={() => setup(game, modal.method)}>
            <img src={`/art/${game}.svg`} alt="" width="112" height="70"/><span><strong>{t(game)}</strong><small>{t(`${game}Players`)}</small></span><ArrowRight size={19}/>
          </button>)}
        </div>}
        {modal.kind === 'setup' && <GameSetup game={modal.game} method={modal.method} language={language} onStart={start} busy={busy || !connected}/>}
        {modal.kind === 'join' && <JoinForm initialCode={modal.code} onJoin={async code => {
          const viaLink = modal.viaLink && code === modal.code
          if (await send({ type:'room.join', code, viaLink, inviteRoom:viaLink ? modal.inviteRoom : undefined })) {
            clearRoomInvitation()
            show(null)
          }
        }} busy={busy || !connected}/>}
        {modal.kind === 'profile' && current && <><ProfileForm profile={current} busy={busy} save={(fields) => { void save(fields) }} google={google} link={() => { void useGoogle(true) }}/><AccountControls onSignedOut={() => { setProfile(null); show(null); navigate('/') }}/></>}
        {modal.kind === 'contact' && <Suspense fallback={<p role="status">{t('loading')}</p>}><ContactProfile player={modal.player} session={session}
          command={send} close={() => show({kind:'friends'})} openDirect={() => show({kind:'direct', player:modal.player})}/></Suspense>}
        {socialOpen && <div className={`social-columns ${modal.kind === 'direct' ? 'has-thread' : ''}`}>
          <aside className="social-front" aria-label={t('friends')} tabIndex={-1} ref={modal.kind === 'friends' ? socialFocus : undefined}>
            {invite && <section aria-label={t('socialInvitations')}>
              <h3>{t('socialInvitations')}</h3>
              <p>{t('friendInviteReceived', {name:invite.nickname})}</p>
              <button className="quiet-button" onClick={() => { void send({type:'room.join',code:invite.code}).then(ok=>{if(ok) setInvite(null)}) }}>{t('acceptInvite')}</button>
              <button className="quiet-button" onClick={()=>setInvite(null)}>{t('surveySkip')}</button>
            </section>}
            <h3>{t('socialConversations')}</h3>
            {session?.friends.filter(friend => (session.unread[friend.id] ?? 0) > 0 || direct[friend.id]?.messages.length).map(friend => <button type="button" key={friend.id} className="button secondary social-recent-thread" onClick={() => show({kind:'direct',player:friend})}>
              <Mail size={16}/>{friend.nickname}{(session.unread[friend.id] ?? 0) > 0 && <span className="unread">{session.unread[friend.id]}</span>}
            </button>)}
            <FriendsPanel session={session} command={send} openDirect={(player) => show({ kind: 'direct', player })} openProfile={(player) => show({ kind: 'contact', player })}/>
            <BrowserMessageSetting/>
          </aside>
          <section className="social-thread" aria-label={t('directMessage')} tabIndex={-1} ref={modal.kind === 'direct' ? socialFocus : undefined}>
            {modal.kind === 'direct' && current && directFriend ? <Suspense fallback={<p role="status">{t('loading')}</p>}>
              <DirectConversation key={modal.player.id} player={current} friend={modal.player} incoming={direct[modal.player.id]} connected={connected} command={send} onBack={() => show({ kind: 'friends' })}
                muted={Boolean(session?.mutedDirect?.includes(modal.player.id))} busy={busy} unread={session?.unread[modal.player.id] ?? 0}
                draft={drafts[modal.player.id] ?? ''} onDraft={(value) => { const id = modal.player.id; setDrafts(previous => ({...previous, [id]:value})) }}/>
            </Suspense> : <p className="muted social-empty-thread">{t('socialChooseThread')}</p>}
          </section>
        </div>}
        {modal.kind === 'guidelines' && <Guidelines />}
        {modal.kind === 'privacy' && <div className="form-stack">
          <p>{t('betaPrivacySessions')}</p><p>{t('betaPrivacyChat')}</p><p>{t('betaPrivacyEvidence')}</p>
        </div>}
        {modal.kind === 'rules' && <div className="form-stack rules-copy"><h3>{t('renk')}</h3><p>{t('renkRules')}</p><h3>{t('okey')}</h3><p>{t('okeyRules')}</p></div>}
        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      </Dialog>}
    </>
  )
}

function Guidelines() {
  const { t } = useTranslation()
  return <ul className="guidelines">{(['guideRespect', 'guidePrivate', 'guideReport'] as const).map((key) => <li key={key}>{t(key)}</li>)}</ul>
}
