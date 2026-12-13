import {useAvailableGames} from './game-availability'
import {motion, useReducedMotion} from 'motion/react'
import {serverConfiguration} from './api'
import {TeachingPreference} from './teaching-preference'
import { lazy, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent, type FormEvent, type ReactNode } from 'react'
import { ArrowRight, ChevronDown, CircleHelp, Ellipsis, Gamepad2, Globe2, LoaderCircle, Moon, Rows2, Sun, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {  goygoyCardsNeeded, goygoyMinPlayers, languages, type Command, type Friend, type GameId, type Profile, type QueueOptions, type PublicTable } from '@bimasa/shared'
import { Link, useBlocker, useLocation, useNavigate } from 'react-router-dom'
import { ChallengeAccept } from './ChallengeAccept'
import { Avatar } from './Avatar'
import { GoogleMark } from './GoogleMark'
const FriendsPanel=lazy(()=>import('./FriendsPanel').then(module=>({default:module.FriendsPanel})))
import { Dialog } from './Dialog'
import { clearRoomInvitation, readRoomInvitation, rememberRoomInvitation } from './room-invite'
import { BrowserMessageSetting, useDirectAlerts } from './DirectNotification'
import {LiveTablePreference} from './LiveTablePreference'
const LiveTableNotice=lazy(()=>import('./LiveTableNotice').then(module=>({default:module.LiveTableNotice})))
import { FollowInbox, FollowToast, FollowingList } from './FollowNotifications'
import { Landing, type PlayMethod } from './Landing'
import { MobileNavigation, tablesDestination, type MainDestination } from './MobileNavigation'
import { LanguageSelect, Navigation } from './ui/Reading'
import { GameSetup, JoinForm, Queue, languageNames } from './Lobby'
import { InstallSuggestion } from './InstallSuggestion'
import { changeLanguage } from './i18n'
import { useGameplayWakeLock } from './wake-lock'
import { preloadTable, Table, TableLoading, TableLoadBoundary } from './table-loading'
import { quickOptions, rememberQuickOptions } from './quick-play'
import { sendCommand, sessionRequest, useConnection } from './api'
import { createGuestSession, googleAccount, hasLinkedGoogle, isGoogleCallback, restoreGoogleSession } from './auth'
import './social-workspace.css'
import type { RunCommand } from './Conversation'
import type { ProfileSave } from './PlayerProfile'

const AccountControls = lazy(() => import('./AccountControls'))
const BetaSurvey = lazy(() => import('./BetaSurvey'))
const PublicProfile = lazy(() => import('./PublicProfile'))
const DailyKelime = lazy(() => import('./DailyKelime'))
const DirectConversation = lazy(() => import('./DirectConversation'))
const ProfilePreferences = lazy(() => import('./PlayerProfile').then(module => ({ default: module.ProfilePreferences })))
const FullContactProfile = lazy(() => import('./PlayerProfile').then(module => ({ default: module.FullContactProfile })))
const ContactProfile = lazy(() => import('./PlayerProfile').then(module => ({ default: module.ContactProfile })))

type InstantAction = QueueOptions | { roomId: string }

type ActionDialog =
  | { kind: 'chooser'; method: PlayMethod; beginner?: boolean }
  | { kind: 'setup'; method: PlayMethod; game: GameId; beginner?: boolean }
  | { kind: 'instant'; options: InstantAction }
  | { kind: 'profile' | 'friends' | 'daily' }
  | { kind: 'join'; code?: string; viaLink?: boolean; inviteRoom?: string; directChallenge?: boolean }
  | { kind: 'direct' | 'contact'; player: Friend }
type Modal = ActionDialog | { kind: 'rules' | 'guidelines' | 'feedback' | 'privacy' | 'survey' | 'tableSettings' } | { kind: 'age'; next: ActionDialog }

function ProfileForm({ profile, busy, save, google, link, wakeSetting, error, full }: {
  profile: Profile; busy: boolean
  save: (fields: ProfileSave) => Promise<boolean>
  google: boolean; link: () => void; wakeSetting: ReactNode; error?: string; full?: boolean
}) {
  const { t } = useTranslation()
  const [linked, setLinked] = useState(false)
  const [vibrate, setVibrate] = useState(() => localStorage.getItem('bimasa.turnVibration') === 'on')
  useEffect(() => { if (google) void hasLinkedGoogle().then(setLinked).catch(() => {}) }, [google])
  return <Suspense fallback={<p role="status">{t('loading')}</p>}><ProfilePreferences profile={profile} busy={busy} onSave={save} full={full}>
    {error && <p className="form-error" role="alert">{error}</p>}
    {wakeSetting}
    <TeachingPreference/>
    {'vibrate' in navigator && <label className="checkbox-row"><input type="checkbox" checked={vibrate} onChange={event => {
      const enabled = event.currentTarget.checked
      setVibrate(enabled)
      localStorage.setItem('bimasa.turnVibration', enabled ? 'on' : 'off')
    }}/>{t('turnVibration')}</label>}
    {google && (linked ? <p className="muted">{t('googleLinked')}</p> : <button type="button" className="button secondary full-width" disabled={busy} onClick={link}><GoogleMark/>{t('googleLink')}</button>)}
  </ProfilePreferences></Suspense>
}

export function App() {
  const gameIds = useAvailableGames()
  const reducedMotion=useReducedMotion()
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()
  const [leaveOpen, setLeaveOpen] = useState(false)
  const intentionalReload = useRef(false)
  const departingRoom = useRef<string | undefined>(undefined)
  const language = languages.find((candidate) => candidate === i18n.language) ?? 'tr'
  const [theme, setTheme] = useState(localStorage.getItem('bimasa.theme') === 'light' ? 'light' : 'dark')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [surveySent, setSurveySent] = useState<string>()
  const [personalization, setPersonalization] = useState<string>()
  const [modalOverride, setModal] = useState<Modal | null>(null)
  const [busy, setBusy] = useState(false)
  const [instant, setInstant] = useState<InstantAction | null>(null)
  const processing = useRef(false)
  const gameProcessing = useRef<{ roomId: string } | null>(null)
  const currentRoomId = useRef<string | undefined>(undefined)
  const [gameplayError, setGameplayError] = useState('')
  const [gameplayState, setGameplayState] = useState<'idle' | 'sending' | 'synchronizing' | 'confirmed' | 'rejected'>('idle')
  const [error, setError] = useState('')
  const [online, setOnline] = useState<number | null>(null)
  const presenceLoaded = useRef(false)
  const [goygoyDeckSize, setGoygoyDeckSize] = useState<number | null>(null)
  const [publicTables, setPublicTables] = useState<PublicTable[] | null>(null)
  const [adult, setAdult] = useState(false)
  const [ageGuide, setAgeGuide] = useState(false)
  const [betaFeedback, setBetaFeedback] = useState(false)
  const [feedbackKind, setFeedbackKind] = useState<'feedback' | 'bug'>('feedback')
  const [feedbackText, setFeedbackText] = useState('')
  const [feedbackSent, setFeedbackSent] = useState(false)
  const [google, setGoogle] = useState(false)
  const visited = useRef(false)
  const { session, connected, connection, rtt, expired, transportLoadFailed, direct, directReceipts, directNotice, invite, setInvite, clockOffset, lobby, friendActivity, setFriendActivity } = useConnection(profile)
  const room = session?.room
  const [discoveryLoaded,setDiscoveryLoaded]=useState(false)
  useEffect(()=>{if(room?.practice)setDiscoveryLoaded(true)},[room?.practice])
  currentRoomId.current = room?.id
  const activityFriend = session?.friendActivityEnabled && friendActivity
    ? session.friends.find(({ id }) => id === friendActivity.player) : undefined
  useEffect(() => {
    if (!friendActivity) return
    if (!activityFriend || room) { setFriendActivity(null); return }
    const timeout = window.setTimeout(() => setFriendActivity(null), Math.max(0, friendActivity.expires - Date.now() - clockOffset))
    return () => window.clearTimeout(timeout)
  }, [activityFriend?.id, clockOffset, friendActivity, room?.id, setFriendActivity])
  const currentInvite = invite && session?.friends.some(friend => friend.id === invite.by) ? invite : null
  useEffect(() => { if (invite && !currentInvite) setInvite(null) }, [currentInvite, invite, setInvite])
  useEffect(() => { setGameplayState('idle'); setGameplayError('') }, [room?.id])
  const current = session?.profile ?? profile
  const view = new URLSearchParams(location.search)
  const primaryView = view.get('view')
  const mainSurface = !room && !session?.queue && location.pathname !== '/masa'
  const socialEntry = location.state as {fromMain?: boolean; fromThreads?: boolean} | null
  const friendsRoute = mainSurface && location.pathname === '/' && primaryView === 'arkadaslar'
  const profileRoute = mainSurface && location.pathname === '/' && primaryView === 'profil'
  const profilePlayer = view.get('oyuncu')
  const routedFriend = friendsRoute && session?.friends.find(friend => friend.id === view.get('sohbet'))
  const modal: Modal | null = modalOverride ?? (current && friendsRoute
    ? routedFriend ? {kind:'direct', player:routedFriend} : {kind:'friends'}
    : null)
  const scrollTarget = primaryView === 'masalar' ? 'canli-masalar' : location.hash.slice(1)
  useEffect(() => {
    if (!mainSurface || friendsRoute) return
    if (scrollTarget) document.getElementById(scrollTarget)?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location.key, mainSurface, friendsRoute, scrollTarget])

  const finished = room?.status === 'aftergame' && (room.board?.result?.reason === 'finish' || room.board?.result?.reason === 'draw')
  const started = room?.status === 'playing' && Boolean(room.board)
  const playing = room?.status === 'playing'
  useEffect(() => {
    if (!new URLSearchParams(location.search).has('join')) return
    const challenge = readRoomInvitation()
    if (challenge && challenge !== 'invalid') rememberRoomInvitation(challenge.code, challenge.inviteRoom, challenge.directChallenge)
  }, [location.search])
  const wakeLock = useGameplayWakeLock(Boolean(playing))
  const wakeSetting = wakeLock.supported && <label className="checkbox-row"><input type="checkbox" checked={wakeLock.enabled}
    onChange={event => wakeLock.update(event.currentTarget.checked)}/>{t('keepGameplayAwake')}</label>
  const gameToLoad = room?.game
  useEffect(() => {
    if (gameToLoad) preloadTable(gameToLoad, false)
  }, [gameToLoad])
  const blocker = useBlocker(({ currentLocation, nextLocation }) =>
    playing && departingRoom.current !== room?.id && currentLocation.pathname === '/masa' && nextLocation.pathname !== '/masa')
  const confirmingLeave = playing && (leaveOpen || blocker.state === 'blocked')
  useEffect(() => {
    if (playing && departingRoom.current !== room?.id && location.pathname !== '/masa') {
      void navigate('/masa', { replace: location.pathname !== '/' })
    } else if (!room && ((connected && session) || expired) && location.pathname === '/masa' && blocker.state === 'unblocked') {
      void navigate('/', { replace:true })
    }
  }, [blocker.state, connected, expired, location.pathname, navigate, playing, room?.id, session?.profile.id])
  useEffect(() => {
    if (playing) return
    setLeaveOpen(false)
  }, [playing])
  useEffect(() => {
    if (!playing) return
    document.documentElement.classList.add('active-gameplay')
    return () => document.documentElement.classList.remove('active-gameplay')
  }, [playing])
  useEffect(() => {
    if (!playing || room?.practice) return
    function confirmUnload(event: BeforeUnloadEvent) {
      if (intentionalReload.current) return
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', confirmUnload)
    return () => window.removeEventListener('beforeunload', confirmUnload)
  }, [playing, room?.practice])
  useEffect(() => {
    if (!connected) return
    for (const name of [
      ...(started || finished ? ['first_match_started'] as const : []),
      ...(finished ? ['first_match_completed'] as const : []),
    ]) {
      const key = `bimasa.analytics.${name}`
      if (localStorage.getItem(key)) continue
      localStorage.setItem(key, 'yes')
      void sendCommand({type:'analytics', name})
    }
  }, [connected, finished, started])
  useEffect(() => {
    if (!finished || !room || !current || localStorage.getItem('bimasa.personalizeGuest') !== current.id) return
    localStorage.removeItem('bimasa.personalizeGuest')
    setPersonalization(`${current.id}:${room.id}:${room.board?.version}`)
  }, [current?.id, finished, room?.board?.version, room?.id])
  useEffect(() => { setDrafts({}) }, [current?.id, expired])
  const socialFocus = useRef<HTMLElement | null>(null)
  const openThread = modal?.kind === 'direct' ? modal.player.id : undefined
  const socialOpen = modal?.kind === 'friends' || modal?.kind === 'direct'
  useEffect(() => {
    if (modal?.kind === 'direct' || modal?.kind === 'friends') socialFocus.current?.focus({preventScroll:true})
  }, [modal?.kind, openThread])
  const directFriend = modal?.kind === 'direct' && session?.friends.find(({ id }) => id === modal.player.id)
  const openDirectAlert = useCallback((friend: Friend) => {
    setError('')
    if (mainSurface) {
      setModal(null)
      void navigate('/?view=arkadaslar&sohbet=' + encodeURIComponent(friend.id), {state:{fromMain:true}})
    } else setModal({ kind:'direct', player:friend })
  }, [mainSurface, navigate])
  const dmAlert = useDirectAlerts(directNotice, session, openThread, openDirectAlert, socialOpen)

  useEffect(() => {
    if (modalOverride?.kind === 'direct' && session && !directFriend) setModal({ kind: 'friends' })
  }, [directFriend, modalOverride, session])

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('bimasa.theme', theme)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#111914' : '#F5F2E8')
  }, [theme])

  async function restoreProfile() {
    setLoading(true)
    try {
      const result = await sessionRequest()
      setProfile(result.profile)
      const isCallback = isGoogleCallback()
      const canRestore = !result.profile && localStorage.getItem('bimasa.adult') === 'yes'
      const restored = isCallback || canRestore ? await restoreGoogleSession() : null
      setProfile(restored?.profile ?? result.profile)
      setAuthError('')
    } catch (failure) {
      setAuthError(failure instanceof Error ? failure.message : 'error')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void serverConfiguration().then(async (configuration) => {
      setBetaFeedback(configuration.beta?.feedback === true)
      setGoogle(Boolean(configuration.supabase?.google))
      await restoreProfile()
    }).catch(() => { void restoreProfile() })
  }, [])

  useEffect(() => {
    if (profile && connected && presenceLoaded.current) return
    const controller = new AbortController()
    async function updatePresence() {
      try {
        const response = await fetch('/api/presence', { signal: controller.signal })
        if (!response.ok) { setOnline(null); setPublicTables(null); return }
        const payload = await response.json() as { online?: unknown; tables?: PublicTable[]; goygoyDeckSize?: number }
        setOnline(typeof payload.online === 'number' ? payload.online : null)
        setPublicTables(payload.tables ?? null)
        presenceLoaded.current = true
        setGoygoyDeckSize(payload.goygoyDeckSize ?? 0)
      } catch {
        if (!controller.signal.aborted) { setOnline(null); setPublicTables(null) }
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
    if(next?.kind==='daily'){setModal(null);void navigate('/gunun-7si');return}
    if (mainSurface && (next?.kind === 'profile' || next?.kind === 'friends' || next?.kind === 'direct' || next?.kind === 'contact')) {
      setModal(null)
      if (friendsRoute && routedFriend && next.kind === 'friends') { backToThreads(); return }
      const destination = next.kind === 'profile' ? '/?view=profil'
        : next.kind === 'contact' ? '/?view=profil&oyuncu=' + encodeURIComponent(next.player.id)
        : next.kind === 'direct' ? '/?view=arkadaslar&sohbet=' + encodeURIComponent(next.player.id) : '/?view=arkadaslar'
      if (location.pathname + location.search !== destination) {
        const switchingThread = friendsRoute && Boolean(routedFriend) && next.kind === 'direct'
        const fromThreads = friendsRoute && !routedFriend && next.kind === 'direct'
        void navigate(destination, {
          replace: switchingThread,
          state: switchingThread ? socialEntry : {fromMain: fromThreads ? socialEntry?.fromMain : true, fromThreads},
        })
      }
      return
    }
    setModal(next)
  }

  useEffect(()=>{
    if(current && new URLSearchParams(location.search).get('social')==='1') {
      if (mainSurface) void navigate('/?view=arkadaslar', {replace:true})
      else { setModal({kind:'friends'}); void navigate(location.pathname,{replace:true}) }
    }
  },[current,location.search,location.pathname,mainSurface,navigate])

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
      localStorage.setItem('bimasa.personalizeGuest', result.id)
      setProfile(result)
      setAuthError('')
      if (modal.next.kind === 'instant') {
        setInstant(modal.next.options)
        show(null)
      } else show(modal.next)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'error')
    } finally {
      setBusy(false)
    }
  }

  const send = useCallback(async (value: Command, dismiss = false) => {
    if (value.type === 'cizgi.draft' || value.type === 'chat.typing' || value.type === 'dm.read') return (await sendCommand(value)).ok
    if (value.type === 'game.action') {
      if (gameProcessing.current?.roomId === value.roomId) return false
      const pending = { roomId: value.roomId }
      const stillPlaying = () => currentRoomId.current === pending.roomId && gameProcessing.current === pending
      gameProcessing.current = pending
      setGameplayState('sending')
      setGameplayError('')
      try {
        let result = await sendCommand(value)
        if (stillPlaying() && !result.ok && result.error === 'ack_timeout') {
          setGameplayState('synchronizing')
          result = await sendCommand(value)
        }
        if (!stillPlaying()) return result.ok
        if (result.ok) setGameplayState('confirmed')
        else {
          setGameplayState('rejected')
          setGameplayError(result.error)
        }
        return result.ok
      } finally {
        if (gameProcessing.current === pending) gameProcessing.current = null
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
    if (loading || modal || session?.queue) return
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
  }, [current, loading, modal, room, session?.queue])

  useEffect(() => {
    if (!instant || !connected || !session || processing.current) return
    setInstant(null)
    if (session.room || session.queue) return
    if ('roomId' in instant) {
      void send({ type: 'room.public.join', roomId: instant.roomId })
      return
    }
    void send({ type: 'queue.join', ...instant }).then(ok => {
      if (ok) rememberQuickOptions(instant)
    })
  }, [connected, instant, send, session])

  function playNow(game?: GameId) {
    if (loading || instant || busy || room || session?.queue) return
    const preferred = quickOptions(game)
    const options = preferred.game === 'goygoy' && (goygoyDeckSize ?? 0) < goygoyCardsNeeded(preferred.capacity ?? goygoyMinPlayers, preferred.length ?? 'standard')
      ? quickOptions('renk') : preferred
    preloadTable(options.game)
    void fetch('/api/visit', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'quick_play_clicked' }),
    }).catch(() => {})
    if (current) setInstant(options)
    else withGuest({ kind: 'instant', options })
  }

  function setup(game: GameId, method: PlayMethod, beginner?: boolean) {
    void fetch('/api/visit', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({event:'game_selected'})}).catch(() => {})
    preloadTable(game)
    withGuest({ kind: 'setup', method, game, beginner })
  }

  function start(options: QueueOptions) {
    if (modal?.kind !== 'setup') return
    preloadTable(options.game, false)
    const type = modal.method === 'quick' ? 'queue.join' : modal.method === 'private' ? 'room.create' : 'room.practice'
    void send({ type, ...options }, true).then(ok => {
      if (ok && type === 'queue.join') rememberQuickOptions(options)
    })
  }

  async function save(fields: ProfileSave) {
    setBusy(true)
    setError('')
    try {
      const result = await sessionRequest('/api/profile', { ...fields, language })
      if (current && result.profile?.nickname !== current.nickname) {
        if (localStorage.getItem('bimasa.personalizeGuest') === current.id) localStorage.removeItem('bimasa.personalizeGuest')
        setPersonalization(undefined)
      }
      setProfile(result.profile)
      return true
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'error')
      return false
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
        rememberRoomInvitation(modal.next.code, modal.next.inviteRoom, modal.next.directChallenge)
      }
      await googleAccount(link)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'auth_failed')
    } finally {
      setBusy(false)
    }
  }

  function reloadTable() {
    intentionalReload.current = true
    window.location.reload()
  }

  function cancelDeparture() {
    setLeaveOpen(false)
    setError('')
    if (blocker.state === 'blocked') blocker.reset()
  }

  async function confirmDeparture() {
    if (!await send({ type:'room.leave' })) return
    departingRoom.current = room?.id
    setLeaveOpen(false)
    show(null)
    if (blocker.state === 'blocked') blocker.proceed()
    else if (location.pathname !== '/') void navigate('/', { replace:true })
    window.scrollTo({ top:0 })
  }

  async function goHome() {
    if (playing) { setLeaveOpen(true); return }
    if (room && !await send({type:'room.leave'})) return
    if (session?.queue && !await send({type:'queue.cancel'})) return
    if (room) departingRoom.current = room.id
    show(null)
    void navigate('/')
    window.scrollTo({top:0})
  }

  function onHomeLink(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    void goHome()
  }

  const tableCommand: RunCommand = command => {
    if (playing && command.type === 'room.leave') {
      setLeaveOpen(true)
      return Promise.resolve(false)
    }
    return send(command)
  }

  async function findNew() {
    if (!room) return
    const options: QueueOptions = { game: room.game, mode: room.mode, capacity: room.capacity, cizgiPace:room.cizgiPace,cizgiMode:room.cizgiMode,cizgiTarget:room.cizgiTarget,goygoyMode:room.goygoyMode, stacking:room.stacking,circularSequences:room.circularSequences,sevenZero:room.sevenZero, kelime:room.kelime, chat: room.chat, challenges: room.challenges, language: room.language, length: room.length, beginner: room.beginner }
    if (await sendCommand({ type: 'room.leave' }).then(({ ok }) => ok)) {
      await send({ type: 'queue.join', ...options })
    }
  }

  function closeFriends() {
    setModal(null)
    if (!friendsRoute) return
    if (socialEntry?.fromThreads) {
      if (socialEntry.fromMain) void navigate(-2)
      else void navigate('/', {replace:true})
      return
    }
    if (socialEntry?.fromMain) void navigate(-1)
    else void navigate('/', {replace:true})
  }

  function backToThreads() {
    if (friendsRoute && socialEntry?.fromThreads) void navigate(-1)
    else if (friendsRoute) void navigate('/?view=arkadaslar', {replace:true,state:{fromMain:socialEntry?.fromMain}})
    else setModal({kind:'friends'})
  }

  function goToGames() {
    if (session?.room || session?.queue) return
    navigate('/#oyunlar')
    document.getElementById('oyunlar')?.scrollIntoView()
  }

  const errorMessage = error ? t(error, { defaultValue: t('error') }) : ''
  const count = connected ? session?.online ?? online : online
  const unreadFollows = session?.followNotifications?.filter(notice => !notice.read).length ?? 0
  const unreadTotal = Object.values(session?.unread ?? {}).reduce((sum, unread) => sum + unread, 0) + unreadFollows
  const friendsLabel = unreadTotal ? t(unreadFollows ? 'socialUnreadFriends' : 'dmUnreadFriends', { count:unreadTotal, friends:t('friends') }) : t('friends')
  const unreadBadge = unreadTotal > 0 && <span className="unread header-unread" aria-hidden="true">{unreadTotal > 99 ? '99+' : unreadTotal}</span>
  const safetyNotice = modal?.kind === 'guidelines' || modal?.kind === 'privacy' ? modal.kind : undefined
  const readingDialog = safetyNotice ? 'reading-dialog safety-dialog' : modal?.kind === 'rules' && !room ? 'reading-dialog rules-dialog' : undefined
  const modalTitle = modal?.kind === 'survey' ? 'surveyTitle' : modal?.kind === 'feedback' ? 'betaFeedback' : modal?.kind === 'age' ? 'adultTitle' : modal?.kind === 'rules' ? 'rules' : modal?.kind === 'guidelines' ? 'guidelines' : modal?.kind === 'chooser' ? 'chooseGame' : modal?.kind === 'setup' ? 'goTable' : modal?.kind === 'join' ? modal.directChallenge ? 'directChallengeTitle' : 'join' : modal?.kind === 'direct' ? 'directMessage' : modal?.kind === 'contact' ? 'profile' : modal?.kind
  function acceptFriendInvite() {
    if (!currentInvite) return
    void send({type:'room.join',code:currentInvite.code,inviteRoom:currentInvite.roomId}).then(ok=>{if(ok)setInvite(null)})
  }

  const roomActive = room && current
  const activeDestination: MainDestination | undefined = socialOpen || friendsRoute ? 'friends'
    : profileRoute || location.pathname.startsWith('/@') ? 'profile'
    : primaryView === 'masalar' ? 'tables' : location.pathname === '/' ? 'games' : undefined
  const mainNav = mainSurface && <MobileNavigation
    active={activeDestination}
    unreadLabel={unreadTotal ? friendsLabel : undefined}
    openFriends={() => withGuest({kind:'friends'})} openProfile={() => withGuest({kind:'profile'})}/>
  const ownProfileForm = current && <ProfileForm profile={current} error={errorMessage} busy={busy} wakeSetting={wakeSetting}
    save={save} google={google} link={() => { void useGoogle(true) }} full={profileRoute}/>
  const account = <Suspense fallback={<p role="status">{t('loading')}</p>}><AccountControls onSignedOut={() => {
    departingRoom.current = room?.id; setProfile(null); show(null); void navigate('/')
  }}/></Suspense>
  const themeToggle = <button type="button" className="icon-button theme-button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={t(theme === 'dark' ? 'light' : 'dark')} title={t(theme === 'dark' ? 'light' : 'dark')}>{theme === 'dark' ? <Sun size={19}/> : <Moon size={19}/>}</button>
  const friendsToggle = <button type="button" className="icon-button mobile-social-trigger" aria-label={friendsLabel} title={friendsLabel} onClick={() => withGuest({kind:'friends'})}><UsersRound size={19}/>{unreadBadge}</button>
  const goygoyAvailable = goygoyDeckSize === null ? undefined : goygoyDeckSize >= goygoyCardsNeeded(goygoyMinPlayers, 'quick')
  const canEvaluateTable = betaFeedback && room?.status === 'aftergame' && (room.board?.result?.reason === 'finish' || room.board?.result?.reason === 'draw') && !room.practice && !room.casualRestart && surveySent !== `${room.id}:${room.board?.version}`
  return (
    <>
      <a className="skip-link" href="#main">{t('skip')}</a>
      <header className={`site-header${playing ? " site-header-in-match" : ""}`}>
        <div className="header-content">
          <a href="/" className="brand" aria-label={`BiMasa · ${t('home')}`} onClick={onHomeLink}><img src="/art/mark.svg" alt="" width="37" height="37"/><span>BiMasa</span></a>
          <Navigation className="site-nav" label={t('mainNavigation')}>
            {!room && !session?.queue && <button type="button" className="nav-link" aria-current={activeDestination === 'games' ? 'page' : undefined} onClick={goToGames}><Gamepad2 size={17}/>{t('games')}</button>}
            {mainSurface && <Link className="nav-link" to={tablesDestination} aria-current={activeDestination === 'tables' ? 'page' : undefined}><Rows2 size={17}/>{t('discoveryTablesTab')}</Link>}
            <button type="button" className="nav-link" aria-label={friendsLabel} aria-current={activeDestination === 'friends' ? 'page' : undefined} onClick={() => withGuest({ kind: 'friends' })}><UsersRound size={17}/>{t('friends')}{unreadBadge}</button>
            <button className="nav-link" onClick={() => show({ kind: 'rules' })}><CircleHelp size={17}/>{t('how')}</button>
          </Navigation>
          <div className="header-actions">
            {count !== null && <span className="presence" role="status"><i />{t('presence', { count })}</span>}
            <div className="reading-preferences">
              <label className="language-control">
                <Globe2 size={16} aria-hidden="true"/>
                <span className="language-code" aria-hidden="true">{language.toUpperCase()}</span>
                <span className="language-name" aria-hidden="true">{languageNames[language]}</span>
                <LanguageSelect label={t('language')} value={language} languages={languages} names={languageNames} onChange={changeLanguage}/>
                <ChevronDown size={13} aria-hidden="true"/>
              </label>
              {themeToggle}
            </div>
            {friendsToggle}
            <button type="button" className="profile-button" onClick={() => withGuest({ kind: 'profile' })} aria-label={`${current?.nickname ?? t('guest')} · ${t('profile')}`} title={t('profile')}><Avatar size={34} animal={current?.avatar ?? 'fox'} appearance={current?.avatarStyle}/><span>{current?.nickname ?? t('guest')}</span><ChevronDown size={13}/></button>
          </div>
        </div>
      </header>
      {session && discoveryLoaded && <Suspense fallback={null}><LiveTableNotice key={session.profile.id} session={session} connected={connected} suppressed={Boolean(modal || confirmingLeave || gameplayState==='sending' || gameplayState==='synchronizing')} join={roomId=>send({type:'room.public.join',roomId})}/></Suspense>}
      {dmAlert}
      {session && <FollowToast key={session.profile.id} notices={session.followNotifications} enabled={connected && room?.status !== 'playing' && !modal}
        command={send} openProfile={player => show({kind:'contact', player})}/>}

      {((current && !connected && !playing) || authError || expired || transportLoadFailed || (!modal && !confirmingLeave && errorMessage)) && <div className="notice" role="status">
        {(!modal && !confirmingLeave && errorMessage) || (authError ? t(authError, { defaultValue: t('error') }) : expired ? t('sessionExpired') : transportLoadFailed ? t('tableLoadError') : t('offline'))}
        {(authError || expired || transportLoadFailed) && <button className="quiet-button" onClick={() => { if (expired || transportLoadFailed) reloadTable(); else void restoreProfile() }}>{t('retry')}</button>}
      </div>}

      {instant && !connected && <div className="notice">
        <span role="status">{t('quickConnecting')}</span>
        <button type="button" className="quiet-button" onClick={() => setInstant(null)}>{t('cancel')}</button>
      </div>}

      {activityFriend && friendActivity && !room && connected && <aside className="notice friend-activity-notice">
        <span role="status">{t('friendActivitySearching', { name:activityFriend.nickname, game:t(friendActivity.game) })}</span>
        <button type="button" className="quiet-button" onClick={() => { setFriendActivity(null); document.getElementById('live-lobby-heading')?.scrollIntoView() }}>{t('liveLobby')}</button>
        <button type="button" className="quiet-button" onClick={() => setFriendActivity(null)}>{t('surveySkip')}</button>
      </aside>}
      {currentInvite && !socialOpen && <div className="notice" role="status">
        {t('friendInviteReceived', { name: currentInvite.nickname })}
        <button className="quiet-button" onClick={acceptFriendInvite}>{t('acceptInvite')}</button>
        <button className="quiet-button" onClick={() => setInvite(null)}>{t('close')}</button>
      </div>}

      {roomActive
        ? <TableLoadBoundary key={room.id} fallback={<main id="main" className="site-main isolated">
          <div className="status-panel"><h1>{t('tableLoadError')}</h1><p>{t('tableLoadRecovery')}</p>
            <button className="button primary" onClick={reloadTable}>{t('tableReload')}</button></div>
        </main>}>
          <Suspense fallback={<TableLoading reload={reloadTable}/>}>
          <Table key={room.id} mobileTools={<>
            <a href="/" className="icon-button table-home" aria-label={`BiMasa · ${t('home')}`} onClick={onHomeLink}>
              <img src="/art/mark.svg" width="24" height="24" alt=""/>
            </a>{themeToggle}{friendsToggle}
            <button type="button" className="icon-button" aria-haspopup="dialog" aria-label={t('tableSettings')} title={t('tableSettings')} onClick={() => show({ kind: 'tableSettings' })}><Ellipsis size={20}/></button>
          </>} room={room} player={current} friends={session.friends} requests={session.requests} language={language} command={tableCommand} busy={busy} gameplayBusy={gameplayState === 'sending' || gameplayState === 'synchronizing' || !connected} gameplayState={connected ? gameplayState : 'reconnecting'} gameplayError={gameplayError} clockOffset={clockOffset} findNew={() => { void findNew() }} connection={connection} rtt={rtt} practiceSearch={session.practiceSearch} evaluateTable={canEvaluateTable ? () => show({kind:'survey'}) : undefined} openDirect={player => show({ kind:'direct', player })} lobbyTransition={method => {
            void (async () => {
              if (method === 'practice') { await send({ type: 'queue.practice', keepSearching: false }); return }
              if (!await send({ type: 'queue.cancel' })) return
              show({ kind: 'setup', method, game: room.game })
            })()
          }} goHome={() => { void goHome() }}/>
          </Suspense>
        </TableLoadBoundary>
        : location.pathname === '/masa' && (loading || (current && !session && !expired))
          ? <TableLoading restoring reload={reloadTable}/>
        : session?.queue
          ? <Queue standard={() => { void send({type:'queue.standard'}) }} practice={keepSearching => { void send({ type: 'queue.practice', keepSearching }) }} queue={session.queue} clockOffset={clockOffset} busy={busy} cancel={() => { void send({ type: 'queue.cancel' }) }} transition={(method) => {
              const options = session.queue!
              void (async () => {
                if (method === 'practice') { await send({ type: 'queue.practice', keepSearching: false }); return }
                if (!await send({ type: 'queue.cancel' })) return
                show({ kind: 'setup', method, game: options.game })
              })()
            }}/>
          : location.pathname.startsWith('/@') ? <Suspense fallback={<p role="status">{t('loading')}</p>}><PublicProfile key={location.pathname} username={location.pathname.slice(2)}/></Suspense>
          : location.pathname === '/gunun-7si' ? <Suspense fallback={<p role="status">{t('loading')}</p>}><DailyKelime profile={current} signIn={()=>withGuest({kind:'daily'})}/></Suspense>
          : profileRoute ? <main id="main" className="site-main full-profile-page">
            {loading ? <p role="status">{t('loading')}</p> : !current
              ? <div className="status-panel"><h1>{t('profile')}</h1><button className="button primary" onClick={() => withGuest({kind:'profile'})}>{t('guestContinue')}</button></div>
              : profilePlayer && profilePlayer !== current.id
                ? <Suspense fallback={<p role="status">{t('loading')}</p>}><FullContactProfile key={profilePlayer} playerId={profilePlayer} viewer={current.id} session={session} command={send}
                    close={() => void navigate('/?view=arkadaslar')} openDirect={player => show({kind:'direct',player})}/></Suspense>
                : <div key={current.id}>{ownProfileForm}<div className="profile-account">{account}</div></div>}
          </main>
          : <Landing friends={session?.friends} openFriends={friend=>withGuest(friend ? {kind:'contact',player:friend} : {kind:'friends'})} goygoyAvailable={goygoyAvailable} profile={profile} play={(game) => setup(game, 'quick')} instant={playNow} instantPending={Boolean(instant) || busy || loading} tables={connected ? lobby : publicTables} watchPlayers={session?.publicWatches} joinPublic={roomId => {
              if (loading || instant || busy) return
              const game = (connected ? lobby : publicTables)?.find(table => table.id === roomId)?.game
              if (game) preloadTable(game)
              if (current) setInstant({ roomId })
              else withGuest({ kind: 'instant', options: { roomId } })
            }} choose={(method, beginner) => show({ kind: 'chooser', method, beginner })} join={() => withGuest({ kind: 'join' })} rules={() => show({ kind: 'rules' })} count={count}/>}



      {finished && personalization === `${current?.id}:${room?.id}:${room?.board?.version}` && <aside className="site-main install-suggestion">
        <p>{t('personalizePrompt')}</p>
        <button type="button" className="quiet-button" onClick={() => show({kind:'profile'})}>{t('personalizeGuest')}</button>
      </aside>}
      <InstallSuggestion engaged={finished} available={!loading && !modal && (room?.status === 'aftergame' || (!room && location.pathname !== '/masa')) && !session?.queue}/>
      {!playing && <footer className="site-footer">
        <a href="/" onClick={onHomeLink}><img src="/art/mark.svg" width="26" height="26" alt=""/>BiMasa</a>
        <div className="information-actions">
          {betaFeedback && current && <button className="quiet-button" onClick={() => { setFeedbackSent(false); show({ kind: 'feedback' }) }}>{t('betaFeedback')}</button>}
          <button className="quiet-button" onClick={() => show({ kind: 'rules' })}>{t('rules')}</button>
          <button className="quiet-button" onClick={() => show({ kind: 'guidelines' })}>{t('guidelines')}</button>
          <button className="quiet-button" onClick={() => show({ kind: 'privacy' })}>{t('betaPrivacy')}</button>
        </div>
      </footer>}

      {confirmingLeave && <Dialog title={t(room?.practice ? 'leavePracticeTitle' : 'leaveMatchTitle')}
        onClose={() => { if (!busy) cancelDeparture() }} className="leave-match-dialog">
        <div className="form-stack">
          <p>{t(room?.practice ? 'leavePracticeBody' : 'leaveMatchBody')}</p>
          <button type="button" autoFocus className="button primary full-width" disabled={busy} onClick={cancelDeparture}>{t('returnToGame')}</button>
          <button type="button" className="quiet-button leave-destructive" disabled={busy} onClick={() => { void confirmDeparture() }}>{t('leave')}</button>
          {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
        </div>
      </Dialog>}
      {!socialOpen && mainNav}
      {!confirmingLeave && modal && modalTitle && <Dialog key={socialOpen ? 'social' : modal.kind} className={readingDialog ?? (socialOpen ? 'social-workspace' + (modal.kind === 'direct' ? ' social-active-thread' : '') : modal.kind === 'setup' ? 'matchmaking-dialog' : modal.kind === 'contact' || modal.kind === 'profile' ? 'player-preview' : undefined)} animated={modal.kind === 'setup' || modal.kind === 'profile'} accessibleLabel={modal.kind === 'direct' ? t('directMessage') : undefined} title={t(socialOpen ? 'friends' : modalTitle === 'privacy' ? 'betaPrivacy' : modalTitle)}
        headingIcon={safetyNotice ? <img src="/art/community-post.svg" width="80" height="56" alt=""/> : socialOpen && <UsersRound size={25}/>}
        headingContent={socialOpen && <>
          <span className="social-header-tagline">{t('discoveryFriendsText')}</span>
          <img className="social-header-art" src="/art/workspace-friends.webp" width="140" height="80" alt=""/>
          <span className="presence social-presence"><i/>{t('presence',{count:session?.friends.filter(friend => friend.connected).length ?? 0})}</span>
        </>} onClose={() => {
        if (modal.kind === 'join' || (modal.kind === 'age' && modal.next.kind === 'join')) clearRoomInvitation()
        if (socialOpen) closeFriends()
        else show(null)
      }}>
        {modal.kind === 'tableSettings' && <div className="form-stack">
          <label className="field"><span>{t('language')}</span>
            <LanguageSelect label={t('language')} value={language} languages={languages} names={languageNames} onChange={changeLanguage}/>
          </label>
          {themeToggle}
          {wakeSetting}
          <TeachingPreference/>
          <button type="button" className="quiet-button" onClick={() => show({ kind: 'profile' })}>{t('profile')}</button>
          <button type="button" className="quiet-button" onClick={() => show({ kind: 'rules' })}>{t('rules')}</button>
          {betaFeedback && current && <button type="button" className="quiet-button" onClick={() => {
            setFeedbackSent(false)
            show({ kind: 'feedback' })
          }}>{t('betaFeedback')}</button>}
        </div>}
        {modal.kind === 'survey' && room?.status === 'aftergame' && room.board && <Suspense fallback={<p role="status">{t('loading')}</p>}><BetaSurvey roomId={room.id} resultVersion={room.board.version} onSent={() => { setSurveySent(`${room.id}:${room.board?.version}`); show(null) }}/></Suspense>}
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
          {modal.next.kind === 'join' && modal.next.directChallenge && <strong>{t('directChallengeTitle')}</strong>}
          <p className="muted">{t('adultText')}</p>
          <label className="checkbox-row"><input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)}/><span>{t('adultAccept')}</span></label>
          <button type="button" className="quiet-button" aria-expanded={ageGuide} onClick={() => setAgeGuide(!ageGuide)}>{t('guidelines')} <ChevronDown size={16}/></button>
          {ageGuide && <Guidelines />}
          <button className="button primary full-width" disabled={!adult || busy}>{busy ? <LoaderCircle size={18} className="spinner"/> : <ArrowRight size={18}/>} {t('guestContinue')}</button>
          {google && <button type="button" className="button secondary full-width" disabled={!adult || busy} onClick={() => { void useGoogle(false) }}><GoogleMark/>{t('googleSignIn')}</button>}
        </form>}
        {modal.kind === 'chooser' && <div className="form-stack chooser">
          {gameIds.filter(game => !modal.beginner || game !== 'goygoy').map((game) => <motion.button initial={{opacity:0,x:reducedMotion?0:-6}} animate={{opacity:1,x:0}} transition={{duration:reducedMotion?0:.16}} whileTap={reducedMotion?undefined:{scale:.99}} className="setup-summary" key={game} disabled={game === "goygoy" && goygoyAvailable === false} onClick={() => setup(game, modal.method, modal.beginner)}>
            <img src={`/art/${game}.svg`} alt="" width="112" height="70"/><span><strong>{t(game)}</strong><small>{t(game === "goygoy" && goygoyAvailable === false ? "goygoy_deck" : `${game}Players`)}</small></span><ArrowRight size={19}/>
          </motion.button>)}
        </div>}
        {modal.kind === 'setup' && <GameSetup goygoyDeckSize={goygoyDeckSize} game={modal.game} method={modal.method} language={language} defaults={modal.method === 'quick' ? { ...quickOptions(modal.game, language), ...(modal.beginner && { beginner:true }) } : undefined} onStart={start} busy={busy || !connected}/>}
        {modal.kind === 'join' && modal.directChallenge && modal.code && modal.inviteRoom && <ChallengeAccept
          code={modal.code} roomId={modal.inviteRoom} busy={busy} accept={() => {
            void send({type:'room.join', code:modal.code!, inviteRoom:modal.inviteRoom, viaLink:true, directChallenge:true}).then(ok => {
              if (ok) { clearRoomInvitation(); show(null) }
            })
          }} back={() => { clearRoomInvitation(); show(null); goToGames() }}
          practice={() => { clearRoomInvitation(); show({ kind:'chooser', method:'practice' }) }}/>}
        {modal.kind === 'join' && !modal.directChallenge && <JoinForm initialCode={modal.code} onJoin={async code => {
          const viaLink = modal.viaLink && code === modal.code
          if (await send({ type:'room.join', code, viaLink, inviteRoom:viaLink ? modal.inviteRoom : undefined })) {
            clearRoomInvitation()
            show(null)
          }
        }} busy={busy || !connected}/>}
        {modal.kind === 'profile' && current && <>{ownProfileForm}{account}</>}
        {modal.kind === 'contact' && <Suspense fallback={<p role="status">{t('loading')}</p>}><ContactProfile player={modal.player} session={session}
          command={send} close={() => show({kind:'friends'})}
          openDirect={() => show({kind:'direct', player:modal.player})}/></Suspense>}
        {socialOpen && <div className={`social-columns ${modal.kind === 'direct' ? 'has-thread' : ''}`}>
          <aside className="social-front" aria-label={t('friends')} tabIndex={-1} ref={modal.kind === 'friends' ? socialFocus : undefined}>
            {currentInvite && currentInvite.by !== openThread && <section className="social-sidebar-invite" aria-label={t('socialInvitations')}>
              <h3>{t('socialInvitations')}</h3>
              <p>{t('friendInviteReceived', {name:currentInvite.nickname})}</p>
              <button className="quiet-button" onClick={acceptFriendInvite}>{t('acceptInvite')}</button>
              <button className="quiet-button" onClick={()=>setInvite(null)}>{t('surveySkip')}</button>
            </section>}
            <Suspense fallback={<p role="status">{t('loading')}</p>}><FriendsPanel session={session} selected={modal.kind === 'direct' ? modal.player.id : undefined} command={send} openDirect={(player) => show({ kind: 'direct', player })} openProfile={(player) => show({ kind: 'contact', player })}/></Suspense>
            <details className="social-secondary"><summary>{t('socialConnections')}</summary>
            <FollowInbox notices={session?.followNotifications} command={send} openProfile={player => show({kind:'contact', player})}/>
            {session && <FollowingList viewer={session.profile.id}
              revision={session.followNotifications?.filter(notice => notice.following).map(notice => notice.id).join(',') ?? ''}
              openProfile={player => show({kind:'contact', player})}/>}
            </details>
            <details className="social-settings"><summary>{t('socialSettings')}</summary>
            <label className="checkbox-row"><input type="checkbox" checked={session?.readReceiptsEnabled !== false} disabled={busy || !connected} onChange={event=>{void send({type:'dm.receipts',enabled:event.currentTarget.checked})}}/>{t('readReceiptSetting')}</label>
            <p className="muted">{t('readReceiptDescription')}</p>
            <div className="browser-message-setting">
              <label className="checkbox-row">
                <input type="checkbox" checked={session?.friendActivityEnabled === true} disabled={busy || !connected}
                  aria-describedby="friend-activity-description" onChange={event => {
                    const enabled = event.currentTarget.checked
                    void send({type:'friend.activity', enabled})
                    if (!enabled) setFriendActivity(null)
                  }}/>{t('friendActivitySetting')}
              </label>
              <p className="muted" id="friend-activity-description">{t('friendActivityDescription')}</p>
            </div>
            {session && <LiveTablePreference key={session.profile.id} player={session.profile.id}/>}
            <BrowserMessageSetting/>
            </details>
          </aside>
          <section className="social-thread" aria-label={t('directMessage')} tabIndex={-1} ref={modal.kind === 'direct' ? socialFocus : undefined}>
            {modal.kind === 'direct' && current && directFriend ? <Suspense fallback={<p role="status">{t('loading')}</p>}>
              <DirectConversation key={modal.player.id} player={current}
                inviteCard={currentInvite && currentInvite.by === modal.player.id ? <section className="social-invite-card" aria-label={t('socialInvitations')}>
                  <img src="/art/workspace-profile.webp" width="104" height="58" alt=""/>
                  <p>{t('friendInviteReceived',{name:currentInvite.nickname})}</p>
                  <button className="button primary" disabled={busy} onClick={acceptFriendInvite}>{t('acceptInvite')}</button>
                  <button type="button" className="quiet-button" onClick={()=>setInvite(null)}>{t('close')}</button>
                </section> : undefined}
                canInvite={room?.status === 'waiting' && room.players.length < room.capacity && Boolean(room.code) && directFriend.connected} friend={directFriend} incoming={direct[modal.player.id]} receiptUpdate={directReceipts[modal.player.id]} receiptsEnabled={session?.readReceiptsEnabled} connected={connected} command={send} onBack={backToThreads} onFullProfile={mainSurface ? () => show({kind:'contact',player:directFriend}) : undefined}
                muted={Boolean(session?.mutedDirect?.includes(modal.player.id))} busy={busy} unread={session?.unread[modal.player.id] ?? 0}
                draft={drafts[modal.player.id] ?? ''} onDraft={(value) => { const id = modal.player.id; setDrafts(previous => ({...previous, [id]:value})) }}/>
            </Suspense> : <div className="social-empty-thread"><img src="/art/workspace-friends.webp" alt="" width="220" height="126"/><h2>{t('conversations')}</h2><p>{t('socialChooseThread')}</p></div>}
          </section>
        </div>}
        {socialOpen && mainNav}
        {safetyNotice && <SafetyNotice kind={safetyNotice} />}
        {modal.kind === 'rules' && <div className="form-stack rules-copy">{gameIds.map(game =>
          <section key={game}><img src={`/art/${game}.svg`} width="54" height="40" alt=""/>
            <div><h3>{t(game)}</h3><p>{t(`${game}Rules`)}</p>{game==='renk' && <p>{t(room?.game==='renk' && room.board?.kind==='renk' && !room.board.stacking ? 'stackingOff' : 'stackingDescription')}</p>}{game==='okey' && <p>{t(room?.game==='okey' && room.board?.kind==='okey' && !room.board.circularSequences ? 'circularTraditional' : 'circularDescription')}</p>}</div></section>)}</div>}
        {errorMessage && <p className="form-error" role="alert">{errorMessage}</p>}
      </Dialog>}
    </>
  )
}

const safetyTopics = {
  guidelines: [
    ['respectTitle', 'guideRespect'],
    ['personalDetailsTitle', 'guidePrivate'],
    ['reportTitle', 'guideReport'],
  ],
  privacy: [
    ['sessionsTitle', 'betaPrivacySessions'],
    ['retentionTitle', 'betaPrivacyChat'],
    ['reviewTitle', 'betaPrivacyEvidence'],
  ],
} as const

function SafetyNotice({ kind }: { kind: keyof typeof safetyTopics }) {
  const { t } = useTranslation()
  return <div className="safety-notice">
    {safetyTopics[kind].map(([title, body], index) => <section key={body}>
      <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
      <h3>{t(title)}</h3>
      <p>{t(body)}</p>
    </section>)}
  </div>
}

function Guidelines() {
  const { t } = useTranslation()
  return <ul className="guidelines">{safetyTopics.guidelines.map(([, key]) => <li key={key}>{t(key)}</li>)}</ul>
}
