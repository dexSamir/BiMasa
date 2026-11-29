import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Ban, Repeat2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Card, Color } from '@bimasa/shared'

export const unoColorMarks: Record<Color, string> = { red: '◆', yellow: '■', green: '●', blue: '▲' }

function CardMark({ card }: { card: Card }) {
  switch (card.kind) {
    case 'number': return card.number
    case 'skip': return <Ban />
    case 'reverse': return <Repeat2 />
    case 'draw2': return '+2'
    case 'wild': return <span className="uno-wild-mark"><i/><i/><i/><i/></span>
    case 'wild4': return '+4'
  }
}

export function UnoFace({ card }: { card: Card }) {
  const corner = card.kind === 'number' ? card.number : card.kind === 'draw2' ? '+2' : card.kind === 'wild4' ? '+4' : undefined
  return <span className="uno-face" aria-hidden="true" data-suit={card.color ? unoColorMarks[card.color] : undefined}>
    <span className="card-corner" data-mark={corner}>{corner === undefined && <CardMark card={card}/>}</span>
    <span className="card-center"><CardMark card={card}/></span>
    <span className="card-corner card-corner-end" data-mark={corner}>{corner === undefined && <CardMark card={card}/>}</span>
  </span>
}

export function OpponentHand({ count }: { count: number }) {
  const shown = Math.min(count, 9)
  return <span className="uno-opponent-hand" aria-hidden="true" style={{ '--shown': shown } as CSSProperties}>
    {Array.from({ length: shown }, (_, index) => <i
      className="uno-back uno-opponent-card"
      key={index}
      style={{ '--fan-angle': (index - (shown - 1) / 2) * Math.min(5, 30 / Math.max(1, shown - 1)) + 'deg' } as CSSProperties}
    />)}
  </span>
}

const timerStops = [
  [0, [246, 111, 104]],
  [.18, [249, 146, 89]],
  [.42, [245, 211, 113]],
  [1, [190, 239, 144]],
] as const

function timerColor(progress: number) {
  const upper = Math.max(1, timerStops.findIndex(([threshold]) => threshold >= progress))
  const [low, from] = timerStops[upper - 1]
  const [high, to] = timerStops[upper]
  const mix = (progress - low) / (high - low)
  return `rgb(${from.map((value, index) => Math.round(value + (to[index] - value) * mix)).join(' ')})`
}

export function AvatarClock({ deadline, duration, clockOffset }: {
  deadline: number | null; duration: number; clockOffset: number
}) {
  const { t } = useTranslation()
  const arc = useRef<SVGCircleElement>(null)
  const [seconds, setSeconds] = useState(() => Math.max(0, Math.ceil(((deadline ?? 0) - Date.now() - clockOffset) / 1000)))
  useEffect(() => {
    if (deadline === null || !arc.current) return
    const end = deadline
    const circle = arc.current
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let lastUpdate = -1
    let lastSecond = -1
    function tick(timestamp: number) {
      const remaining = Math.max(0, end - Date.now() - clockOffset)
      const second = Math.ceil(remaining / 1000)
      if (lastSecond !== second) {
        lastSecond = second
        setSeconds(second)
      }
      if (lastUpdate < 0 || timestamp - lastUpdate >= 28 || remaining === 0) {
        const progress = Math.min(1, (motion.matches ? second * 1000 : remaining) / duration)
        circle.setAttribute('stroke-dashoffset', String(1 - progress))
        circle.setAttribute('stroke', timerColor(progress))
        lastUpdate = timestamp
      }
      if (remaining > 0) frame = requestAnimationFrame(tick)
    }
    tick(performance.now())
    return () => cancelAnimationFrame(frame)
  }, [deadline, duration, clockOffset])
  const label = deadline === null ? t('turnPaused') : t('timeLeft', { count: seconds })
  return <span className="avatar-clock" role="img" aria-label={label} title={label} data-deadline={deadline ?? undefined}>
    <svg viewBox="0 0 44 44" aria-hidden="true">
      <circle cx="22" cy="22" r="20" className="avatar-clock-track"/>
      {deadline !== null && <circle ref={arc} cx="22" cy="22" r="20" pathLength="1" strokeDasharray="1" transform="rotate(-90 22 22)" />}
    </svg>
  </span>
}
