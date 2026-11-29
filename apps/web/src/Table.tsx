import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Ban, Repeat2, ArrowRight, Crown, Clock3, DoorOpen, Download, Ellipsis, Check, Clock, House, Flag, Heart, MessageCircle, RotateCw, Sparkles, Trophy, UserRoundPlus, Volume2, VolumeX } from 'lucide-react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { Friend, FriendRequest, GameAction, GameResult, GameView, Language, Profile, RoomView, Seat } from '@bimasa/shared'
import { prompts } from '@bimasa/i18n'
import { Avatar, AvatarClock } from './Avatar'
import { BlockButton, ReportDialog, RoomChat, type RunCommand } from './Conversation'
import { Dialog } from './Dialog'
import { ProfileOverview } from './PlayerProfile'
import { RenkBoard } from './GameBoards'
import { OkeyBoard, WinningRack } from './OkeyBoard'
import { WaitingRoom } from './Lobby'
import { animateTableMove, readTableMotion, type TableMotionFrame } from './table-motion'
import { OpponentHand } from './UnoPieces'
import './table.css'
import './uno.css'

const audioEnabled = () => localStorage.getItem('bimasa.sound') === 'on'
let audio: AudioContext | undefined

function moveSound(cue: "play" | "draw" | "tile" | "discard" | "turn" | "finish" = "play") {
  if (!window.AudioContext) return
  try {
    audio ??= new AudioContext()
    void audio.resume().then(() => {
      if (!audio) return
      const oscillator = audio.createOscillator()
      const volume = audio.createGain()
      const start = audio.currentTime
      oscillator.type = 'sine'
      const tones = { play: [350, 245], draw: [245, 330], tile: [420, 530], discard: [260, 165], turn: [380, 510], finish: [450, 670] }
      oscillator.frequency.setValueAtTime(tones[cue][0], start)
      oscillator.frequency.exponentialRampToValueAtTime(tones[cue][1], start + 0.09)
      volume.gain.setValueAtTime(0.065, start)
      volume.gain.exponentialRampToValueAtTime(0.001, start + 0.12)
      oscillator.connect(volume).connect(audio.destination)
      oscillator.start(start)
      oscillator.stop(start + 0.13)
    }).catch(() => {})
  } catch {
    // Sound is optional on browsers that restrict Web Audio.
  }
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

function Prompts({ room, kind, language, command, chat, canShare = true, isHost = false }: {
  room: RoomView; kind: 'icebreaker' | 'winner' | 'revenge'; language: Language
  command: RunCommand; chat: (prompt: number) => void; canShare?: boolean; isHost?: boolean
}) {
  const { t } = useTranslation()
  const [candidate, setCandidate] = useState<number | null>(null)
  const active = !room.promptHidden && room.prompt !== null ? prompts[room.prompt] : undefined
  const selected = candidate !== null ? prompts[candidate] : undefined
  const heading = kind === 'winner' ? 'winnerQuestion' : kind === 'revenge' ? 'loserRevenge' : 'icebreaker'
  function suggest() {
    const blocked = new Set([room.prompt, candidate])
    const available = prompts.filter(({ id }) => !blocked.has(id))
    setCandidate(available[Math.floor(Math.random() * available.length)]?.id ?? null)
  }

  return <div className="prompt-card">
    <h3><Sparkles size={17}/>{t(room.promptKind === 'winner' ? 'winnerQuestion' : room.promptKind === 'revenge' ? 'loserRevenge' : heading)}</h3>
    {active && <p>{active.text[language]}</p>}
    {selected && <p>{selected.text[language]}</p>}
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

function PlayerMenu({ player, close, command, aftergame, liked, isFriend, request, openDirect, unavailable }: {
  player: Seat; close: () => void; command: RunCommand; aftergame: boolean; liked: boolean; isFriend: boolean; request?: FriendRequest; openDirect: () => void; unavailable: boolean
}) {
  const { t } = useTranslation()
  const [reportOpen, setReportOpen] = useState(false)
  const [award, setAward] = useState('')
  const [awardSent, setAwardSent] = useState(false)
  const [reported, setReported] = useState(false)
  return <Dialog title={t('playerActions', { name: player.nickname })} onClose={close}>
    <div className="form-stack">
      <ProfileOverview player={player}/>
      {isFriend && <button type="button" className="button primary" onClick={openDirect}><MessageCircle size={16}/>{t('directMessage')}</button>}
      {aftergame && !unavailable && !isFriend && <button className="button primary" disabled={liked} onClick={() => { void command({ type: 'social.like', player: player.id }) }}><Heart size={16}/>{t(liked ? 'liked' : 'like')}</button>}
      {!isFriend && <button className="button secondary" disabled={unavailable || Boolean(request && !request.incoming)} onClick={() => {
        void command({ type: request?.incoming ? 'friend.accept' : 'friend.request', player: player.id })
      }}><UserRoundPlus size={16}/>{t(unavailable ? 'connectionUnavailable' : request?.incoming ? 'friendAccept' : request ? 'requestPending' : 'friendRequest')}</button>}
      {aftergame && <form className="form-stack" onSubmit={(event) => {
        event.preventDefault()
        void command({ type: 'award.send', player: player.id, award: Number(award) }).then((ok) => { if (ok) setAwardSent(true) })
      }}><label className="field"><span>{t('award')}</span><select value={award} onChange={(event) => setAward(event.target.value)}>
        <option value="" disabled>{t('award')}</option>
        {[0, 1, 2, 3].map((choice) => <option value={choice} key={choice}>{t(`award${choice}`)}</option>)}
      </select></label><button className="button secondary" disabled={award === '' || awardSent}>{t(awardSent ? 'awardSent' : 'award')}</button></form>}
      <button className="button secondary" onClick={() => { void command({ type: 'social.mute', player: player.id }).then((ok) => { if (ok) close() }) }}><VolumeX size={16}/>{t('mutePlayer')}</button>
      <BlockButton player={player.id} command={async (value) => { const ok = await command(value); if (ok) close(); return ok }}/>
      {reported ? <p role="status" className="muted">{t('reported')}</p> : <button className="quiet-button" onClick={() => setReportOpen(true)}><Flag size={16}/>{t('report')}</button>}
    </div>
    {reportOpen && <ReportDialog onClose={() => setReportOpen(false)} onReport={async (reason) => { const ok = await command({ type: 'social.report', player: player.id, reason }); if (ok) setReported(true); return ok }}/>}
  </Dialog>
}

function UnoResults({ room, player, friends, requests, command, busy, openPlayer }: {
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
      const humanOpponent = !seat.bot && seat.id !== player.id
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
            room.length === 'standard' ? t('matchPoints', { count: room.board?.scores[seat.id] ?? 0 }) : null,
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
  const canRematch = room.players.length === room.capacity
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
  return <div className={`aftergame lounge ${uno ? "uno-aftergame" : ""}`}>
    <div className="result-heading"><div className="result-emblem"><Trophy size={34}/></div>
      <h1>{t('aftergame')}</h1><p>{roomTitle(result, room, t)}</p>
    </div>
    {!uno && room.board && <ScoreList board={room.board} room={room}/>}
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
    {uno && <UnoResults room={room} player={player} friends={friends} requests={requests} command={command} busy={busy} openPlayer={openPlayer}/>}
    {room.canContinue && <p className="muted">{t('casualConsent')}</p>}
    {chatAvailable && !room.canContinue && humanCount >= 2 && <button className="quiet-button" disabled={switchVote === nextGame} onClick={() => { void command({ type: 'room.switch', game: nextGame }) }}>
      {t('switchGame', { game: t(nextGame) })}{switchCount > 0 ? ` · ${switchCount}/${humanCount}` : ''}
    </button>}
    {!uno && chatAvailable && room.players.some(seat => !seat.bot && seat.id !== player.id) && <section className="connection-card">
      <h3><Heart size={17}/>{t('tableConnection')}</h3>
      <p>{t('connectionHint')}</p>
      <ul>{room.players.filter(seat => !seat.bot && seat.id !== player.id).map(seat => {
        const mutual = room.liked.includes(seat.id) && friends.some(friend => friend.id === seat.id)
        return <li key={seat.id}><Avatar animal={seat.avatar} size={30}/><strong>{seat.nickname}</strong>
          <button className="button secondary" disabled={room.liked.includes(seat.id) || friends.some(friend => friend.id === seat.id)} onClick={() => { void command({ type: 'social.like', player: seat.id }) }}>
            {t(mutual ? 'connectionMutual' : room.liked.includes(seat.id) ? 'liked' : friends.some(friend => friend.id === seat.id) ? 'friends' : 'playTogether')}
          </button></li>
      })}</ul>
    </section>}
    {room.chat && !room.practice && nomination && <section className="prompt-card">
      <h3>{t('nominee')}</h3>
      <p>{representative ? t('currentRepresentative', { name: representative.nickname }) : t(room.revengeVote ? 'waitNominee' : 'chooseNominee')}</p>
      {!representative && <div className="play-controls">{losingSeats.map((seat) => <button key={seat.id} className="button secondary" aria-pressed={room.revengeVote === seat.id} onClick={() => { void command({ type: 'revenge.nominate', player: seat.id }) }}>{seat.nickname}</button>)}</div>}
    </section>}
    {room.chat && !room.practice && (canSharePrompt || room.prompt !== null) && <Prompts room={room} kind={kind} language={language} command={command} chat={openChat} canShare={canSharePrompt} isHost={room.host === player.id}/>}
  </div>
}

export default function Table({ room, player, friends, requests, language, command, busy, gameplayBusy = false, gameplayState = 'idle', clockOffset = 0, findNew, goHome, openDirect }: {
  room: RoomView; player: Profile; friends: Friend[]; requests: FriendRequest[]; language: Language
  command: RunCommand; busy: boolean; gameplayBusy?: boolean; gameplayState?: string; clockOffset?: number; findNew: () => void; goHome: () => void; openDirect: (player: Friend) => void
}) {
  const { t } = useTranslation()
  const [sound, setSound] = useState(audioEnabled)
  const [chat, setChat] = useState(() => window.matchMedia('(min-width: 900px)').matches)
  const [foldOnTurn, setFoldOnTurn] = useState(() => localStorage.getItem('bimasa.foldChat') === 'yes')
  const [selectedPlayer, setSelectedPlayer] = useState<Seat | null>(null)
  const [promptReply, setPromptReply] = useState<number>()
  const [chatRevision, setChatRevision] = useState(0)
  const [closedWin, setClosedWin] = useState<number | null>(null)
  const board = room.board
  const prior = useRef<TableMotionFrame | null>(null)
  const previousStatus = useRef(room.status)
  const stopMotion = useRef<(() => void) | undefined>(undefined)
  const gameFrame = useRef<HTMLElement>(null)
  const [moveCue, setMoveCue] = useState<{text:string; version:number; effect?: 'skip' | 'reverse' | 'draw2' | 'wild4' | 'wild'; target?: string} | null>(null)
  useEffect(() => () => stopMotion.current?.(), [])
  useLayoutEffect(() => {
    const previous = prior.current
    const status = previousStatus.current
    previousStatus.current = room.status
    const frame = gameFrame.current
    if (!board || !frame || gameplayState === 'reconnecting') {
      stopMotion.current?.()
      prior.current = null
      setMoveCue(null)
      return
    }
    if (previous?.board.version === board.version && previous.board.kind === board.kind) return
    prior.current = readTableMotion(frame, board)
    stopMotion.current?.()
    const move = board.move
    const sequential = previous && previous.board.kind === board.kind && board.version === previous.board.version + 1
    const firstDeal = !previous && status === 'ready' && move?.action === 'deal'
    if (!move || move.version !== board.version || (!sequential && !firstDeal)) {
      setMoveCue(null)
      return
    }
    stopMotion.current = animateTableMove(frame, previous, board, move, player.id)
    const name = room.players.find(seat => seat.id === move.actor)?.nickname
    const target = move.skipped ?? move.penaltyTarget
    const targetName = room.players.find(seat => seat.id === target)?.nickname
    const cardKind = move.card?.kind
    const effect = cardKind === 'skip' && move.skipped ? 'skip'
      : cardKind === 'reverse' && board.kind === 'renk' && previous?.board.kind === 'renk' && previous.board.direction !== board.direction ? 'reverse'
      : cardKind === 'draw2' || cardKind === 'wild4' || cardKind === 'wild' ? cardKind
      : move.action === 'chooseColor' ? 'wild'
      : undefined
    const color = board.kind === 'renk' && board.color ? t(board.color) : ''
    const key = effect === 'skip' ? 'unoSkipped'
      : effect === 'draw2' || effect === 'wild4' ? targetName ? 'unoPenaltyTarget' : 'unoPenalty'
      : effect === 'wild' ? 'unoColorChanged'
      : effect === 'reverse' ? 'playedReverse'
      : move.action === 'play' ? 'playedCard'
      : move.action === 'draw' ? board.kind === 'renk' ? 'drewCard' : 'drewTile'
      : move.action === 'take' ? 'tookDiscard'
      : move.action === 'discard' || move.action === 'finish' ? 'discardedTile'
      : undefined
    setMoveCue(key ? {
      text: t(key, { name, target: targetName, amount: effect === 'draw2' ? 2 : 4, color }),
      version: board.version, effect, target,
    } : null)
    if (sound) {
      if (move.completed) moveSound('finish')
      else if (move.action === 'take' || move.action === 'draw' || move.draws?.length) moveSound(board.kind === 'renk' ? 'draw' : 'tile')
      else if (move.action === 'play') moveSound('play')
      else if (move.action === 'discard') moveSound('discard')
    }
  }, [board, gameplayState, player.id, room.players, room.status, sound, t])
  useEffect(() => {
    if (!moveCue) return
    const timeout = window.setTimeout(() => setMoveCue(null), moveCue.effect ? 1700 : 1200)
    return () => clearTimeout(timeout)
  }, [moveCue])
  const active = room.status === 'playing' || room.status === 'aftergame'

  function gameAction(action: GameAction) {
    if (!board || gameplayBusy) return
    void command({ type: 'game.action', roomId: room.id, actionId: crypto.randomUUID(), version: board.version, action })
  }

  useEffect(() => {
    if (sound && room.status === 'playing' && board?.turn === player.id) moveSound('turn')
  }, [sound, board?.turn, player.id, room.status])

  useEffect(() => {
    if (foldOnTurn && board?.turn === player.id && room.status === 'playing' && window.matchMedia('(max-width: 899px)').matches) setChat(false)
  }, [board?.turn, foldOnTurn, player.id, room.status])

  function toggleSound() {
    setSound(!sound)
    localStorage.setItem('bimasa.sound', sound ? 'off' : 'on')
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

  if (!active) return <main id="main" className="site-main table-main">
    {wrap(<div><WaitingRoom room={room} profile={player} command={(value) => { void command(value) }} busy={busy} embedded/>
      {roomChat && <Prompts room={room} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
    </div>)}
  </main>

  const uno = room.game === 'renk'
  const liveBoard = room.status === 'playing' && board && !board.roundResult
  const winningSeat = board?.kind === 'okey' && board.winningHand ? room.players.find(seat => seat.id === board.winningHand?.player) : undefined
  const currentTurn = room.players.find(({ id }) => id === board?.turn)
  const timerDeadline = gameplayState === 'reconnecting' ? null : room.deadline
  const effect = moveCue?.effect
    ? <p key={moveCue.version} className="uno-effect" data-effect={moveCue.effect} role="status">
      {moveCue.effect === 'skip' ? <Ban size={17} aria-hidden="true"/>
        : moveCue.effect === 'reverse' ? <Repeat2 size={17} aria-hidden="true"/>
        : moveCue.effect === 'wild' ? <span className="uno-wild-mark" aria-hidden="true"><i/><i/><i/><i/></span>
        : <strong aria-hidden="true">{moveCue.effect === 'draw2' ? '+2' : '+4'}</strong>}
      {moveCue.text}
    </p>
    : null
  const seats = <ul className="table-seats spatial-seats">
        {room.players.map((_, index) => {
          const local = Math.max(0, room.players.findIndex(({ id }) => id === player.id))
          const seat = room.players[(local + index) % room.players.length]
          const position = room.players.length === 4 ? ['south', 'west', 'north', 'east'][index]
            : room.players.length === 3 ? ['south', 'west', 'east'][index] : ['south', 'north'][index]
          const turn = Boolean(liveBoard && board?.turn === seat.id)
          const count = board?.counts[seat.id] ?? 0
          const opponent = seat.id !== player.id
          const affected = Boolean(moveCue?.effect && moveCue.target === seat.id)
          const partner = room.mode === 'teams' && index === 2
          return <li className={`seat-${position} ${turn ? 'seat-turn' : ''} ${affected ? 'seat-affected' : ''}`} key={seat.id} data-seat-id={seat.id}>
          <span className="seat-avatar">
            <Avatar animal={seat.avatar} size={44} square/>
            {turn && <AvatarClock deadline={timerDeadline} duration={room.turnDurationMs ?? 45_000} clockOffset={clockOffset}/>}
          </span>
          <div className="seat-info">
            <strong title={seat.nickname}>{seat.nickname}</strong>
            <small>{seat.bot ? t('bot') + ' · ' : !seat.connected ? t('notOnline') + ' · ' : ''}{board ? t(uno ? 'unoCardCount' : 'playerPieces', { count }) : ''}</small>
            {board?.move?.version === board?.version && board?.move?.declared && board.move.actor === seat.id &&
              <span className="seat-effect" aria-label={t('motionDeclared')} title={t('motionDeclared')}><Flag size={14}/></span>}
            {affected && moveCue?.effect === 'skip' &&
              <span className="seat-effect" aria-label={t('motionSkipped')} title={t('motionSkipped')}><Ban size={14}/></span>}
            {partner && <small className="seat-partner">{t('partnerSeat')}</small>}
            {!seat.connected && <small><Timer deadline={seat.reconnectUntil ?? null} clockOffset={clockOffset}/></small>}
          </div>
          {uno && liveBoard && opponent && <OpponentHand count={count}/>}
          {opponent && !seat.bot && <button className="icon-button" aria-label={t('playerActions', { name: seat.nickname })} title={t('playerActions', { name: seat.nickname })} onClick={() => setSelectedPlayer(seat)}><Ellipsis size={17}/></button>}
        </li> })}
      </ul>
  return <main id="main" className="site-main table-main">
    {wrap(<section ref={gameFrame} className={`game-board ${uno ? "uno-game" : "okey-game"}`}>
      <header className="table-header">
        <div><span className="table-game-label">{t(room.game)} · {t(room.mode)}{room.practice || room.casualRestart ? ' · ' + t('practice') : ''}</span>
          {room.status !== 'aftergame' && <h1 role="status">{board
            ? t(board.roundResult ? 'gameOver' : board.turn === player.id ? 'yourTurn' : 'otherTurn', { name: currentTurn?.nickname ?? '' })
            : t('gameStarting')}</h1>}
        </div>
        <div className="table-buttons">
          <button className="icon-button" onClick={toggleSound} aria-label={t(sound ? 'soundOff' : 'soundOn')} title={t(sound ? 'soundOff' : 'soundOn')}>{sound ? <Volume2 size={19}/> : <VolumeX size={19}/>}</button>
          {(!uno || room.status !== 'aftergame') && <button className="icon-button" onClick={() => { void command({ type: 'room.leave' }) }} disabled={busy} aria-label={t('leave')} title={t('leave')}><DoorOpen size={19}/></button>}
        </div>
      </header>
      {room.status === 'playing' && <div className="table-notices">
        <p className="game-receipt" role="status">{gameplayState !== 'idle' ? t(`action_${gameplayState}`) : ''}</p>
        <p key={moveCue?.version} className="move-cue" role="status">{!effect && moveCue?.text}</p>
      </div>}
      {!uno && room.status === 'aftergame' && <div className="result-seats">{seats}</div>}
      {room.status === 'aftergame' ? <Aftergame room={room} player={player} command={command} language={language} openChat={openChat} friends={friends} requests={requests} findNew={findNew} openPlayer={setSelectedPlayer} busy={busy} goHome={goHome}/>
        : board && <>
          {board.kind === 'renk' ? <RenkBoard clockOffset={clockOffset} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy} seats={seats} effect={effect}/>
            : <OkeyBoard key={room.rackKey ?? board.round} board={board} room={room} player={player.id} action={gameAction} busy={gameplayBusy} seats={seats}/>}
          {board.roundResult && <div className="round-summary">
            <h2>{roomTitle(board.roundResult, room, t)}</h2>
            <ScoreList board={board} room={room}/>
            <button className="button primary" disabled={busy} onClick={() => { void command({ type: 'room.next' }) }}><ArrowRight size={17}/>{t('nextRound')}</button>
            {roomChat && <Prompts room={room} kind="icebreaker" language={language} command={command} chat={openChat} isHost={room.host === player.id}/>}
          </div>}
        </>}
    </section>)}
    {board?.kind === 'okey' && winningSeat && closedWin !== board.version && <Dialog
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
    {selectedPlayer && <PlayerMenu player={selectedPlayer} aftergame={room.status === 'aftergame'} liked={room.liked.includes(selectedPlayer.id)} isFriend={friends.some(({ id }) => id === selectedPlayer.id)} request={requests.find(item => item.player.id === selectedPlayer.id)}
      unavailable={Boolean(room.connectionUnavailable?.includes(selectedPlayer.id))} openDirect={() => {
        const friend = friends.find(({ id }) => id === selectedPlayer.id)
        if (friend) { setSelectedPlayer(null); openDirect(friend) }
      }} command={async (value) => {
      const ok = await command(value)
      if (ok && (value.type === 'social.block' || value.type === 'social.mute')) setChatRevision((revision) => revision + 1)
      return ok
    }} close={() => setSelectedPlayer(null)}/>}
  </main>
}
