import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RoomView } from '@bimasa/shared'

export function ReactionBubble({ room, target, clockOffset }: { room: RoomView; target: string; clockOffset: number }) {
  const [expired, setExpired] = useState<string>()
  const { t } = useTranslation()
  const reaction = room.socialMoments?.reactions.findLast(item => item.to === target)
  useEffect(() => {
    if (!reaction) return
    const timer = window.setTimeout(() => setExpired(reaction.id), Math.max(0, reaction.time + 2400 - Date.now() - clockOffset))
    return () => window.clearTimeout(timer)
  }, [clockOffset, reaction?.id, reaction?.time])
  if (!reaction || reaction.id === expired || reaction.time + 2400 <= Date.now() + clockOffset) return null
  const name = room.players.find(seat => seat.id === reaction.from)?.nickname
  return <span key={reaction.id} className="moment-reaction-bubble" role="status" aria-label={t('momentReactionFrom', { name, reaction: reaction.reaction })}>{reaction.reaction}</span>
}

