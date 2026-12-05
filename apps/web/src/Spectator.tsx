import { useEffect, useId, useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { RoomView, SpectatorView } from '@bimasa/shared'
import { Avatar } from './Avatar'
import type { RunCommand } from './Conversation'
import './retention.css'

export function SpectatorConsent({ room, command, busy, showLabel = false }: {
  room: RoomView; command: RunCommand; busy: boolean; showLabel?: boolean
}) {
  const { t } = useTranslation()
  const consent = room.spectatorsAllowedByYou
  if (consent === undefined) return null
  const Icon = consent ? Eye : EyeOff
  return <button type="button" className={showLabel ? 'quiet-button' : 'icon-button'} aria-pressed={consent}
    aria-label={t('watchAllow')} title={t('watchAllow')} disabled={busy}
    onClick={() => { void command({ type:'room.spectators', roomId:room.id, enabled:!consent }) }}>
    <Icon size={18} aria-hidden="true"/>{showLabel && t('watchAllow')}
  </button>
}

export function SpectatorPreview({ player }: { player: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<SpectatorView | null | false>(null)
  const region = useId()

  useEffect(() => {
    if (!open) return
    let timer: number | undefined
    let active: AbortController | undefined
    async function refresh() {
      if (document.hidden || active) return
      const controller = new AbortController()
      active = controller
      try {
        const response = await fetch('/api/watch/' + encodeURIComponent(player), { signal:controller.signal })
        if (!response.ok) throw new Error('watchUnavailable')
        const next = await response.json() as SpectatorView
        if (controller.signal.aborted) return
        setView(next)
        timer = window.setTimeout(refresh, 2_500)
      } catch {
        if (!controller.signal.aborted) setView(false)
      } finally {
        if (active === controller) active = undefined
      }
    }
    function visible() {
      window.clearTimeout(timer)
      if (document.hidden) {
        active?.abort()
        active = undefined
      } else void refresh()
    }
    void refresh()
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.clearTimeout(timer)
      active?.abort()
      document.removeEventListener('visibilitychange', visible)
    }
  }, [open, player])

  const button = open ? 'watchClose' : 'watchOpen'
  return <section className="spectator-preview">
    <button type="button" className="button secondary" aria-expanded={open} aria-controls={region} onClick={() => {
      setView(null)
      setOpen(!open)
    }}><Eye size={17} aria-hidden="true"/>{t(button)}</button>
    <div id={region} hidden={!open}>
      {open && (view ? <PublicTable view={view}/> : <p role="status" className="muted">{t(view === null ? 'loading' : 'watchUnavailable')}</p>)}
    </div>
  </section>
}

function PublicTable({ view }: { view: SpectatorView }) {
  const { t, i18n } = useTranslation()
  const who = (id: string) => view.players.find(player => player.id === id)?.nickname ?? ''
  const winnerNames = view.result?.winners.map(who).filter(Boolean)
  const result = view.result && (winnerNames?.length ? t(winnerNames.length === 1 ? 'winner' : 'winners',
    {name:winnerNames[0], names:winnerNames.join(' · ')}) : t('roundDraw'))
  const face = (piece: { color: string | null; number?: number | null }) =>
    [piece.color && t(piece.color), piece.number === null ? '★' : piece.number].filter(value => value !== null && value !== undefined).join(' · ')
  return <div className="spectator-board">
    <header><span>{t('watchReadOnly')}</span><strong>{t(view.game)}</strong></header>
    <p role="status">{result || ('phase' in view.board ? t(`goygoyPhase_${view.board.phase}`) :
      view.turn ? t('otherTurn', {name:who(view.turn)}) : t('watchRoundComplete'))}</p>
    <ul className="spectator-seats">
      {view.players.map(player => <li key={player.id} data-turn={view.turn === player.id || undefined}>
        <Avatar animal={player.avatar} appearance={player.avatarStyle} size={25}/>
        <span>{player.nickname}{player.bot && <small> · {t('bot')}</small>}</span>
      </li>)}
    </ul>
    <dl className="spectator-piles">
      {'top' in view.board ? <div><dt>{t('watchPublicCard')}</dt>
        <dd>{face(view.board.top)}{view.board.top.kind !== 'number' && <> {t(`watchCard_${view.board.top.kind}`)}</>}</dd></div>
        : 'question' in view.board ? <div><dt>{t('kelimeCycle', {count:view.board.cycle})}</dt><dd>{view.board.question}<p>{view.board.used.join(' · ')}</p></dd></div> : 'situation' in view.board ? <div><dt>{t('goygoySituation')}</dt>
          <dd>{view.board.situation[i18n.language === 'en' || i18n.language === 'az' ? i18n.language : 'tr'] ?? view.board.situation.tr}</dd></div> : <>
          <div><dt>{t('indicator')}</dt><dd>{face(view.board.indicator)}</dd></div>
          {Object.entries(view.board.discards).map(([id, tile]) => <div key={id}>
            <dt>{t('watchPublicTile', {name:who(id)})}</dt><dd>{face(tile)}</dd>
          </div>)}
        </>}
    </dl>
    {view.lastMove && <small>{t('watchLastMove', {
      name:who(view.lastMove.actor), move:t(`watchMove_${view.lastMove.action}`),
    })}</small>}
  </div>
}
