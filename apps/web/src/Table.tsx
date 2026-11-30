import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Ban, Repeat2, ArrowRight, Crown, Clock3, DoorOpen, Download, Ellipsis, Check, Clock, House, Flag, Heart, MessageCircle, RotateCw, Sparkles, Trophy, UserRoundPlus, Volume2, VolumeX } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { lobbyCanStart } from '@bimasa/shared'
import type { Color, TableMove, Friend, FriendRequest, GameAction, GameResult, GameView, Language, Profile, RoomView, Seat } from '@bimasa/shared'
import { prompts } from '@bimasa/i18n'
import { Avatar, AvatarClock } from './Avatar'
import { BlockButton, ReportDialog, RoomChat, type RunCommand } from './Conversation'
import { Dialog } from './Dialog'
import { ProfileOverview } from './PlayerProfile'
import { RenkBoard } from './GameBoards'
import { OkeyBoard, WinningRack } from './OkeyBoard'
import { WaitingRoom } from './Lobby'
import { animateTableMove, readTableMotion, type TableMotionFrame } from './table-motion'
import { ReactionBubble } from './TableReactionBubble'
import { OpponentHand } from './UnoPieces'
import { AftergameChallenge, CommonGround, MomentAnswer, PlayerReactions } from './SocialMoments'
import './table.css'
import './uno.css'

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

function Timer({ deadline, clockOffset = 0 }: { deadline: number | null; clockOffset?: number }) {
  const { t } = useTranslation()
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!deadline) return
    const interval = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(interval)
  }, [deadline])
  if (!deadline) return null
  const time = Math.max(0, Math.ceil((deadline - now - clockOffset) / 1000))
  return <span className={`turn-time ${time < 10 ? 'urgent' : ''}`} title={t('timeLeft', { count: time })} aria-label={t('timeLeft', { count: time })}><Clock3 size={16}/>{time}s</span>
}

function roomTitle(result: GameResult | null | undefined, room: RoomView, t: TFunction) {
  if (result?.reason === 'abandoned') return t('abandoned')
  if (!result?.winners.length) return t('roundDraw')
  const names = result.winners.map((id) => room.players.find((player) => player.id === id)?.nickname).filter(Boolean)
  return names.length === 1 ? t('winner', { name: names[0] }) : t('winners', { names: names.join(' · ') })
}

function ScoreList({ board, room }: { board: GameView; room: RoomView }) {
  const { t } = useTranslation()
  const winners = (board.result ?? board.roundResult)?.winners ?? []
  return <ul className="score-list" aria-label={t('scores')}>
    {room.players.map((player) => <li key={player.id}>
      <Avatar animal={player.avatar} size={30}/><span>{player.nickname}</span>{winners.includes(player.id) && <Trophy size={15}/>}<strong>{board.scores[player.id] ?? 0}</strong>
    </li>)}
  </ul>
}

function resultCard(title: string, game: string, board: GameView | null) {
  const canvas = document.createElement('canvas')
  canvas.width = 960
  canvas.height = 520
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.fillStyle = '#243b2b'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = '#90a878'
  ctx.lineWidth = 2
  ctx.roundRect(23, 23, 914, 474, 31)
  ctx.stroke()
  ctx.save()
  ctx.translate(745, 250)
  ctx.rotate(-0.21)
  for (const radius of [120, 105, 91]) {
    ctx.strokeStyle = radius === 120 ? '#90a878' : '#58765b'
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, 2 * Math.PI)
    ctx.stroke()
  }
  ctx.fillStyle = '#c2ec9b'
  ctx.beginPath()
  ctx.ellipse(0, -3, 49, 37, 0, 0, 2 * Math.PI)
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(-27, 21)
  ctx.lineTo(-36, 43)
  ctx.lineTo(-8, 29)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#243b2b'
  for (const x of [-16, 16]) {
    ctx.beginPath()
    ctx.arc(x, -3, 5, 0, 2 * Math.PI)
    ctx.fill()
  }
  ctx.restore()
  ctx.fillStyle = '#c2ec9b'
  ctx.font = 'bold 29px system-ui'
  ctx.fillText('BiMasa', 64, 93)
  ctx.fillStyle = '#f8efdc'
  ctx.font = 'italic 78px Georgia'
  ctx.fillText(game, 64, 243)
  ctx.font = '35px system-ui'
  ctx.fillText(title, 64, 309, 545)
  ctx.fillStyle = '#c2ec9b'
  ctx.font = 'bold 31px system-ui'
  ctx.fillText(Object.values(board?.scores ?? {}).join('  ·  '), 64, 395)
  const a = document.createElement('a')
  a.download = 'bimasa.png'
  a.href = canvas.toDataURL('image/png')
  a.click()
}

function Prompts({ room, kind, language, command, chat, player, canShare = true, isHost = false }: {
  room: RoomView; player: string; kind: 'icebreaker' | 'winner' | 'revenge'; language: Language
  command: RunCommand; chat: (prompt?: number) => void; canShare?: boolean; isHost?: boolean
}) {
  const { t } = useTranslation()
  const [candidate, setCandidate] = useState<number | null>(null)
  const active = !room.promptHidden && room.prompt !== null ? prompts[room.prompt] : undefined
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

  return <div className="prompt-card moment-card">
    <h3><Sparkles size={17} aria-hidden="true"/>{t(room.promptKind === 'winner' ? 'winnerQuestion' : room.promptKind === 'revenge' ? 'loserRevenge' : heading)}</h3>
    <CommonGround room={room}/>
    {active && <p>{active.text[language]}</p>}
    {selected && selected.id !== active?.id && <p>{selected.text[language]}</p>}
    {active && room.socialMoments && <MomentAnswer key={active.id} choices={active.quickAnswers?.[language]}
      draftKey={`bimasa.moment.${player}.${room.id}.${active.id}`} share={async text => {
        const ok = await command({ type:'chat.send', text, prompt:active.id })
        if (ok) chat()
        return ok
      }}/>}
    <div className="play-controls">
      {active && <button className="quiet-button" onClick={() => chat(active.id)}><MessageCircle size={16}/>{t('reply')}</button>}
      {active && <button className="quiet-button" onClick={() => { void command({ type: 'prompt.dismiss' }) }}>{t('promptSkip')}</button>}
      {active && isHost && <button className="quiet-button" onClick={() => { void command({ type: 'prompt.clear' }) }}>{t('clearPrompt')}</button>}
      {canShare && <button className="quiet-button" onClick={suggest}>{t('newPrompt')}</button>}
      {canShare && selected && <button className="button secondary" onClick={() => {
        void command({ type: 'prompt.choose', kind, prompt: selected.id }).then((ok) => { if (ok) setCandidate(null) })
      }}>{t('promptSelect')}</button>}
    </div>
  </div>
}

function PlayerMenu({ player, viewer, close, command, inGame, aftergame, liked, isFriend, request, openDirect, unavailable, reactionAvailable }: {
  player: Seat; viewer: string; close: () => void; command: RunCommand; inGame: boolean; aftergame: boolean; liked: boolean; isFriend: boolean; request?: FriendRequest; openDirect: () => void; unavailable: boolean; reactionAvailable: boolean
}) {
  const { t } = useTranslation()
  const [reportOpen, setReportOpen] = useState(false)
  const [award, setAward] = useState('')
  const [awardSent, setAwardSent] = useState(false)
  const [reported, setReported] = useState(false)
  const title = t(inGame ? 'playerProfileTitle' : 'playerActions', { name:player.nickname })
  return <Dialog title={title} onClose={close} className={inGame ? 'player-preview' : undefined} animated={inGame}>
    <div className="form-stack">
      <ProfileOverview player={player} viewer={viewer} bot={player.bot} unavailable={unavailable} inGame={inGame} online={player.connected}/>
      {!player.bot && !unavailable && <>
        {reactionAvailable && <PlayerReactions target={player} command={command}/>}
        {isFriend && inGame && <span className="profile-friend-status"><Check size={15} aria-hidden="true"/>{t('profileAlreadyFriends')}</span>}
        {isFriend && <button type="button" className="button primary" onClick={openDirect}><MessageCircle size={16}/>{t('directMessage')}</button>}
        {aftergame && !isFriend && <button className="button primary" disabled={liked} onClick={() => { void command({ type: 'social.like', player: player.id }) }}><Heart size={16}/>{t(liked ? 'liked' : 'like')}</button>}
        {!isFriend && <button className="button secondary" disabled={Boolean(request && !request.incoming)} onClick={() => {
          void command({ type: request?.incoming ? 'friend.accept' : 'friend.request', player: player.id })
        }}><UserRoundPlus size={16}/>{t(request?.incoming ? 'friendAccept' : request ? 'requestPending' : 'friendRequest')}</button>}
        {aftergame && <form className="form-stack" onSubmit={(event) => {
          event.preventDefault()
          void command({ type: 'award.send', player: player.id, award: Number(award) }).then((ok) => { if (ok) setAwardSent(true) })
        }}><label className="field"><span>{t('award')}</span><select value={award} onChange={(event) => setAward(event.target.value)}>
          <option value="" disabled>{t('award')}</option>
          {[0, 1, 2, 3].map((choice) => <option value={choice} key={choice}>{t(`award${choice}`)}</option>)}
        </select></label><button className="button secondary" disabled={award === '' || awardSent}>{t(awardSent ? 'awardSent' : 'award')}</button></form>}
        <div className={inGame ? 'profile-safety-actions' : 'form-stack'}>
          <button className={inGame ? 'quiet-button' : 'button secondary'} onClick={() => { void command({ type: 'social.mute', player: player.id }).then((ok) => { if (ok) close() }) }}><VolumeX size={16}/>{t('mutePlayer')}</button>
          <BlockButton player={player.id} command={async (value) => { const ok = await command(value); if (ok) close(); return ok }}/>
          {reported ? <p role="status" className="muted">{t('reported')}</p> : <button className="quiet-button" onClick={() => setReportOpen(true)}><Flag size={16}/>{t('report')}</button>}
        </div>
      </>}
    </div>
    {reportOpen && <ReportDialog onClose={() => setReportOpen(false)} onReport={async (reason) => { const ok = await command({ type: 'social.report', player: player.id, reason }); if (ok) setReported(true); return ok }}/>}
  </Dialog>
}

function PlayerResults({ room, player, friends, requests, command, busy, openPlayer }: {
  room: RoomView; player: Profile; friends: Friend[]; requests: FriendRequest[];
  command: RunCommand; busy: boolean; openPlayer: (seat: Seat) => void
}) {
  const { t } = useTranslation()
  const winners = room.board?.result?.winners ?? []
  return <ul className="uno-results" aria-label={t('scores')}>
    {room.players.map(seat => {
      const won = winners.includes(seat.id)
      const liked = room.liked.includes(seat.id)
      const friend = friends.some(item => item.id === seat.id)
      const request = requests.find(item => item.player.id === seat.id)
      const unavailable = room.connectionUnavailable?.includes(seat.id)
      const humanOpponent = !seat.bot && seat.id !== player.id && (room.game === 'renk' || room.chat && !room.practice)
      const connectLabel = unavailable ? 'connectionUnavailable'
        : friend ? liked ? 'connectionMutual' : 'friends'
        : request?.incoming ? 'friendAccept'
        : liked || request ? 'requestPending'
        : 'friendRequest'
      const actionable = !unavailable && !friend && (!liked && !request || request?.incoming)
      return <li key={seat.id} className={won ? 'uno-result-winner' : ''}>
        <Avatar animal={seat.avatar} size={40}/>
        <div className="uno-result-name">
          <strong>{seat.nickname}</strong>
          <small>{[
            won ? t('matchWinner') : null,
            seat.bot ? t('bot') : null,
            room.game === 'okey' || room.length === 'standard' ? t('matchPoints', { count: room.board?.scores[seat.id] ?? 0 }) : null,
            room.aftergameChallenge?.participants?.includes(seat.id) ? t('challengeParticipant') : null,
          ].filter(Boolean).join(' · ')}</small>
        </div>
        {humanOpponent && <div className="uno-result-controls">
          <button type="button" className="button secondary uno-connect" disabled={!actionable || busy}
            onClick={() => { void command({ type: request?.incoming ? 'friend.accept' : 'social.like', player: seat.id }) }}>
            {friend ? <Check size={16}/> : unavailable ? <Ban size={16}/> : !actionable ? <Clock size={16}/> : <UserRoundPlus size={16}/>}
            {t(connectLabel)}
          </button>
          <button type="button" className="icon-button" title={t('playerActions', { name: seat.nickname })} aria-label={t('playerActions', { name: seat.nickname })} onClick={() => openPlayer(seat)}><Ellipsis size={18}/></button>
        </div>}
      </li>
    })}
  </ul>
}

function Aftergame({ room, player, command, language, openChat, friends, requests, findNew, openPlayer, busy, goHome }: {
  room: RoomView; player: Profile; command: RunCommand; language: Language; openChat: (prompt?: number) => void; friends: Friend[]; requests: FriendRequest[]; findNew: () => void; openPlayer: (seat: Seat) => void; busy: boolean; goHome: () => void
}) {
  const { t } = useTranslation()
  const result = room.board?.result
  const uno = room.game === 'renk'
  const canRematch = lobbyCanStart(room)
  const kind = result?.winners.length
    ? result.winners.includes(player.id) ? 'winner' : 'revenge'
    : 'icebreaker'
  const requested = room.rematch.includes(player.id)
  const nomination = room.mode === 'teams' && kind === 'revenge'
  const canSharePrompt = !nomination || room.revengeRepresentative === player.id
  const losingSeats = room.players.filter((seat) => !result?.winners.includes(seat.id) && !seat.bot)
  const representative = losingSeats.find((seat) => seat.id === room.revengeRepresentative)
  const finalRoundWinner = room.players.find((seat) => seat.id === room.board?.roundResult?.roundWinner)
  const chatAvailable = room.chat && !room.practice
  const nextGame = room.game === 'renk' ? 'okey' : 'renk'
  const switchVote = room.switchVotes?.[player.id]
  const humanCount = room.players.filter(seat => !seat.bot && seat.connected).length
  const switchCount = Object.values(room.switchVotes ?? {}).filter(game => game === nextGame).length
  const showConversationPrompt = chatAvailable && !room.aftergameChallenge && Boolean(room.socialMoments)
  return <div className={`aftergame aftergame-lounge ${uno ? "uno-aftergame" : ""}`}>
    <div className="result-heading"><div className="result-emblem"><Trophy size={24} aria-hidden="true"/></div>
      <div><p>{t('aftergame')}</p><h1>{roomTitle(result, room, t)}</h1></div>
    </div>
    <AftergameChallenge room={room} player={player.id} language={language} command={command} openChat={openChat} busy={busy}/>
    <PlayerResults room={room} player={player} friends={friends} requests={requests} command={command} busy={busy} openPlayer={openPlayer}/>
    {room.board?.kind === 'okey' && <WinningRack board={room.board}/>}
    {room.board?.kind === 'okey' && room.board.drawCause === 'no_stock_progress' && <p>{t('stalledHand')}</p>}
    {!uno && finalRoundWinner && <p className="muted">{t('roundHighlight', { name: finalRoundWinner.nickname })}</p>}
    {room.players.some(({ id }) => [0, 1, 2, 3].some((award) => room.awards[`${id}:${award}`])) && <ul className="score-list" aria-label={t('award')}>
      {room.players.flatMap((seat) => [0, 1, 2, 3].map((award) => {
        const count = room.awards[`${seat.id}:${award}`] ?? 0
        return count > 0 ? <li key={`${seat.id}:${award}`}><Sparkles size={15}/><span>{seat.nickname} · {t(`award${award}`)}</span><strong>{count}</strong></li> : null
      }))}
    </ul>}
    <div className="after-actions">
      {!uno && chatAvailable && <button className="button primary" onClick={() => { openChat(); void command({type:'room.stay'}) }}><MessageCircle size={17}/>{t('stayChat')}</button>}
      {room.canContinue ? <>
        <button className={`button ${uno ? "primary" : "secondary"}`} disabled={requested || busy} onClick={() => { void command({ type: 'room.continue' }) }}><RotateCw size={17}/>{t(requested ? 'rematchRequested' : 'casualContinue')}</button>
        <button className="button secondary" disabled={room.groupRequeueVotes?.includes(player.id)} onClick={() => { void command({ type: 'room.requeue' }) }}>{t('groupRequeue')}</button>
        </> : canRematch && <button className={`button ${!uno && chatAvailable ? 'secondary' : 'primary'}`} disabled={requested || busy} onClick={() => { void command({ type: 'room.rematch' }) }}><RotateCw size={17}/>{t(requested ? 'rematchRequested' : 'rematch')}</button>}
      {uno && chatAvailable && <button className={`button ${canRematch || room.canContinue ? 'secondary' : 'primary'}`} onClick={() => { openChat(); void command({ type: 'room.stay' }) }}><MessageCircle size={17}/>{t('stayChat')}</button>}
      {uno && <button className="button secondary" disabled={busy} onClick={goHome}><House size={17}/>{t('leaveForHome')}</button>}
      <button className={`button ${uno ? "quiet-button" : "secondary"}`} disabled={busy} onClick={findNew}><ArrowRight size={17}/>{t('findNew')}</button>
      <button className="quiet-button" onClick={() => resultCard(t('resultCard'), t(room.game), room.board)}><Download size={17}/>{t('shareResult')}</button>
    </div>
    {room.canContinue && <p className="muted">{t('casualConsent')}</p>}
    {chatAvailable && !room.canContinue && humanCount >= 2 && (nextGame !== 'okey' || room.players.filter(seat => !seat.bot).length <= 4) && <button className="quiet-button" disabled={switchVote === nextGame} onClick={() => { void command({ type: 'room.switch', game: nextGame }) }}>
      {t('switchGame', { game: t(nextGame) })}{switchCount > 0 ? ` · ${switchCount}/${humanCount}` : ''}
    </button>}
    {showConversationPrompt && nomination && <section className="prompt-card">
      <h3>{t('nominee')}</h3>
      <p>{representative ? t('currentRepresentative', { name: representative.nickname }) : t(room.revengeVote ? 'waitNominee' : 'chooseNominee')}</p>
      {!representative && <div className="play-controls">{losingSeats.map((seat) => <button key={seat.id} className="button secondary" aria-pressed={room.revengeVote === seat.id} onClick={() => { void command({ type: 'revenge.nominate', player: seat.id }) }}>{seat.nickname}</button>)}</div>}
    </section>}
    {showConversationPrompt && (canSharePrompt || room.prompt !== null) && <Prompts room={room} player={player.id} kind={kind} language={language} command={command} chat={openChat} canShare={canSharePrompt} isHost={room.host === player.id}/>}
  </div>
}

export default function Table({ room, player, friends, requests, language, command, busy, gameplayBusy = false, gameplayState = 'idle', gameplayError = '', clockOffset = 0, findNew, goHome, openDirect, lobbyTransition }: {
  room: RoomView; player: Profile; friends: Friend[]; requests: FriendRequest[]; language: Language
  command: RunCommand; busy: boolean; gameplayBusy?: boolean; gameplayState?: string; gameplayError?: string; clockOffset?: number; findNew: () => void; goHome: () => void; openDirect: (player: Friend) => void; lobbyTransition: (method: "quick" | "practice" | "invite") => void
}) {
  const { t } = useTranslation()
  const [sound, setSound] = useState(audioEnabled)
  const [chat, setChat] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  const [foldOnTurn, setFoldOnTurn] = useState(() => localStorage.getItem('bimasa.foldChat') === 'yes')
  const [selectedSeat, setSelectedPlayer] = useState<Seat | null>(null)
  const selectedPlayer = room.players.find(seat => seat.id === selectedSeat?.id)
  const [promptReply, setPromptReply] = useState<number>()
  const [chatRevision, setChatRevision] = useState(0)
  const [closedWin, setClosedWin] = useState<number | null>(null)
  const board = room.board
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
          : move.action === 'play' ? 'play'
          : move.action === 'take' || move.action === 'draw' || move.draws?.length ? board?.kind === 'renk' ? 'draw' : 'tile'
          : move.action === 'discard' ? 'discard' : undefined)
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
    } else if ((firstDeal || previous?.board.turn !== board.turn) && board.turn === player.id && !board.roundResult) {
      later(() => moveSound('turn'), 95)
    }
  }, [board, gameplayState, player.id, room.players, room.status, t])
  const active = room.status === 'playing' || room.status === 'aftergame'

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

  const roomChat = room.chat && !room.practice
  function wrap(content: ReactNode) {
    return <div className={`room-layout ${roomChat ? 'with-chat' : ''} ${roomChat && chat ? 'chat-open' : ''}`}>{content}
      {roomChat && <RoomChat foldOnTurn={foldOnTurn} setFoldOnTurn={(fold) => { setFoldOnTurn(fold); localStorage.setItem('bimasa.foldChat', fold ? 'yes' : 'no') }} promptReply={promptReply} clearPromptReply={() => setPromptReply(undefined)} historyRevision={chatRevision} connected={gameplayState !== 'reconnecting'} room={room} player={player} command={command} open={chat} setOpen={setChat}/>}
    </div>
  }

  const playerMenu = selectedPlayer && <PlayerMenu key={selectedPlayer.id} player={selectedPlayer} viewer={player.id} inGame={room.status === 'playing'}
      aftergame={room.status === 'aftergame'} liked={room.liked.includes(selectedPlayer.id)} isFriend={friends.some(({ id }) => id === selectedPlayer.id)} request={requests.find(item => item.player.id === selectedPlayer.id)}
      reactionAvailable={Boolean(room.socialMoments?.targets.includes(selectedPlayer.id))} unavailable={Boolean(room.connectionUnavailable?.includes(selectedPlayer.id))} openDirect={() => {
        const friend = friends.find(({ id }) => id === selectedPlayer.id)
        if (friend) { setSelectedPlayer(null); openDirect(friend) }
      }} command={async (value) => {
      const ok = await command(value)
      if (ok && (value.type === 'social.block' || value.type === 'social.mute')) setChatRevision((revision) => revision + 1)
      return ok
    }} close={() => setSelectedPlayer(null)}/>

  if (!active) return <main id="main" className="site-main table-main">
    {wrap(<div><WaitingRoom room={room} profile={player} command={(value) => { void command(value) }} busy={busy} transition={lobbyTransition} openPlayer={setSelectedPlayer} clockOffset={clockOffset} embedded/>
      {room.socialMoments && <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
    </div>)}
    {playerMenu}
  </main>

  const uno = room.game === 'renk'
  const liveBoard = room.status === 'playing' && board && !board.roundResult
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
  const manySeats = uno && room.players.length > 4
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
      const seatLabel = [seat.bot ? t('bot') : !seat.connected ? t('notOnline') : '', board && uno ? t('unoCardCount', { count }) : ''].filter(Boolean).join(' · ')
      const opponent = seat.id !== player.id
      const affected = specialCues.findLast(cue => cue.target === seat.id)
      const partner = room.mode === 'teams' && index === 2
      return <li className={`seat-${position} ${turn ? 'seat-turn' : ''} ${affected ? 'seat-affected' : ''}`} key={seat.id} data-seat-id={seat.id}
        data-effect-color={affected?.color} style={manySeats ? { '--seat-x': `${x * 100}%` } as CSSProperties : undefined}>
        <span className="seat-avatar">
          {opponent && room.status === 'playing'
            ? <button type="button" className="seat-profile-trigger" aria-haspopup="dialog"
              aria-label={t('playerProfileOpen', { name:seat.nickname })} onClick={() => setSelectedPlayer(seat)}>
              <Avatar animal={seat.avatar} size={44} square/>
            </button> : <Avatar animal={seat.avatar} size={44} square/>}
          <ReactionBubble room={room} target={seat.id} clockOffset={clockOffset}/>
          {turn && <AvatarClock deadline={timerDeadline} duration={room.turnDurationMs ?? 45_000} clockOffset={clockOffset}/>}
        </span>
        <div className="seat-info">
          <strong title={seat.nickname}>{seat.nickname}</strong>
          {seatLabel && <small>{seatLabel}</small>}
          {specialCues.some(cue => cue.effect === 'declare' && cue.target === seat.id) &&
            <span className="seat-effect" aria-label={t('motionDeclared')} title={t('motionDeclared')}><Flag size={14}/></span>}
          {specialCues.some(cue => cue.effect === 'skip' && cue.target === seat.id) && <span className="seat-effect" aria-label={t('motionSkipped')} title={t('motionSkipped')}><Ban size={14}/></span>}
          {partner && <small className="seat-partner">{t('partnerSeat')}</small>}
          {!seat.connected && <small><Timer deadline={seat.reconnectUntil ?? null} clockOffset={clockOffset}/></small>}
        </div>
        {uno && opponent && (liveBoard || presentingResult) && <OpponentHand count={count}/>}
        {opponent && !seat.bot && room.status !== 'playing' && <button className="icon-button seat-menu" aria-label={t('playerActions', { name: seat.nickname })} title={t('playerActions', { name: seat.nickname })} onClick={() => setSelectedPlayer(seat)}><Ellipsis size={17}/></button>}
      </li>
    })}
  </ul>
  return <main id="main" className="site-main table-main">
    {wrap(<section ref={gameFrame} className={`game-board ${uno ? "uno-game" : "okey-game"}`} data-result-pending={presentingResult || undefined}>
      <header className="table-header">
        <div><span className="table-game-label">{t(room.game)} · {uno && room.mode !== 'teams' ? t('lobbyCapacity', { count: room.players.length }) : t(room.mode)}{room.practice || room.casualRestart ? ' · ' + t('practice') : ''}</span>
          {!showAftergame && <h1 role="status">{presentingResult ? roomTitle(board?.result ?? board?.roundResult, room, t) : board
            ? t(board.roundResult ? 'gameOver' : board.turn === player.id ? 'yourTurn' : 'otherTurn', { name: currentTurn?.nickname ?? '' })
            : t('gameStarting')}</h1>}
        </div>
        <div className="table-buttons">
          <button className="icon-button" onClick={toggleSound} aria-label={t(sound ? 'soundOff' : 'soundOn')} title={t(sound ? 'soundOff' : 'soundOn')}>{sound ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button>
          {(!uno || room.status !== 'aftergame') && <button className="icon-button" onClick={() => { void command({ type: 'room.leave' }) }} disabled={busy} aria-label={t('leave')} title={t('leave')}><DoorOpen size={19}/></button>}
        </div>
      </header>
      {(!showAftergame || presentingResult) && <div className="table-notices">
        <p className="game-receipt" role="status">{gameplayState === 'rejected' && gameplayError ? t(gameplayError, { defaultValue:t('action_rejected') })
          : gameplayState !== 'idle' ? t(`action_${gameplayState}`) : ''}</p>
        <p key={moveCue?.version} className="move-cue" role="status">{moveCue?.text}</p>
      </div>}
      {!uno && room.status === 'aftergame' && !showAftergame && <div className="result-seats">{seats}</div>}
      {showAftergame ? <Aftergame room={room} player={player} command={command} language={language} openChat={openChat} friends={friends} requests={requests} findNew={findNew} openPlayer={setSelectedPlayer} busy={busy} goHome={goHome}/>
        : board && <>
          {board.kind === 'renk' ? <RenkBoard clockOffset={clockOffset} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy || Boolean(presentingResult)} seats={seats} effect={effect}/>
            : <OkeyBoard key={room.rackKey ?? board.round} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy} seats={seats}/>}
          {room.socialMoments && liveBoard && board.turn !== player.id && !presentingResult && <details className="social-moment-turn">
            <summary>{t('momentTitle')}</summary>
            <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>
          </details>}
          {board.roundResult && !presentingResult && <div className="round-summary">
            <h2>{roomTitle(board.roundResult, room, t)}</h2>
            <ScoreList board={board} room={room}/>
            <button className="button primary" disabled={busy} onClick={() => { void command({ type: 'room.next' }) }}><ArrowRight size={17}/>{t('nextRound')}</button>
            {roomChat && <Prompts room={room} player={player.id} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
          </div>}
        </>}
    </section>)}
    {board?.kind === 'okey' && winningSeat && closedWin !== board.version && !(room.status === 'aftergame' && room.aftergameChallenge) && <Dialog
      title={t('okeyWinnerOpened', { name: winningSeat.nickname })} className="okey-victory" onClose={() => setClosedWin(board.version)}>
      <div className="okey-victory-crest"><Avatar animal={winningSeat.avatar} size={66} square/><Crown size={30} aria-hidden="true"/></div>
      {room.mode === 'teams' && <p>{roomTitle(board.result ?? board.roundResult, room, t)}</p>}
      <WinningRack board={board}/>
      <div className="okey-victory-actions">
        {room.status !== 'aftergame'
          ? <button className="button primary" disabled={busy} onClick={() => { void command({ type: 'room.next' }) }}><ArrowRight size={17}/>{t('nextRound')}</button>
          : room.players.length === room.capacity && <button className="button primary" disabled={busy || room.rematch.includes(player.id)} onClick={() => { void command({ type: 'room.rematch' }) }}><RotateCw size={17}/>{t(room.rematch.includes(player.id) ? 'rematchRequested' : 'rematch')}</button>}
        {roomChat && <button className="button secondary" onClick={() => {
          setClosedWin(board.version); openChat()
          if (room.status === 'aftergame') void command({ type: 'room.stay' })
        }}><MessageCircle size={17}/>{t('stayChat')}</button>}
        {room.status === 'aftergame' && <button className="button secondary" onClick={() => setClosedWin(board.version)}>{t('okeyResultPlayers')}</button>}
        <button className="quiet-button" disabled={busy} onClick={goHome}><House size={17}/>{t('leaveForHome')}</button>
      </div>
    </Dialog>}
    {playerMenu}
  </main>
}
