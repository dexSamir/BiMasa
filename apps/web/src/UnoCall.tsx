import { Check } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { unoDeclarationMs, type RenkView } from '@bimasa/shared'

export function UnoCall({ board, player, busy, clockOffset, declare }: {
  board: RenkView
  player: string
  busy: boolean
  clockOffset: number
  declare: () => void
}) {
  const { t } = useTranslation()
  const deadline = board.vulnerable === player ? board.declarationUntil : undefined
  const [now, setNow] = useState(Date.now)
  useLayoutEffect(() => {
    if (deadline === undefined) return
    const update = () => {
      const time = Date.now()
      setNow(time)
      if (time + clockOffset >= deadline) window.clearInterval(timer)
    }
    const timer = window.setInterval(update, 50)
    update()
    return () => window.clearInterval(timer)
  }, [deadline, clockOffset])

  const remaining = deadline === undefined ? 0 : Math.max(0, Math.min(unoDeclarationMs, deadline - now - clockOffset))
  const canDeclare = board.hand.length === 1 && board.legal.includes('declare') && remaining > 0
  const declared = board.hand.length === 1 && deadline === undefined && !board.roundResult
  const title = t(declared ? 'unoCallConfirmed' : 'lastCard')
  return <div className="uno-call-control">
    <button type="button" className="button uno-call" data-open={canDeclare || undefined}
      data-declared={declared || undefined} disabled={busy || !canDeclare} title={title}
      aria-label={t('lastCard')} onClick={declare}>
      {t('lastCard')}
      <span className="uno-call-state" aria-hidden="true">
        {declared ? <Check size={14}/> : canDeclare ? `${Math.ceil(remaining / 1000)}s` : null}
      </span>
      {canDeclare && <span className="uno-call-remaining" aria-hidden="true" style={{transform:`scaleX(${remaining / unoDeclarationMs})`}}/>}
    </button>
    <span className="sr-only" role="status">{declared ? title : canDeclare ? t('unoCallReady') : ''}</span>
  </div>
}
