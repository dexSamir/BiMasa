import {TeachingPreference} from './teaching-preference'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {motion, useReducedMotion} from 'motion/react'
import { Ban, Gamepad2, UsersRound, Layers3, Maximize2, Minimize2, Repeat2, ArrowRight, Crown, Clock3, DoorOpen, Ellipsis, Check, House, Flag, MessageCircle, RotateCw, SmilePlus, Sparkles, Trophy, UserRoundPlus, Volume2, VolumeX } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { goygoyMinPlayers, lobbyCanStart, roomResultPlayers } from '@bimasa/shared'
import type { Color, TableMove, Friend, FriendRequest, GameAction, GameId, GameResult, GameView, Language, PlayerIdentity, Profile, RoomView, Seat } from '@bimasa/shared'
import { prompts } from '@bimasa/i18n'
import { Avatar, AvatarClock } from './Avatar'
import { workspaceGameArt } from './workspace-art'
import { SpectatorConsent } from './Spectator'
import { ResultShare } from './ResultShare'
import { CardTower } from './CardTower'
import { BlockButton, ReportDialog, RoomChat, type RunCommand } from './Conversation'
import { Dialog } from './Dialog'
import { ProfileOverview } from './PlayerProfile'
import { CizgiBoard,CizgiStories,KelimeBoard, GoygoyBoard, GoygoyResults, OkeyBoard, RenkBoard, WinningRack } from './table-loading'
import { WaitingRoom } from './Lobby'
import { animateTableMove, readTableMotion, type TableMotionFrame } from './table-motion'
import { ReactionBubble } from './TableReactionBubble'
import { TableSpeechBubbles } from './TableSpeechBubbles'
import { useChatTheme } from './chat-theme'
import { OpponentHand } from './UnoPieces'
import { UnoCall } from './UnoCall'
import { AftergameChallenge, CommonGround, CompactAnswer, MomentAnswer, PlayerReactions } from './SocialMoments'
import './table.css'
import './uno.css'
import './aftergame.css'
import './mobile-gameplay.css'

import type { ConnectionState } from './api'
import {goygoySeat} from './goygoy-seats'
import { audioEnabled, moveSound, setTableAudio, unlockTableAudio, type TableCue } from './table-sound'

type MoveCue = {
  text: string
  version: number
  effect?: 'skip' | 'reverse' | 'draw2' | 'wild4' | 'wild' | 'uno' | 'declare'
  target?: string
  color?: Color
  amount?: number
  pending?: boolean
}

function freshMoves(board: GameView, previous: TableMotionFrame | null, firstDeal: boolean) {
  if (!previous) return firstDeal && board.move ? [board.move] : []
  const known = previous.board.version
  if (previous.board.kind !== board.kind || board.version <= known) return []
  const moves = board.kind === 'renk' ? [...(board.moves ?? []), ...(board.move ? [board.move] : [])] : board.move ? [board.move] : []
  return [...new Map(moves.filter(move => move.version > known && move.version <= board.version)
    .map(move => [move.version, move])).values()].sort((a, b) => a.version - b.version)
}

function Timer({ deadline, clockOffset = 0, duration }: { deadline: number | null; clockOffset?: number; duration?: number }) {
  const { t } = useTranslation()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!deadline) return
    const interval = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(interval)
  }, [deadline])
  if (!deadline) return null
  const time = Math.min(duration ? duration / 1000 : Infinity, Math.max(0, Math.ceil((deadline - now - clockOffset) / 1000)))
  return <span className={`turn-time ${time <= 5 ? 'urgent' : ''}`} style={duration ? {'--turn-progress':`${Math.min(100,Math.max(0,(deadline-now-clockOffset)/duration*100))}%`} as CSSProperties : undefined} title={t('timeLeft', { count: time })} aria-label={t('timeLeft', { count: time })}><Clock3 size={16}/>{time}s</span>
}

function roomTitle(result: GameResult | null | undefined, room: RoomView, t: TFunction) {
  if(room.game==='cizgi'&&room.cizgiMode!=='score'&&result?.reason!=='abandoned')return t('cizgiCompleted')
  if (result?.reason === 'abandoned') return t('abandoned')
  if (room.game==='kelime'&&room.kelime?.mode==='party'&&result?.reason==='draw') return t('roundDraw')
  if (!result?.winners.length) return t('roundDraw')
  const roster = roomResultPlayers(room)
  const names = result.winners.map(id => roster.find(player => player.id === id)?.nickname).filter(Boolean)
  if (!names.length) return t('gameOver')
  return names.length === 1 ? t('winner', { name: names[0] }) : t('winners', { names: names.join(' · ') })
}

function ScoreList({ board, room }: { board: GameView; room: RoomView }) {
  const { t, i18n } = useTranslation()
  const number = new Intl.NumberFormat(i18n.language, {maximumFractionDigits:2})
  const winners = (board.result ?? board.roundResult)?.winners ?? []
  return <ul className="score-list" aria-label={t(board.kind === "kelime" && !board.party ? "kelimeRanking" : "scores")}>
    {[...roomResultPlayers(room)].sort((a,b) => board.kind === 'kelime' ? board.ranking.indexOf(a.id)-board.ranking.indexOf(b.id) : board.kind==='cizgi' ? (board.scores[b.id]??0)-(board.scores[a.id]??0) : 0).map((player,index) => <li key={player.id}>
      {board.kind === 'kelime' && <small>{index + 1}.</small>}
      <Avatar animal={player.avatar} appearance={player.avatarStyle} size={30}/><span>{player.nickname}</span>{winners.includes(player.id) && <Trophy size={15}/>}<strong>{number.format(board.scores[player.id] ?? 0)}</strong>
    </li>)}
  </ul>
}

function Prompts({ room, kind, language, command, chat, player, canShare = true, isHost = false }: {
  room: RoomView; player: string; kind: 'icebreaker' | 'winner' | 'revenge'; language: Language
  command: RunCommand; chat: (prompt?: number) => void; canShare?: boolean; isHost?: boolean
}) {
  const { t } = useTranslation()
  const [candidate, setCandidate] = useState<number | null>(null)
  const answered = room.prompt !== null && room.messages.some(message => message.prompt === room.prompt && message.author.id === player)
  const previousAnswered = useRef(answered)
  const [completion, setCompletion] = useState(false)
  useEffect(() => {
    const fresh = answered && !previousAnswered.current
    previousAnswered.current = answered
    if (!fresh) { setCompletion(false); return }
    setCompletion(true)
    const timer = window.setTimeout(() => setCompletion(false), 1800)
    return () => window.clearTimeout(timer)
  }, [answered])
  const active = !room.promptHidden && !answered && room.prompt !== null ? prompts[room.prompt] : undefined
  const suggested = room.status !== 'aftergame' && room.prompt === null && room.socialMoments
    ? prompts[150] ?? prompts.find(prompt => prompt.quickAnswers?.[language]?.length)
    : undefined
  const selected = candidate !== null ? prompts[candidate] : suggested
  const heading = kind === 'winner' ? 'winnerQuestion' : kind === 'revenge' ? 'loserRevenge' : 'icebreaker'
  function suggest() {
    const blocked = new Set([room.prompt, candidate])
    const available = prompts.filter(({ id }) => !blocked.has(id))
    setCandidate(available[Math.floor(Math.random() * available.length)]?.id ?? null)
  }

  if ((room.promptHidden || answered) && candidate === null) return canShare
    ? <div className="prompt-complete">{completion && <p role="status" className="muted"><Check size={14}/>{t('promptCompleted')}</p>}
      <button type="button" className="quiet-button new-conversation-prompt" onClick={suggest}><Sparkles size={16}/>{t('newPrompt')}</button></div> : null
  return <div className="prompt-card moment-card">
    <h3><Sparkles size={17} aria-hidden="true"/>{t(room.promptKind === 'winner' ? 'winnerQuestion' : room.promptKind === 'revenge' ? 'loserRevenge' : heading)}</h3>
    <CommonGround room={room}/>
    {active && <p>{active.text[language]}</p>}
    {selected && selected.id !== active?.id && <p>{selected.text[language]}</p>}
    {active && room.socialMoments && <CompactAnswer key={active.id} compact={room.status === 'aftergame'}><MomentAnswer choices={active.quickAnswers?.[language]}
      draftKey={`bimasa.moment.${player}.${room.id}.${active.id}`} share={async text => {
        const ok = await command({ type:'chat.send', text, prompt:active.id })
        if (ok) chat()
        return ok
      }}/></CompactAnswer>}
    <div className="play-controls">
      {active && (!room.socialMoments || room.status !== 'aftergame') && <button className="quiet-button" onClick={() => chat(active.id)}><MessageCircle size={16}/>{t('reply')}</button>}
      {active && <button className="quiet-button" onClick={() => { void command({ type: 'prompt.dismiss' }) }}>{t('promptSkip')}</button>}
      {active && isHost && <button className="quiet-button" onClick={() => { void command({ type: 'prompt.clear' }) }}>{t('clearPrompt')}</button>}
      {canShare && <button className="quiet-button" onClick={suggest}>{t('newPrompt')}</button>}
      {canShare && selected && <button className="button secondary" onClick={() => {
        void command({ type: 'prompt.choose', kind, prompt: selected.id }).then((ok) => { if (ok) setCandidate(null) })
      }}>{t('promptSelect')}</button>}
    </div>
  </div>
}

function TableQuickReactions({ targets, turn, command, onClose }: {
  targets: Seat[]; turn?: string; command: RunCommand; onClose: () => void
}) {
  const { t } = useTranslation()
  const [selected, setSelected] = useState<string>()
  const target = targets.find(seat => seat.id === selected) ?? targets.find(seat => seat.id === turn) ?? targets[0]
  if (!target) return null
  return <div id="table-quick-reactions" className="table-quick-reactions" onKeyDown={event => {
    if (event.key !== 'Escape') return
    event.stopPropagation()
    onClose()
  }}>
    {targets.length > 1 && <select aria-label={t('reactionTarget')} value={target.id} onChange={event => setSelected(event.currentTarget.value)}>
      {targets.map(seat => <option key={seat.id} value={seat.id}>{seat.nickname}</option>)}
    </select>}
    <PlayerReactions key={target.id} target={target} command={command}/>
  </div>
}

function PlayerMenu({ player, viewer, close, command, inGame, aftergame, liked, isFriend, request, openDirect, unavailable, reactionAvailable, anchor }: {
  player: Seat; viewer: string; close: () => void; command: RunCommand; inGame: boolean; aftergame: boolean; liked: boolean; isFriend: boolean; request?: FriendRequest; openDirect: () => void; unavailable: boolean; reactionAvailable: boolean
  anchor?: HTMLElement
}) {
  const { t } = useTranslation()
  const [reportOpen, setReportOpen] = useState(false)
  const [award, setAward] = useState('')
  const [awardSent, setAwardSent] = useState(false)
  const [reported, setReported] = useState(false)
  const title = t(inGame ? 'playerProfileTitle' : 'playerActions', { name:player.nickname })
  const connectionPending = !request?.incoming && (Boolean(request) || (aftergame && liked))
  const connectionAction = request?.incoming ? 'friend.accept' : aftergame ? 'social.like' : 'friend.request'
  return <Dialog title={title} onClose={close} className="player-preview" animated={inGame} anchor={anchor}>
    <div className="form-stack">
      <ProfileOverview player={player} viewer={viewer} bot={player.bot} unavailable={unavailable} inGame={inGame} online={player.connected} command={command}/>
      {!player.bot && !unavailable && <>
        {reactionAvailable && <PlayerReactions target={player} command={command}/>}
        {isFriend && inGame && <span className="profile-friend-status"><Check size={15} aria-hidden="true"/>{t('profileAlreadyFriends')}</span>}
        {isFriend && <button type="button" className="button primary" onClick={openDirect}><MessageCircle size={16}/>{t('directMessage')}</button>}
        {!isFriend && <button className="button secondary" disabled={connectionPending}
          onClick={() => void command({ type:connectionAction, player:player.id })}>
          <UserRoundPlus size={16} aria-hidden="true"/>{t(request?.incoming ? 'friendAccept' : connectionPending ? 'requestPending' : 'friendRequest')}
        </button>}
        {aftergame && <form className="form-stack" onSubmit={(event) => {
          event.preventDefault()
          void command({ type: 'award.send', player: player.id, award: Number(award) }).then((ok) => { if (ok) setAwardSent(true) })
        }}><label className="field"><span>{t('award')}</span><select value={award} onChange={(event) => setAward(event.target.value)}>
          <option value="" disabled>{t('award')}</option>
          {[0, 1, 2, 3].map((choice) => <option value={choice} key={choice}>{t(`award${choice}`)}</option>)}
        </select></label><button className="button secondary" disabled={award === '' || awardSent}>{t(awardSent ? 'awardSent' : 'award')}</button></form>}
        <details className="profile-details">
          <summary>{t('profileMoreActions')}</summary>
          <div className="profile-safety-actions">
          <button className={inGame ? 'quiet-button' : 'button secondary'} onClick={() => { void command({ type: 'social.mute', player: player.id }).then((ok) => { if (ok) close() }) }}><VolumeX size={16}/>{t('mutePlayer')}</button>
          <BlockButton name={player.nickname} player={player.id} command={async (value) => { const ok = await command(value); if (ok) close(); return ok }}/>
          {reported ? <p role="status" className="muted">{t('reported')}</p> : <button className="quiet-button" onClick={() => setReportOpen(true)}><Flag size={16}/>{t('report')}</button>}
          </div>
        </details>
      </>}
    </div>
    {reportOpen && <ReportDialog onClose={() => setReportOpen(false)} onReport={async (reason) => { const ok = await command({ type: 'social.report', player: player.id, reason }); if (ok) setReported(true); return ok }}/>}
  </Dialog>
}

function AftergameParticipants({ room, player, friends, requests, openPlayer }: {
  room: RoomView; player: Profile; friends: Friend[]; requests: FriendRequest[]; openPlayer: (seat: Seat, anchor: HTMLElement) => void
}) {
  const { t } = useTranslation()
  return <ul className="aftergame-participants" aria-label={t('aftergameParticipants')}>
    {room.players.map(seat => {
      const friend = friends.some(item => item.id === seat.id)
      const pending = room.liked.includes(seat.id) || requests.some(item => item.player.id === seat.id)
      const connection = friend ? t('profileAlreadyFriends') : pending ? t('requestPending') : undefined
      const title = t('playerActions', { name:seat.nickname })
      return <li key={seat.id}>
        {seat.id === player.id ? <span className="aftergame-participant" data-speech-seat={seat.id} title={seat.nickname}>
          <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={30} square/>
          <span className="sr-only">{seat.nickname}{seat.bot && ' · ' + t('bot')}</span>
        </span> : <button type="button" className="aftergame-participant" data-speech-seat={seat.id} aria-label={title} aria-haspopup="dialog" title={title}
          aria-describedby={connection ? `aftergame-player-${seat.id}` : undefined} onClick={event => openPlayer(seat, event.currentTarget)}>
          <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={30} square/>
          {connection && <span className="aftergame-connection" aria-hidden="true">{friend ? <Check size={10}/> : <Clock3 size={10}/>}</span>}
          {connection && <span id={`aftergame-player-${seat.id}`} className="sr-only">{connection}</span>}
        </button>}
      </li>
    })}
  </ul>
}

function minimumSeats(game: GameId) {
  return game === 'okey' ? 4 : game === 'goygoy' ? goygoyMinPlayers : 2
}

function AftergameActivity({ room, player, command, language, openChat, busy }: {
  room: RoomView; player: Profile; command: RunCommand; language: Language; openChat: (prompt?: number) => void; busy: boolean
}) {
  const { t } = useTranslation()
  const [activity, setActivity] = useState<{ poll: number; showChallenge: boolean }>()
  const result = room.board?.result
  const poll = room.switchPollUntil
  const nextGame = room.switchPollGame
  const humans = room.players.filter(seat => !seat.bot)
  const canVote = nextGame && room.switchGames?.includes(nextGame)
  const challenge = room.aftergameChallenge
  const hasChallenge = Boolean(challenge || room.socialMoments)
  const showChallenge = !poll || hasChallenge && (activity?.poll === poll ? activity.showChallenge : challenge?.stage === 'active')
  const switchCount = humans.filter(seat => room.switchVotes?.[seat.id] === nextGame).length
  const stayCount = humans.filter(seat => room.switchVotes?.[seat.id] === room.game).length
  const choice = room.switchVotes?.[player.id]

  function showAnswers() {
    if (!challenge?.challengeId) return
    const message = room.messages.findLast(item => item.challenge?.id === challenge.challengeId)
    const element = message && document.getElementById(`chat-message-${message.id}`)
    element?.focus({ preventScroll:true })
    element?.scrollIntoView({ block:'nearest' })
  }

  if (!hasChallenge && !poll) return null

  const kind = result?.winners.length ? result.winners.includes(player.id) ? 'winner' : 'revenge' : 'icebreaker'
  const nomination = room.mode === 'teams' && kind === 'revenge' && !room.revengeRepresentative
  const canShare = room.mode !== 'teams' || kind !== 'revenge' || room.revengeRepresentative === player.id
  return <div className="aftergame-system" aria-live="off">
    <div className="aftergame-system-meta">
      <span><Sparkles size={14} aria-hidden="true"/>BiMasa</span>
      {poll && hasChallenge && <button type="button" className="quiet-button"
        onClick={() => setActivity({poll, showChallenge:!showChallenge})}>
        {t(showChallenge ? 'switchPollSee' : challenge ? 'challengeTitle' : 'momentTitle')}
      </button>}
    </div>
    {hasChallenge && <div hidden={!showChallenge}>
      {challenge ? <AftergameChallenge room={room} player={player.id} language={language} command={command} showAnswers={showAnswers} busy={busy}/>
        : nomination && room.prompt === null ? <section className="prompt-card moment-card">
          <h3>{t('nominee')}</h3>
          <p>{t(room.revengeVote ? 'waitNominee' : 'chooseNominee')}</p>
          <div className="play-controls">{room.players.filter(seat => !seat.bot && !result?.winners.includes(seat.id)).map(seat =>
            <button type="button" key={seat.id} className="button secondary" disabled={busy} aria-pressed={room.revengeVote === seat.id}
              onClick={() => void command({ type:'revenge.nominate', player:seat.id })}>{seat.nickname}</button>)}</div>
        </section> : <Prompts room={room} player={player.id} kind={kind} language={language} command={command} chat={openChat} canShare={canShare} isHost={room.host === player.id}/>}
    </div>}
    {poll && nextGame && !showChallenge && <section className="aftergame-poll" aria-label={t('switchPollSee')}>
      <h3>{t('switchPollQuestion', { game:t(nextGame) })}</h3>
      {humans.length < minimumSeats(nextGame) && <p className="muted">{t('switchGameNeedsPlayers', { count: minimumSeats(nextGame) - humans.length })}</p>}
      <div className="aftergame-vote-options">
        <button type="button" className="button secondary" aria-pressed={choice === nextGame}
          disabled={!canVote || busy || choice === nextGame}
          onClick={() => void command({ type:'room.switch', game:nextGame, poll })}>
          {t('switchPollAccept')} <span>{switchCount}/{humans.length}</span>
        </button>
        <button type="button" className="button secondary" aria-pressed={choice === room.game}
          disabled={!canVote || busy || choice === room.game}
          onClick={() => void command({ type:'room.switch', game:nextGame, stay:true, poll })}>
          {t('switchPollStay', { game:t(room.game) })} <span>{stayCount}/{humans.length}</span>
        </button>
      </div>
      {!canVote && <p className="muted" role="status">{t('switchPollWaiting')}</p>}
    </section>}
  </div>
}

function RoundReadiness({room}:{room:RoomView}) {
  const {t}=useTranslation()
  return <ul className="round-readiness" aria-label={t('rematchReadiness')}>{room.players.filter(seat=>!seat.bot&&!seat.pending).map(seat=><li key={seat.id} data-ready={room.rematch.includes(seat.id)||undefined}>{seat.nickname} · {t(!seat.connected?'notOnline':room.rematch.includes(seat.id)?'playerReady':'playerWaiting')}</li>)}</ul>
}

function Aftergame({ room, player, command, findNew, busy, goHome, evaluateTable, toggleSound, sound, participants, children }: {
  room: RoomView; player: Profile; command: RunCommand; findNew: () => void; busy: boolean; goHome: () => void
  evaluateTable?: () => void; toggleSound: () => void; sound: boolean; participants?: ReactNode; children?: ReactNode
}) {
  const { t } = useTranslation()
  const [panel, setPanel] = useState<'options' | 'results' | 'games'>()
  const board = room.board
  const scoreDrawing = board?.kind === 'cizgi' && Boolean(board.scoreGame)
  const chainResult = room.game === 'cizgi' && !scoreDrawing
  const result = board?.result
  const title = roomTitle(result, room, t)
  const winner = roomResultPlayers(room).find(seat => result?.winners.includes(seat.id))
  const regroup = scoreDrawing && room.canContinue
  const requested = regroup ? Boolean(room.groupRequeueVotes?.includes(player.id)) : room.rematch.includes(player.id)
  const humanSeats = room.players.filter(seat => !seat.bot)
  const switchGames = room.switchPollUntil ? [] : room.switchGames ?? []
  const gameChoices = switchGames.map(game => <button type="button" key={game} className="quiet-button" disabled={busy} onClick={async () => {
    if (await command({ type:'room.switch', game })) setPanel(undefined)
  }}><Repeat2 size={17} aria-hidden="true"/><span>{t('switchGame', { game:t(game) })}
    {humanSeats.length < minimumSeats(game) && <small className="muted">{t('switchGameNeedsPlayers', { count: minimumSeats(game) - humanSeats.length })}</small>}</span></button>)
  const winningRack = board?.kind === 'okey' && board.winningHand
  const practiceResult = room.practice || room.casualRestart || room.game === 'goygoy' && room.players.some(seat => seat.bot)
  const reduce=useReducedMotion()
  const winners=result?.reason==='finish'&&!chainResult?roomResultPlayers(room).filter(seat=>result.winners.includes(seat.id)):[]
  return <div className="aftergame" data-outcome={result?.reason}>
    <motion.section className="result-celebration" initial={reduce?false:{opacity:0,y:12}} animate={{opacity:1,y:0}} transition={{duration:.28}}>
      <div className="result-seal">
        <span className="result-game-label"><Gamepad2 aria-hidden="true"/>{scoreDrawing?t('cizgiMode_score'):`${t(room.game)} · ${t(room.mode)}`}</span>
        <img className="result-game-art" src={workspaceGameArt[room.game]} alt="" width="208" height="112"/>
        <h1>{!chainResult&&result?.reason==='finish'?<>{t('resultHeadingFirst')} <em>{t('resultHeadingSecond')}</em></>:t(chainResult&&result?.reason!=='abandoned'?'cizgiCompleted':result?.reason==='abandoned'?'abandoned':result?.reason==='draw'?'roundDraw':'gameOver')}</h1>
        {winners.length>0&&<p>{title}</p>}
      </div>
      {winners.length > 0 && <div className="result-winners">{winners.map(seat=><div className="result-winner" key={seat.id}><Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={34}/><strong>{seat.nickname}</strong><Crown size={17} aria-hidden="true"/>{(board&&(scoreDrawing||board.kind==='goygoy'||board.kind==='kelime'))&&<span>{board.scores[seat.id]}</span>}</div>)}</div>}
    </motion.section>
    <section className="result-summary"><h2>{t('matchSummary')}</h2><div><span><UsersRound aria-hidden="true"/>{t('players')}<strong>{roomResultPlayers(room).length}</strong></span><span><Layers3 aria-hidden="true"/>{t('mode')}<strong>{scoreDrawing?t('cizgiMode_score'):t(room.mode)}</strong></span>{board&&!chainResult&&<span><Layers3 aria-hidden="true"/>{t('matchRound')}<strong>{board.round}</strong></span>}</div>
      {board && !chainResult && <ScoreList board={board} room={room}/>}
    </section>
    <div className="aftergame-top">
      <motion.div className="aftergame-result" initial={board?.kind === "kelime" ? {opacity:0} : false} animate={{opacity:1}} transition={{duration:.2}}>
        {winner ? <Avatar animal={winner.avatar} appearance={winner.avatarStyle} size={44} square/> : <span className="aftergame-result-mark"><Trophy size={20} aria-hidden="true"/></span>}
        <div><p>{room.chat && !room.practice ? t('aftergameConversationContinues') : `${t(room.game)} · ${t('aftergame')}`}
          {practiceResult && ` · ${t('practice')}`}</p><h1>{title}</h1></div>
      </motion.div>
      <div className="aftergame-actions">
        {(room.canContinue || lobbyCanStart(room)) && <button type="button" className="button secondary" disabled={busy || regroup&&requested || !requested && room.goygoyUnavailable}
          onClick={() => void command(regroup ? {type:'room.requeue'} : {type:room.canContinue ? 'room.continue' : 'room.rematch', ready:!requested})}>
          <RotateCw size={17} aria-hidden="true"/>{t(regroup ? 'groupRequeue' : requested ? 'cancelReady' : room.canContinue ? 'casualContinue' : 'rematch')}
        </button>}
        {Boolean(switchGames.length) && <button type="button" className="quiet-button" aria-haspopup="dialog" onClick={() => setPanel('games')}>
          <Repeat2 size={17} aria-hidden="true"/>{t('switchGameChoose')}
        </button>}
        <button type="button" className="icon-button aftergame-leave" aria-label={t('leaveForHome')} title={t('leaveForHome')} disabled={busy} onClick={goHome}>
          <DoorOpen size={19} aria-hidden="true"/><span>{t('home')}</span>
        </button>
        <button type="button" className="icon-button aftergame-overflow" aria-haspopup="dialog" aria-label={t('aftergameOptions')} title={t('aftergameOptions')} onClick={() => setPanel('options')}>
          <Ellipsis size={20} aria-hidden="true"/>
        </button>
      </div>
    </div>
    {humanSeats.length > 1 && room.rematch.length > 0 && <div className="rematch-readiness">
      <ul aria-label={t('rematchReadiness')}>
        {humanSeats.map(seat => <li key={seat.id} data-ready={seat.connected && room.rematch.includes(seat.id) || undefined}>
          {seat.nickname} · {t(!seat.connected ? 'notOnline' : room.rematch.includes(seat.id) ? 'playerReady' : 'playerWaiting')}
        </li>)}
      </ul>
      {requested && <p role="status">{t('rematchWhenReady')}</p>}
    </div>}
    {(winningRack || board?.kind==='cizgi' || board?.kind === 'goygoy') && <button type="button" className="quiet-button aftergame-result-link" onClick={() => setPanel('results')}>
      <Trophy size={16} aria-hidden="true"/>{t(chainResult?'cizgiStories':scoreDrawing?'scores':winningRack ? 'aftergameWinningHand' : 'goygoyMatchMemes')}
    </button>}
    {participants}
    {children}
    {panel === 'games' && <Dialog title={t('switchGameChoose')} className="aftergame-options" onClose={() => setPanel(undefined)}>
      <div className="form-stack">{gameChoices.length ? gameChoices : <p className="muted" role="status">{t('switchPollWaiting')}</p>}</div>
    </Dialog>}
    {panel === 'options' && <Dialog title={t('aftergameOptions')} className="aftergame-options" onClose={() => setPanel(undefined)}>
      <div className="form-stack">
        <button type="button" className="quiet-button" onClick={() => setPanel('results')}><Trophy size={17} aria-hidden="true"/>{t(chainResult?'cizgiStories':'scores')}</button>
        {board?.kind!=='cizgi'&&<ResultShare room={room} title={title}/>}
        <SpectatorConsent room={room} command={command} busy={busy} showLabel/>
        {gameChoices}
        {room.canContinue && !regroup && <button type="button" className="quiet-button" disabled={busy || room.groupRequeueVotes?.includes(player.id)}
          onClick={() => void command({ type:'room.requeue' })}><Repeat2 size={17} aria-hidden="true"/>{t('groupRequeue')}</button>}
        <button type="button" className="quiet-button" disabled={busy} onClick={findNew}><ArrowRight size={17} aria-hidden="true"/>{t('findNew')}</button>
        {evaluateTable && <button type="button" className="quiet-button" onClick={() => { setPanel(undefined); evaluateTable() }}><MessageCircle size={17} aria-hidden="true"/>{t('surveyTitle')}</button>}
        <button type="button" className="quiet-button" onClick={toggleSound}>{sound ? <Volume2 size={17} aria-hidden="true"/> : <VolumeX size={17} aria-hidden="true"/>}{t(sound ? 'soundOff' : 'soundOn')}</button>
      </div>
    </Dialog>}
    {panel === 'results' && <Dialog title={t(chainResult?'cizgiStories':'scores')} className="aftergame-results" onClose={() => setPanel(undefined)}>
      {board && !chainResult && <ScoreList board={board} room={room}/>}
      {board?.kind==='cizgi'&&chainResult&&<CizgiStories board={board} room={room} player={player.id} action={action=>command({type:'game.action',roomId:room.id,version:board.version,actionId:crypto.randomUUID(),action})} command={command} busy={busy}/>}
      {board?.kind === 'okey' && <WinningRack board={board}/>}
      {board?.kind === 'goygoy' && <GoygoyResults board={board} room={room} command={command}/>}
      {board?.kind === 'okey' && board.drawCause === 'no_stock_progress' && <p>{t('stalledHand')}</p>}
      {room.players.some(({id}) => [0, 1, 2, 3].some(award => room.awards[`${id}:${award}`])) && <ul className="score-list" aria-label={t('award')}>
        {room.players.flatMap(seat => [0, 1, 2, 3].map(award => {
          const count = room.awards[`${seat.id}:${award}`] ?? 0
          return count > 0 ? <li key={`${seat.id}:${award}`}><Sparkles size={15} aria-hidden="true"/><span>{seat.nickname} · {t(`award${award}`)}</span><strong>{count}</strong></li> : null
        }))}
      </ul>}
    </Dialog>}
  </div>
}

export default function Table({ room, player, friends, requests, language, command, busy, gameplayBusy = false, gameplayState = 'idle', gameplayError = '', clockOffset = 0, findNew, goHome, openDirect, lobbyTransition, evaluateTable, practiceSearch, connection, rtt, mobileTools }: {
  room: RoomView; player: Profile; friends: Friend[]; requests: FriendRequest[]; language: Language
  command: RunCommand; busy: boolean; gameplayBusy?: boolean; gameplayState?: string; gameplayError?: string; clockOffset?: number; findNew: () => void; goHome: () => void; openDirect: (player: Friend) => void; lobbyTransition: (method: "quick" | "practice") => void; evaluateTable?: () => void; practiceSearch?: { available: boolean }; connection: ConnectionState; rtt: number | null; mobileTools: ReactNode
}) {
  const { t } = useTranslation()
  const reduceMotion=useReducedMotion()
  const [sound, setSound] = useState(audioEnabled)
  const [quickReactions, setQuickReactions] = useState(false)
  const reactionButton = useRef<HTMLButtonElement>(null)
  const toolsButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (room.status !== 'playing') setQuickReactions(false)
  }, [room.status])
  const [compactChatHost, setCompactChatHost] = useState<HTMLDivElement | null>(null)
  const [loungeExpanded,setLoungeExpanded]=useState(false)
  const workspaceFrame=useRef<HTMLDivElement>(null)
  const loungeScroll=useRef<{top:number;bottom:boolean}|null>(null)
  const toggleLounge=()=>{
    const log=workspaceFrame.current?.querySelector('.chat-log')
    if(log)loungeScroll.current={top:log.scrollTop,bottom:log.scrollHeight-log.scrollTop-log.clientHeight<48}
    setLoungeExpanded(value=>!value)
  }
  useLayoutEffect(()=>{
    const log=workspaceFrame.current?.querySelector('.chat-log'),saved=loungeScroll.current
    if(log&&saved)log.scrollTop=saved.bottom?log.scrollHeight:saved.top
  },[loungeExpanded])
  useEffect(() => {
    const frame = workspaceFrame.current
    const viewport = window.visualViewport
    if (!loungeExpanded || !frame) return
    const position = () => {
      const height = viewport?.height ?? window.innerHeight
      frame.style.setProperty('--lounge-viewport', `${height}px`)
      frame.style.setProperty('--lounge-offset', `${viewport?.offsetTop ?? 0}px`)
      frame.toggleAttribute('data-lounge-compact', height <= 520)
    }
    position()
    window.addEventListener('resize', position)
    viewport?.addEventListener('resize', position)
    viewport?.addEventListener('scroll', position)
    return () => {
      window.removeEventListener('resize', position)
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
      frame.removeAttribute('data-lounge-compact')
      frame.style.removeProperty('--lounge-viewport')
      frame.style.removeProperty('--lounge-offset')
    }
  }, [loungeExpanded])
  useEffect(()=>{setLoungeExpanded(false)},[room.id,room.status])
  const [chat, setChat] = useState(() => window.matchMedia('(min-width: 951px), (min-width: 900px) and (min-height: 521px)').matches)
  const [foldOnTurn, setFoldOnTurn] = useState(() => localStorage.getItem('bimasa.foldChat') === 'yes')
  const bubblePreference = `bimasa.tableSpeechBubbles.${player.id}`
  const [speechBubbles, setSpeechBubbles] = useState(() => localStorage.getItem(bubblePreference) !== 'no')
  const chatTheme = useChatTheme(player)
  const [selectedSeat, setSelectedPlayer] = useState<{id: string; anchor: HTMLElement} | null>(null)
  const [chatAuthor, setChatAuthor] = useState<{player: PlayerIdentity; anchor: HTMLElement} | null>(null)
  const selectedPlayer = room.players.find(seat => seat.id === selectedSeat?.id)
  const [promptReply, setPromptReply] = useState<number>()
  const [chatRevision, setChatRevision] = useState(0)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [closedWin, setClosedWin] = useState<number | null>(null)
  const board = room.board
  const turnConnected = gameplayState !== 'reconnecting'
  const goygoyPhase = board?.kind === 'goygoy' ? board.phase : undefined
  const goygoyScored = board?.kind === 'goygoy' && Boolean(board.roundResult?.winners.length)
  const previousGoygoyPhase = useRef<typeof goygoyPhase>(undefined)
  useEffect(() => {
    const previous = previousGoygoyPhase.current
    previousGoygoyPhase.current = turnConnected ? goygoyPhase : undefined
    if (turnConnected && previous === 'voting' && goygoyPhase === 'results' && goygoyScored) moveSound('finish')
  }, [goygoyPhase, goygoyScored, turnConnected])

  const myTurn = room.status === 'playing' && Boolean(board && !board.roundResult && board.turn === player.id && room.deadline !== null)
  const lastTurn = useRef<number | undefined>(undefined)
  const hasSnapshot = useRef(false)
  useEffect(() => {
    if (!turnConnected) {
      hasSnapshot.current = false
      return
    }
    const shouldNotify = myTurn && hasSnapshot.current && room.turnVersion !== lastTurn.current
    hasSnapshot.current = true
    lastTurn.current = room.turnVersion
    if (!shouldNotify) return
    const soundTimer = window.setTimeout(() => moveSound('turn'), 100)
    if (localStorage.getItem('bimasa.turnVibration') === 'on' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      navigator.vibrate?.(45)
    }
    return () => window.clearTimeout(soundTimer)
  }, [turnConnected, myTurn, room.turnVersion])
  useEffect(() => {
    if (!myTurn || !turnConnected) return
    const originalTitle = document.title
    function updateTitle() {
      document.title = document.visibilityState === 'hidden' ? t('turnTabTitle') : originalTitle
    }
    updateTitle()
    document.addEventListener('visibilitychange', updateTitle)
    return () => {
      document.removeEventListener('visibilitychange', updateTitle)
      document.title = originalTitle
    }
  }, [turnConnected, myTurn, t])
  const prior = useRef<TableMotionFrame | null>(null)
  const previousStatus = useRef(room.status)
  const pendingPresentation = useRef(new Set<() => void>())
  const gameFrame = useRef<HTMLElement>(null)
  const pendingFlights = useRef(new Set<string>())
  const [moveCue, setMoveCue] = useState<MoveCue | null>(null)
  const [specialCues, setSpecialCues] = useState<MoveCue[]>([])
  const [heldResult, setHeldResult] = useState<number | null>(null)
  const resultArrived = board?.kind === 'renk' && Boolean(board.result || board.roundResult) &&
    board.move?.completed && Boolean(prior.current && prior.current.board.version < board.version)
  const presentingResult = gameplayState !== 'reconnecting' && (resultArrived || (heldResult !== null && heldResult === board?.version))
  const showAftergame = room.status === 'aftergame' && !presentingResult

  useEffect(() => {
    if (!showAftergame) return
    if (room.chat && !room.practice) setChat(true)
    if (!document.activeElement?.closest('.room-chat')) gameFrame.current?.scrollIntoView({ block:'nearest' })
  }, [showAftergame, room.chat, room.practice])

  function later(callback: () => void, delay: number) {
    const cancel = () => clearTimeout(timer)
    const timer = window.setTimeout(() => {
      pendingPresentation.current.delete(cancel)
      callback()
    }, delay)
    pendingPresentation.current.add(cancel)
  }

  function clearPresentation() {
    for (const cancel of pendingPresentation.current) cancel()
    pendingPresentation.current.clear()
  }

  useEffect(() => clearPresentation, [])
  useLayoutEffect(() => {
    const previous = prior.current
    const status = previousStatus.current
    previousStatus.current = room.status
    const frame = gameFrame.current
    if (!board || !frame || gameplayState === 'reconnecting') {
      clearPresentation()
      prior.current = null
      setMoveCue(null)
      setSpecialCues([])
      setHeldResult(null)
      return
    }
    if (previous?.board.version === board.version && previous.board.kind === board.kind) return
    prior.current = readTableMotion(frame, board)
    const firstDeal = (status === 'ready' || status === 'waiting') && board.move?.action === 'deal'
    const moves = freshMoves(board, previous, firstDeal)
    if (!moves.length) return

    function showMove(move: TableMove) {
      const name = room.players.find(seat => seat.id === move.actor)?.nickname
      const target = move.skipped ?? move.penaltyTarget
      const targetName = room.players.find(seat => seat.id === target)?.nickname
      const kind = move.card?.kind
      const effect = move.penalty ?? (kind === 'skip' || kind === 'reverse' || kind === 'draw2' || kind === 'wild4' || kind === 'wild'
        ? kind : move.action === 'chooseColor' ? 'wild' : undefined)
      const activeColor = move.activeColor ?? (board?.kind === 'renk' ? board.color ?? undefined : undefined)
      const color = move.card?.color ?? activeColor
      const amount = move.draws?.[0]?.count ?? (effect === 'uno' ? 0 : effect === 'draw2' ? 2 : 4)
      const pending = kind === 'wild4' && Boolean(targetName) && !move.draws?.length
      const key = effect === 'uno' ? amount ? 'unoMissed' : 'unoMissedEmpty'
        : effect === 'skip' ? targetName ? 'unoSkipped' : 'skipTurn'
        : pending ? 'unoWildPenaltyPending'
        : effect === 'wild4' && targetName ? 'unoWildPenaltyDealt'
        : effect === 'draw2' || effect === 'wild4' ? targetName ? 'unoPenaltyTarget' : 'unoPenalty'
        : effect === 'wild' ? 'unoColorChanged'
        : effect === 'reverse' ? 'playedReverse'
        : move.action === 'kelime.answer' ? 'kelimeCorrect'
        : move.action === 'kelime.skip' ? move.kelimeTimeout ? 'kelimeTimedOut' : 'kelimeLostLife'
        : move.action === 'play' ? 'playedCard'
        : move.action === 'draw' ? board?.kind === 'renk' ? 'drewCard' : 'drewTile'
        : move.action === 'take' ? 'tookDiscard'
        : move.action === 'discard' || move.action === 'finish' ? 'discardedTile'
        : undefined
      function showSpecial(cue: MoveCue) {
        setMoveCue(null)
        setSpecialCues(current => [...current.filter(other => !move.penalty || !other.pending || other.effect !== move.penalty).slice(-3), cue])
        later(() => setSpecialCues(current => current.filter(other => other.version !== cue.version)), 690)
      }

      if (key) {
        const cue = { text: t(key, { name, target: targetName, amount, color: activeColor ? t(activeColor) : '' }), version: move.version, effect, target, color, amount, pending }
        if (effect) showSpecial(cue)
        else {
          setMoveCue(cue)
          later(() => setMoveCue(current => current?.version === cue.version ? null : current), 850)
        }
      }
      if (move.declared && board?.kind === 'renk') {
        showSpecial({ text:t('unoDeclared', { name }), effect:'declare', target:move.actor, version:move.version })
        if (!effect) moveSound('declare')
        else later(() => moveSound('declare'), 70)
      }
      const soundCue: TableCue | undefined = (move.penalty === 'uno' ? 'uno' : move.penalty ? 'draw' : effect) ??
        (board?.kind === 'okey' && move.completed ? 'finish'
          : move.action === 'kelime.answer' ? 'play'
          : move.action === 'kelime.skip' ? 'skip'
          : move.action === 'play' ? 'play'
          : move.action === 'take' || move.action === 'draw' || move.draws?.length ? board?.kind === 'renk' ? 'draw' : 'tile'
          : move.action === 'discard' ? board?.kind === 'okey' ? 'tile' : 'discard' : undefined)
      if (soundCue && (!move.declared || effect)) moveSound(soundCue)
    }

    moves.forEach((move, index) => {
      const delay = Math.min(index * 64, 320)
      const presented = move.actor === player.id && move.actionId !== undefined && pendingFlights.current.delete(move.actionId)
      const dispose = animateTableMove(frame, previous, board, move, player.id, delay, presented)
      if (dispose) {
        pendingPresentation.current.add(dispose)
        later(() => {
          dispose()
          pendingPresentation.current.delete(dispose)
        }, delay + 850)
      }
      if (delay) later(() => showMove(move), delay)
      else showMove(move)
    })

    if (resultArrived) {
      const version = board.version
      setHeldResult(version)
      const afterMove = Math.min((moves.length - 1) * 64, 320)
      later(() => {
        setHeldResult(current => current === version ? null : current)
        moveSound('finish')
      }, afterMove + (matchMedia('(prefers-reduced-motion: reduce)').matches ? 530 : 705))
    }
  }, [board, gameplayState, player.id, room.players, room.status, t])
  const active = room.status === 'playing' || room.status === 'aftergame'
  useLayoutEffect(() => {
    if (room.status === 'playing' && matchMedia('(max-width: 599px), (orientation: landscape) and (max-width: 950px) and (max-height: 520px)').matches) {
      window.scrollTo({ top:0, behavior:'instant' })
    }
  }, [room.status])

  async function gameAction(action: GameAction, presented = false) {
    if (!board || gameplayBusy || presentingResult) return false
    if (audioEnabled()) unlockTableAudio()
    const actionId = crypto.randomUUID()
    if (presented) {
      pendingFlights.current.add(actionId)
      while (pendingFlights.current.size > 8) pendingFlights.current.delete(pendingFlights.current.values().next().value!)
    }
    const ok = await command({ type: 'game.action', roomId: room.id, actionId, version: board.version, action })
    if (!ok) pendingFlights.current.delete(actionId)
    return ok
  }

  useEffect(() => {
    if (foldOnTurn && board?.turn === player.id && room.status === 'playing' && window.matchMedia('(max-width: 899px)').matches) setChat(false)
  }, [board?.turn, foldOnTurn, player.id, room.status])

  function toggleSound() {
    setSound(!sound)
    localStorage.setItem('bimasa.sound', sound ? 'off' : 'on')
    setTableAudio(!sound)
    if (!sound) moveSound()
  }

  function openChat(prompt?: number) {
    if (prompt !== undefined) setPromptReply(prompt)
    setChat(true)
  }

  function openPlayer(seat: Seat, anchor: HTMLElement) {
    setSelectedPlayer({id:seat.id, anchor})
  }

  const roomChat = room.chat && !room.practice
  const aftergameChat = roomChat && showAftergame
  const participants = showAftergame && <AftergameParticipants room={room} player={player} friends={friends} requests={requests} openPlayer={openPlayer}/>
  function wrap(content: ReactNode) {
    return <motion.div ref={workspaceFrame} layout={!reduceMotion} layoutDependency={loungeExpanded} transition={{duration:.28}} className={`room-layout ${showAftergame ? `aftergame-layout ${loungeExpanded?'lounge-expanded':''}` : ''} ${roomChat && !aftergameChat ? 'with-chat' : ''} ${roomChat && chat && !aftergameChat ? 'chat-open' : ''}`}>{content}
      {roomChat && <RoomChat foldOnTurn={foldOnTurn} setFoldOnTurn={(fold) => { setFoldOnTurn(fold); localStorage.setItem('bimasa.foldChat', fold ? 'yes' : 'no') }} promptReply={promptReply} clearPromptReply={() => setPromptReply(undefined)} historyRevision={chatRevision} connected={gameplayState !== 'reconnecting'} room={room} player={player} command={command} open={aftergameChat || chat} setOpen={setChat}
        speechBubbles={speechBubbles} setSpeechBubbles={value => { setSpeechBubbles(value); localStorage.setItem(bubblePreference, value ? 'yes' : 'no') }}
        compactToggleHost={room.status === 'playing' ? compactChatHost : null} aftergame={aftergameChat} participants={participants} presentationAction={aftergameChat&&<button type="button" className="quiet-button lounge-expand" aria-pressed={loungeExpanded} onClick={toggleLounge}>{loungeExpanded?<Minimize2 size={18}/>:<Maximize2 size={18}/>}<span>{t(loungeExpanded?'restoreResults':'expandLounge')}</span></button>}
        openProfile={(author, anchor) => {
          const seat = room.players.find(item => item.id === author.id)
          if (seat) openPlayer(seat, anchor)
          else setChatAuthor({player:author, anchor})
        }}
        activity={aftergameChat && <AftergameActivity room={room} player={player} language={language} command={command} openChat={openChat} busy={busy || gameplayState === 'reconnecting'}/>}/>}
      <TableSpeechBubbles room={room} clockOffset={clockOffset} enabled={roomChat && speechBubbles && turnConnected} theme={chatTheme}/>
    </motion.div>
  }

  const playerMenu = selectedPlayer && <PlayerMenu key={selectedPlayer.id} player={selectedPlayer} viewer={player.id} inGame={room.status === 'playing'} anchor={selectedSeat?.anchor}
      aftergame={room.status === 'aftergame'} liked={room.liked.includes(selectedPlayer.id)} isFriend={friends.some(({ id }) => id === selectedPlayer.id)} request={requests.find(item => item.player.id === selectedPlayer.id)}
      reactionAvailable={Boolean(room.socialMoments?.targets.includes(selectedPlayer.id))} unavailable={Boolean(room.connectionUnavailable?.includes(selectedPlayer.id))} openDirect={() => {
        const friend = friends.find(({ id }) => id === selectedPlayer.id)
        if (friend) { setSelectedPlayer(null); openDirect(friend) }
      }} command={async (value) => {
      const ok = await command(value)
      if (ok && (value.type === 'social.block' || value.type === 'social.mute')) setChatRevision((revision) => revision + 1)
      return ok
    }} close={() => setSelectedPlayer(null)}/>
  const authorProfile = chatAuthor && !room.hiddenMessageAuthors?.includes(chatAuthor.player.id) && <Dialog title={t('playerProfileTitle', { name:chatAuthor.player.nickname })}
    className="player-preview" anchor={chatAuthor.anchor} onClose={() => setChatAuthor(null)}>
    <ProfileOverview player={chatAuthor.player} viewer={player.id} command={command}/>
  </Dialog>

  if (!active) return <main id="main" className="site-main table-main">
    {wrap(<div><WaitingRoom room={room} profile={player} command={command} busy={busy} transition={lobbyTransition} openPlayer={openPlayer} clockOffset={clockOffset} embedded/>
      {room.socialMoments && <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
    </div>)}
    {playerMenu}{authorProfile}
  </main>

  const uno = room.game === 'renk'
  const liveBoard = room.status === 'playing' && board && !board.roundResult
  const reactionTargets = liveBoard || board?.kind === 'goygoy' && room.status === 'playing'
    ? room.players.filter(seat => room.socialMoments?.targets.includes(seat.id)) : []
  const winningSeat = board?.kind === 'okey' && board.winningHand ? room.players.find(seat => seat.id === board.winningHand?.player) : undefined
  const currentTurn = room.players.find(({ id }) => id === board?.turn)
  const timerDeadline = gameplayState === 'reconnecting' ? null : room.deadline
  const effect = specialCues.length > 0
    ? specialCues.map(cue => <p key={`${cue.version}:${cue.effect}`} className="uno-effect" data-effect={cue.effect} data-color={cue.color}>
      {cue.effect === 'skip' ? <Ban size={22} aria-hidden="true"/>
        : cue.effect === 'reverse' ? <Repeat2 size={22} aria-hidden="true"/>
        : cue.effect === 'wild' ? <span className="uno-wild-mark" aria-hidden="true"><i/><i/><i/><i/></span>
        : cue.effect === 'declare' ? <Flag size={20} aria-hidden="true"/>
        : cue.amount ? <strong aria-hidden={cue.effect !== 'uno'}>+{cue.amount}</strong> : null}
      <span>{cue.text}</span>
    </p>)
    : null
  const manySeats = (uno || room.game === "kelime") && room.players.length > 4
  const localIndex = Math.max(0, room.players.findIndex(seat => seat.id === player.id))
  const topSeats = Math.ceil((room.players.length - 1) / 2)
  const lowerSeats = room.players.length - topSeats
  const seats = <ul className={`table-seats spatial-seats ${manySeats ? 'many-seats' : ''}`}>
    {room.players.map((_, index) => {
      const seat = room.players[(localIndex + index) % room.players.length]
      const position = manySeats ? index === 0 ? 'home' : index <= topSeats ? 'upper' : 'lower'
        : room.players.length === 4 ? ['south', 'west', 'north', 'east'][index]
        : room.players.length === 3 ? ['south', 'west', 'east'][index] : ['south', 'north'][index]
      const col = position === 'upper' ? index - 1
        : index === 0 ? Math.floor(lowerSeats / 2)
        : lowerSeats - (index - topSeats) - Number(lowerSeats - (index - topSeats) <= Math.floor(lowerSeats / 2))
      const x = (col + .5) / (position === 'upper' ? topSeats : lowerSeats)
      const turn = Boolean(liveBoard && board?.turn === seat.id)
      const count = board?.counts[seat.id] ?? 0
      const seatLabel = [seat.bot ? t('bot') : !seat.connected ? t(seat.reconnectUntil ? 'playerReconnecting' : 'notOnline') : '',
        board && (uno || board.kind === 'goygoy') ? t('unoCardCount', { count }) : '', board?.kind === 'goygoy' && board.completed.includes(seat.id) ? t('playerReady') : ''].filter(Boolean).join(' · ')
      const opponent = seat.id !== player.id
      const affected = specialCues.findLast(cue => cue.target === seat.id)
      const partner = room.mode === 'teams' && index === 2
      const swapTarget = board?.kind === 'renk' && board.legal.includes('chooseSwap') && board.swapPending?.targets.includes(seat.id)
      const chooseSeat = () => { if (swapTarget) void gameAction({type:'chooseSwap',player:seat.id}) }
      return <li className={`seat-${position} ${turn ? 'seat-turn' : ''} ${affected ? 'seat-affected' : ''} ${board?.kind === 'kelime' ? board.eliminated.includes(seat.id) ? 'seat-eliminated' : board.excluded.includes(seat.id) ? 'seat-excluded' : '' : ''}`} key={seat.id} data-seat-id={seat.id} data-team={room.mode === 'teams' ? index % 2 === 0 ? 'ours' : 'theirs' : undefined} data-swap-target={swapTarget || undefined} data-ready={board?.kind === 'goygoy' && board.completed.includes(seat.id) || undefined}
        data-effect-color={affected?.color} style={board?.kind === 'goygoy' ? goygoySeat(room.players.length, index) as CSSProperties : manySeats ? { '--seat-x': `${x * 100}%` } as CSSProperties : undefined}>
        <motion.span className="seat-avatar" data-speech-seat={seat.id} animate={board?.kind === "kelime" ? {opacity:board.eliminated.includes(seat.id) ? .55 : board.excluded.includes(seat.id) ? .7 : 1} : undefined} transition={{duration:reduceMotion ? 0 : .18}}>
          {opponent
            ? <motion.button type="button" whileHover={swapTarget && !reduceMotion ? {scale:1.06} : undefined} whileTap={swapTarget && !reduceMotion ? {scale:.96} : undefined} className="seat-profile-trigger" aria-haspopup={swapTarget ? undefined : "dialog"}
              aria-label={swapTarget ? t('sevenZeroSelect',{name:seat.nickname}) : t('playerProfileOpen', { name:seat.nickname })} disabled={swapTarget && busy} onClick={event => swapTarget ? chooseSeat() : openPlayer(seat, event.currentTarget)}>
              <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={44} square/>
            </motion.button> : <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={44} square/>}
          <ReactionBubble room={room} target={seat.id} clockOffset={clockOffset}/>
          {turn && <AvatarClock deadline={timerDeadline} duration={room.turnDurationMs ?? 45_000} clockOffset={clockOffset}/>}
        </motion.span>
        <div className="seat-info">
          {opponent ? <button type="button" className="seat-name-trigger" title={t('playerProfileOpen', { name:seat.nickname })}
            aria-haspopup={swapTarget ? undefined : 'dialog'} disabled={swapTarget && busy} onClick={event => swapTarget ? chooseSeat() : openPlayer(seat, event.currentTarget)}><strong title={seat.nickname}>{seat.nickname}</strong></button>
            : <strong title={seat.nickname}>{seat.nickname}</strong>}
          {seat.pending ? <small>{t('lateJoinSeat')}</small> : seatLabel && <small>{seatLabel}</small>}
          {board?.kind === 'kelime' && <motion.small key={`${seat.id}:${board.lives[seat.id]}`} initial={false} animate={reduceMotion ? {opacity:1} : {opacity:[.5,1],scale:[.92,1]}} transition={{duration:.18}} className="kelime-lives" aria-label={t('kelimeLivesCount', {count:board.lives[seat.id] ?? 0})}><span className="kelime-heart-row" aria-hidden="true">{'♥'.repeat(board.lives[seat.id] ?? 0)}<i>{'♡'.repeat(Math.max(0,(room.kelime?.lives ?? 3)-(board.lives[seat.id] ?? 0)))}</i></span><span>{t(board.eliminated.includes(seat.id) ? 'kelimeEliminated' : 'kelimeLivesCount',{count:board.lives[seat.id] ?? 0})}</span>{board.excluded.includes(seat.id) && !board.eliminated.includes(seat.id) && <span>{t('kelimeExcluded')}</span>}</motion.small>}
          {board?.kind === 'goygoy' && <small className="goygoy-seat-score">{t('goygoyPoints', {count:board.scores[seat.id] ?? 0})}</small>}
          {board?.kind === 'kelime' && board.party && <CardTower score={board.scores[seat.id] ?? 0} lives={board.lives[seat.id] ?? 0}/>}
          {specialCues.some(cue => cue.effect === 'declare' && cue.target === seat.id) &&
            <span className="seat-effect" aria-label={t('motionDeclared')} title={t('motionDeclared')}><Flag size={14}/></span>}
          {specialCues.some(cue => cue.effect === 'skip' && cue.target === seat.id) && <span className="seat-effect" aria-label={t('motionSkipped')} title={t('motionSkipped')}><Ban size={14}/></span>}
          {swapTarget && <button type="button" className="quiet-button seat-swap-action" disabled={busy} onClick={chooseSeat}>{t('sevenZeroSeatAction')}</button>}
          {partner && <small className="seat-partner">{t('partnerSeat')}</small>}
          {!seat.connected && board?.kind !== 'goygoy' && <small><Timer deadline={seat.reconnectUntil ?? null} clockOffset={clockOffset}/></small>}
        </div>
        {uno && opponent && !partner && (liveBoard || presentingResult) && <OpponentHand count={count}/>}
        {opponent && !seat.bot && room.status !== 'playing' && <button className="icon-button seat-menu" aria-label={t('playerActions', { name: seat.nickname })} title={t('playerActions', { name: seat.nickname })} onClick={event => openPlayer(seat, event.currentTarget)}><Ellipsis size={17}/></button>}
      </li>
    })}
  </ul>
  const secondaryTools = <>
          <div className="table-mobile-tools contextual-tools">{mobileTools}</div>
          <SpectatorConsent room={room} command={command} busy={busy}/>
          {reactionTargets.length > 0 && <button type="button" className="icon-button" ref={reactionButton}
            aria-label={t('tableQuickReactions')} title={t('tableQuickReactions')} aria-expanded={quickReactions}
            aria-controls={quickReactions ? 'table-quick-reactions' : undefined} disabled={gameplayState === 'reconnecting'}
            onClick={() => { setToolsOpen(false); setQuickReactions(open => !open) }}><SmilePlus size={19}/></button>}
          <button className="icon-button" onClick={toggleSound} aria-label={t(sound ? 'soundOff' : 'soundOn')} title={t(sound ? 'soundOff' : 'soundOn')}>{sound ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button>
  </>

  return <main id="main" className={`site-main table-main${room.status === "playing" ? " playing-table" : ""}`}>
    {practiceSearch && <aside className="practice-search">
      <p role="status">{t(practiceSearch.available ? 'humanMatchAvailable' : 'practiceSearching')}</p>
      <div className="actions">
        {practiceSearch.available && <button className="button primary" disabled={busy} onClick={() => { void command({type:'queue.resume'}) }}>{t('joinHumanMatch')}</button>}
        <button className="quiet-button" disabled={busy} onClick={() => { void command({type:'queue.cancel'}) }}>{t('cancelPracticeSearch')}</button>
      </div>
    </aside>}
    {wrap(<section ref={gameFrame} className={`game-board ${uno ? "uno-game" : room.game==='cizgi'?'cizgi-game':room.game === 'kelime' ? 'kelime-game' : room.game === 'goygoy' ? 'goygoy-game' : "okey-game"}`} data-result-pending={presentingResult || undefined}>
      {!showAftergame && <header className="table-header">
        <div className="table-identity"><span className="table-game-label">
          {room.game === 'goygoy' && <img className="goygoy-label-icon" src="/art/goygoy-icon.svg" width="18" height="18" alt=""/>}
          {t(board?.kind==='cizgi'&&board.scoreGame?'cizgiMode_score':room.game)} · {(uno || room.game==='cizgi' || room.game === 'goygoy' || room.game === 'kelime') && room.mode !== 'teams' ? t('lobbyCapacity', { count: room.players.length }) : t(room.mode)}
          {room.practice || room.casualRestart || room.game === 'goygoy' && room.players.some(seat => seat.bot) ? ' · ' + t('practice') : room.beginner ? ' · ' + t('beginnerTable') : ''}</span>
          <h1 aria-live="polite" aria-atomic="true">{board?.kind==='cizgi'?t(board.scoreGame?`cizgiScore_${board.scoreGame.phase}`:`cizgiPhase_${board.phase}`):board?.kind === 'goygoy' ? t(board.rule === 'goygoy-3' && board.phase === 'selection' ? 'goygoyCaptionSelection' : board.rule === 'goygoy-3' && board.phase === 'voting' ? 'goygoyCaptionVoting' : board.rule === 'goygoy-2' && board.phase === 'voting' ? 'goygoyFavoritePhase' : `goygoyPhase_${board.phase}`) : presentingResult ? roomTitle(board?.result ?? board?.roundResult, room, t) : board
            ? t(board.roundResult ? 'gameOver' : board.turn === player.id ? 'yourTurn' : 'otherTurn', { name: currentTurn?.nickname ?? '' })
            : t('gameStarting')}</h1>
        </div>
        <div className="table-buttons">
          {board?.kind === 'renk' && <UnoCall board={board} player={player.id} busy={gameplayBusy || Boolean(presentingResult)}
            clockOffset={clockOffset} declare={() => { void gameAction({type:'declare'}) }}/>}
          {roomChat && room.status === 'playing' && <div className="table-mobile-tools" ref={setCompactChatHost}/>}
          <button type="button" className="icon-button table-more" ref={toolsButton} aria-label={t('tableControls')} title={t('tableControls')} aria-haspopup="dialog" onClick={() => setToolsOpen(true)}><Ellipsis size={20}/></button>
          <div className="table-secondary-tools">{secondaryTools}</div>
          {(!uno || room.status !== 'aftergame') && <button className="icon-button" onClick={() => { void command({ type: 'room.leave' }) }} disabled={busy} aria-label={t('leave')} title={t('leave')}><DoorOpen size={19}/></button>}
        </div>
      </header>}
      {!showAftergame && <div className="gameplay-status-strip">
        <div className="table-connection" role="status" data-connection={connection}
          title={rtt === null ? undefined : t('transportRtt', { ms:rtt })}>
          <i aria-hidden="true"/>{t(`connection_${connection}`)}
        </div>
        {room.players.some(seat => !seat.connected && seat.reconnectUntil) &&
          <p className="reconnect-explanation">{t('seatReservedExplanation')}</p>}
        <div className="table-notices">
          <p className="game-receipt" role="status">{gameplayState === 'rejected' && gameplayError ? t(gameplayError, { defaultValue:t('action_rejected') })
            : gameplayState !== 'idle' ? t(`action_${gameplayState}`) : ''}</p>
          <p key={moveCue?.version} className="move-cue" role="status">{moveCue?.text}</p>
        </div>
      </div>}
      {quickReactions && reactionTargets.length > 0 && gameplayState !== 'reconnecting' &&
        <TableQuickReactions targets={reactionTargets} turn={board?.turn} command={command} onClose={() => {
          setQuickReactions(false)
          const target = reactionButton.current?.getClientRects().length ? reactionButton.current : toolsButton.current
          target?.focus()
        }}/>}
      {showAftergame ? <Aftergame room={room} player={player} command={command} findNew={findNew} busy={busy || gameplayState === 'reconnecting'} goHome={goHome} evaluateTable={evaluateTable} toggleSound={toggleSound} sound={sound} participants={!aftergameChat && participants}>
        {!aftergameChat && <AftergameActivity room={room} player={player} language={language} command={command} openChat={openChat} busy={busy || gameplayState === 'reconnecting'}/>}
      </Aftergame>
        : board?.kind==='cizgi'?<CizgiBoard clockOffset={clockOffset} board={board} room={room} player={player.id} action={gameAction} command={command} busy={gameplayBusy} timer={<Timer deadline={timerDeadline} clockOffset={clockOffset}/>}/>
        : board?.kind === 'goygoy' ? <GoygoyBoard key={room.id} board={board}
          room={room} player={player.id} action={gameAction} command={command} busy={gameplayBusy} seats={seats}
          clockOffset={clockOffset} timer={<Timer deadline={timerDeadline} clockOffset={clockOffset}/>}/>
        : board?.kind === 'kelime' ? <><KelimeBoard board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy} error={gameplayState === 'rejected' ? gameplayError : ''} seats={seats} timer={<Timer deadline={timerDeadline} clockOffset={clockOffset} duration={room.turnDurationMs ?? 20_000}/>}/>{board.roundResult && !board.result && <div className="round-summary"><ScoreList board={board} room={room}/><RoundReadiness room={room}/><button className="button primary" disabled={busy} onClick={()=>void command({type:'room.next',ready:!room.rematch.includes(player.id)})}>{t(room.rematch.includes(player.id)?'cancelReady':'ready')}</button></div>}</>
        : board && <>
          {board.kind === 'renk' ? <RenkBoard reconnecting={gameplayState === 'reconnecting'} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy || Boolean(presentingResult)} seats={seats} effect={effect}/>
            : <OkeyBoard key={room.rackKey ?? board.round} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy} seats={seats}/>}
          {room.socialMoments && liveBoard && board.turn !== player.id && !presentingResult && <details className="social-moment-turn">
            <summary>{t('momentTitle')}</summary>
            <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>
          </details>}
          {board.roundResult && !presentingResult && <div className="round-summary">
            <h2>{roomTitle(board.roundResult, room, t)}</h2>
            <ScoreList board={board} room={room}/><RoundReadiness room={room}/>
            <button className="button primary" disabled={busy} onClick={() => { void command({ type: 'room.next', ready:!room.rematch.includes(player.id) }) }}><ArrowRight size={17}/>{t(room.rematch.includes(player.id) ? 'cancelReady' : board.result ? 'continue' : 'ready')}</button>
            {roomChat && <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
          </div>}
        </>}
    </section>)}
    {board?.kind === 'okey' && winningSeat && closedWin !== board.version && room.status !== 'aftergame' && <Dialog
      title={t('okeyWinnerOpened', { name: winningSeat.nickname })} className="okey-victory" onClose={() => setClosedWin(board.version)}>
      <div className="okey-victory-crest"><Avatar animal={winningSeat.avatar} appearance={winningSeat.avatarStyle} size={66} square/><Crown size={30} aria-hidden="true"/></div>
      {room.mode === 'teams' && <p>{roomTitle(board.result ?? board.roundResult, room, t)}</p>}
      <WinningRack board={board}/>
      <ScoreList board={board} room={room}/><RoundReadiness room={room}/>
      <div className="okey-victory-actions">
        <button className="button primary" disabled={busy} onClick={() => { void command({ type: 'room.next', ready:!room.rematch.includes(player.id) }) }}><ArrowRight size={17}/>{t(room.rematch.includes(player.id) ? 'cancelReady' : board.result ? 'continue' : 'ready')}</button>
        {roomChat && <button className="button secondary" onClick={() => {
          setClosedWin(board.version); openChat()
        }}><MessageCircle size={17}/>{t('stayChat')}</button>}
        <button className="quiet-button" disabled={busy} onClick={goHome}><House size={17}/>{t('leaveForHome')}</button>
      </div>
    </Dialog>}
    {toolsOpen && <Dialog title={t('tableControls')} className="table-tools-dialog" onClose={() => setToolsOpen(false)}>
      <TeachingPreference/>
      <div className="table-tools-grid" onClick={event => { if ((event.target as HTMLElement).closest('button, a')) setToolsOpen(false) }}>{secondaryTools}</div>
    </Dialog>}
    {playerMenu}{authorProfile}
  </main>
}
