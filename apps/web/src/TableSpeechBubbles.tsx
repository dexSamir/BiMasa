import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { challengeById } from '@bimasa/i18n/challenges'
import type { ChatTheme, Message, RoomView } from '@bimasa/shared'
import { chatThemeStyle } from './chat-theme'
import { speechPreview } from './speech-preview'

type Preview = { message: Message; expires: number; duration: number }
const visibilityMs = 6_000

const obstacles = [
  '.table-header', '.gameplay-status-strip', '.spatial-seats > li', '.table-center', '.table-direction',
  '.active-color', '.uno-effects', '.okey-direction', '.okey-discard', '.okey-reveal', '.uno-effect', '.gameplay-dock',
  '.card-hand', '.uno-opponent-hand', '.okey-rack', '.hand-heading', '.play-controls', '.turn-time',
  '.lobby-seat > :is(strong, small, .lobby-remove, .seat-placeholder)', '.room-chat:not(.aftergame-chat)',
  '.lobby-occupancy', '.waiting-room > :not(.lobby-table)', '.chat-heading h2', '.aftergame-chat .chat-log',
  '.chat-heading-actions', '.aftergame-top', '.rematch-readiness', '.moment-reaction-bubble', '[data-speech-obstacle]',
].join(',')

export function TableSpeechBubbles({ room, enabled, clockOffset, theme }: {
  room: RoomView; enabled: boolean; clockOffset: number; theme: ChatTheme
}) {
  const { i18n } = useTranslation()
  const language = i18n.language === 'az' || i18n.language === 'en' ? i18n.language : 'tr'
  const layer = useRef<HTMLDivElement>(null)
  const seen = useRef<{ time: number; ids: Set<string>; hidden?: string[] } | null>(null)
  const [previews, setPreviews] = useState<Preview[]>([])

  useLayoutEffect(() => {
    if (!enabled) {
      seen.current = null
      setPreviews(current => current.length ? [] : current)
      return
    }
    const previous = seen.current
    const { messages, hiddenMessageAuthors } = room
    const time = Math.max(previous?.time ?? 0, ...messages.map(message => message.time))
    const ids = new Set(time === previous?.time ? previous.ids : [])
    for (const message of messages) if (message.time === time) ids.add(message.id)
    seen.current = { time, ids, hidden: hiddenMessageAuthors }
    if (!previous) return
    const now = Date.now()
    const speakers = new Set(room.players.filter(seat => !seat.bot && seat.connected).map(seat => seat.id))
    const fresh = new Map<string, Preview>()
    for (const message of messages) {
      if (message.time < previous.time || previous.ids.has(message.id) || !message.text.trim() ||
          !speakers.has(message.author.id) || previous.hidden?.includes(message.author.id) ||
          hiddenMessageAuthors?.includes(message.author.id)) continue
      const duration = Math.min(visibilityMs, visibilityMs + message.time - (now + clockOffset))
      if (duration <= 0) continue
      fresh.set(message.author.id, { message, duration, expires: now + duration })
    }
    if (fresh.size) setPreviews(current => [
      ...[...fresh.values()].reverse(), ...current.filter(({ message }) => !fresh.has(message.author.id)),
    ])
  }, [room, enabled, clockOffset])

  useEffect(() => {
    if (!previews.length) return
    const next = Math.min(...previews.map(preview => preview.expires))
    const timer = window.setTimeout(() => setPreviews(current => current.filter(preview => preview.expires > Date.now())), Math.max(0, next - Date.now()))
    return () => window.clearTimeout(timer)
  }, [previews])

  useLayoutEffect(() => {
    const element = layer.current
    const table = element?.parentElement
    if (!element || !table) return
    const anchors = new Map([...table.querySelectorAll<HTMLElement>('[data-speech-seat]')].map(anchor => [anchor.dataset.speechSeat, anchor]))
    const blocked = [...table.querySelectorAll(obstacles), ...anchors.values()]
    function place() {
      if (!element) return
      const bounds = element.getBoundingClientRect()
      const occupied = blocked.map(item => item.getBoundingClientRect()).filter(rect => rect.width && rect.height)
      for (const bubble of element.querySelectorAll<HTMLElement>('[data-speech-author]')) {
        const anchorElement = anchors.get(bubble.dataset.speechAuthor)
        const anchor = anchorElement?.getBoundingClientRect()
        if (!anchor?.width || !anchor.height) {
          delete bubble.dataset.side
          continue
        }
        const gap = 9
        const seat = anchorElement?.closest('.spatial-seats > li')?.getBoundingClientRect() ?? anchor
        const middle = anchor.left + anchor.width / 2
        bubble.style.maxWidth = ''
        const maximum = bubble.getBoundingClientRect().width
        let fit: { side: string; left: number; top: number } | undefined
        let width = maximum
        let height = 0
        // A long preview should become narrower beside a seat, rather than disappear.
        for (const candidateWidth of [...new Set([maximum, Math.min(maximum, 116), Math.min(maximum, 88)])]) {
          bubble.style.maxWidth = `${candidateWidth}px`
          ;({ width, height } = bubble.getBoundingClientRect())
          const centered = Math.max(bounds.left + gap, Math.min(middle - width / 2, bounds.right - width - gap))
          const beside = anchor.top + (anchor.height - height) / 2
          const preferred = [
            { side: 'above', left: centered, top: seat.top - height - gap },
            { side: 'right', left: seat.right + gap, top: beside },
            { side: 'left', left: seat.left - width - gap, top: beside },
            { side: 'below', left: centered, top: seat.bottom + gap },
          ]
          const safe = ({ left, top }: { left: number; top: number }) => left >= bounds.left && left + width <= bounds.right &&
            top >= bounds.top && top + height <= bounds.bottom && occupied.every(rect =>
              left + width + 3 <= rect.left || left >= rect.right + 3 || top + height + 3 <= rect.top || top >= rect.bottom + 3)
          fit = preferred.find(safe)
          if (fit) break
        }
        if (!fit) {
          const centered = Math.max(bounds.left + gap, Math.min(middle - width / 2, bounds.right - width - gap))
          const candidates = occupied.flatMap(rect => [
            { side: 'above', left: centered, top: rect.top - height - gap },
            { side: 'below', left: centered, top: rect.bottom + gap },
          ]).sort((a, b) => Math.abs(a.top - anchor.top) - Math.abs(b.top - anchor.top))
          fit = candidates.find(({ left, top }) => top >= bounds.top && top + height <= bounds.bottom && occupied.every(rect =>
            left + width + 3 <= rect.left || left >= rect.right + 3 || top + height + 3 <= rect.top || top >= rect.bottom + 3))
        }
        if (!fit) {
          delete bubble.dataset.side
          continue
        }
        bubble.dataset.side = fit.side
        bubble.style.left = `${fit.left - bounds.left}px`
        bubble.style.top = `${fit.top - bounds.top}px`
        bubble.style.setProperty('--speech-tip', `${Math.max(8, Math.min(width - 8, middle - fit.left))}px`)
        occupied.push(new DOMRect(fit.left, fit.top, width, height))
      }
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(table)
    for (const item of blocked) observer.observe(item)
    return () => observer.disconnect()
  })

  if (!enabled || !previews.length) return null
  const hidden = new Set(room.hiddenMessageAuthors)
  const visible = new Set(room.messages.filter(message => !hidden.has(message.author.id)).map(message => message.id))
  return <div className="table-speech-layer chat-theme" ref={layer} aria-hidden="true" data-crowded={room.players.length > 4 || undefined}
    data-chat-bubble={theme.bubble} style={chatThemeStyle(theme)}>
    {previews.filter(({ message }) => visible.has(message.id) && room.players.some(seat => seat.id === message.author.id && seat.connected && !seat.bot)).map(({ message, duration }) => {
      const text = message.challenge?.choice !== undefined
        ? challengeById[message.challenge.promptId]?.quickAnswers?.[language][message.challenge.choice] ?? message.text : message.text
      return <div className="table-speech" key={message.id} data-speech-author={message.author.id}
        style={{ '--speech-duration': `${duration}ms` } as CSSProperties}><span>{speechPreview(text)}</span></div>
    })}
  </div>
}
