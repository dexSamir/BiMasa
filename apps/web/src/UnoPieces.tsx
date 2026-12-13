import type { CSSProperties } from 'react'
import { Ban, Repeat2 } from 'lucide-react'
import type { Card } from '@bimasa/shared'
import { TabletopSuit } from './ui/TabletopSuit'

const tabletopSuits = {red:0, blue:1, yellow:2, green:3} as const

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
  return <span className="uno-face" aria-hidden="true">
    <span className="card-corner" data-mark={corner}>{corner === undefined && <CardMark card={card}/>}</span>
    <span className="card-center">{card.kind === 'number' && card.color
      ? <TabletopSuit suit={tabletopSuits[card.color]}/> : <CardMark card={card}/>}</span>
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
