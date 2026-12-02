import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Avatar as AvatarId, AvatarStyle } from '@bimasa/shared'
import { avatarIllustrations } from './avatar-illustrations'

const palettes = {
  fox: ['#65483a', '#da9064', '#ffe2b5'],
  panda: ['#3c5646', '#e0dbbb', '#354138'],
  owl: ['#4e5040', '#af8c60', '#f1d69f'],
  cat: ['#664740', '#e3b375', '#f9dec0'],
  bear: ['#573e34', '#bd8557', '#efc69b'],
  rabbit: ['#455a4c', '#d7d1af', '#d89382'],
}

const backgrounds = {
  forest:'#3d5946', clay:'#815048', ocean:'#345c70', lavender:'#635579', night:'#393e55', gold:'#836037',
}
const frames = {cream:'#f3e1b5', lime:'#d1ec9b', copper:'#ecb291', silver:'#dde3e7'}
const dots = [[9,19], [10,34], [18,8], [34,8], [42,19], [42,34], [17,44], [35,44]]

function isLegacy(animal: AvatarId): animal is keyof typeof palettes {
  return Object.hasOwn(palettes, animal)
}

function AvatarFace({ x = 26, y = 27, spacing = 16, ink = '#2b342b', expression = 'classic' }: {
  x?: number; y?: number; spacing?: number; ink?: string; expression?: AvatarStyle['expression']
}) {
  const left = x - spacing / 2
  const right = x + spacing / 2
  const eyes = expression === 'happy'
    ? [left, right].map(px => `M${px - 2} ${y}q2-4 4 0`).join(' ')
    : expression === 'wink' && spacing > 0 ? `M${left} ${y}h.1m${spacing - 2} 0q2-3 4 0`
    : `M${left} ${y}h.1${spacing ? ` M${right} ${y}h.1` : ''}`
  return <g fill="none" stroke={ink} strokeLinecap="round" strokeLinejoin="round">
    <path d={eyes} strokeWidth={expression === 'classic' || expression === 'surprised' ? 3 : 1.9}/>
    {expression === 'surprised' ? <circle cx={x} cy={y + 6} r="2" strokeWidth="1.4"/>
      : <path d={expression === 'classic' ? `M${x - 2} ${y + 5}h4l-2 2Z` : `M${x - 3} ${y + 5}q3 5 6 0`} strokeWidth="1.5"
        fill={expression === 'classic' ? ink : 'none'}/>}
  </g>
}

function AvatarAccessory({ accessory, y }: { accessory: AvatarStyle['accessory']; y: number }) {
  switch (accessory) {
    case 'glasses': return <g stroke="#28352f" strokeWidth="1.6" fill="none">
      <circle cx="18" cy={y} r="6"/><circle cx="34" cy={y} r="6"/><path d={`M24 ${y}h4`}/>
    </g>
    case 'flower': return <g fill="#f5b2a7" transform="translate(35 15)">
      <path d="M0-2q-4-8-7-3-2 4 4 5-6 1-4 5 3 5 7-3 4 8 7 3 2-4-4-5 6-1 4-5-3-5-7 3Z"/><circle r="2.5" fill="#ffe5a3"/>
    </g>
    case 'bow': return <path d="m26 39-7-4v9l7-3 7 3v-9Z" fill="#e8a095" stroke="#653f43" strokeWidth="1.1" strokeLinejoin="round"/>
    case 'cap': return <path d="M15 18q1-13 12-12 8 1 10 10h6v3H15Z" fill="#456a77" stroke="#c1ded6" strokeWidth="1.2" strokeLinejoin="round"/>
    default: return null
  }
}

export function Avatar({ animal, size = 40, square = false, appearance }: {
  animal: AvatarId; size?: number; square?: boolean; appearance?: AvatarStyle
}) {
  const illustration = isLegacy(animal) ? undefined : avatarIllustrations[animal]
  const [natural, fur, detail] = illustration?.colors ?? (isLegacy(animal) ? palettes[animal] : palettes.fox)
  const background = appearance?.background && appearance.background !== 'natural'
    ? backgrounds[appearance.background] ?? natural : natural
  const frame = appearance?.frame && appearance.frame !== 'none' ? frames[appearance.frame] : undefined
  const facialY = illustration?.face?.[1] ?? 27
  return <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" className="avatar">
    {square ? <rect width="52" height="52" rx="12" fill={background}/> : <circle cx="26" cy="26" r="26" fill={background}/>}
    {appearance?.pattern === 'dots' && dots.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="1.4" fill="#fff6df" opacity=".28"/>)}
    {appearance?.pattern === 'rings' && <g fill="none" stroke="#fff6df" strokeWidth="1.6" opacity=".16">
      <circle cx="26" cy="26" r="20"/><circle cx="26" cy="26" r="15"/>
    </g>}
    {illustration ? <>
      <path d={illustration.shape} fill={fur} fillRule="evenodd"/>
      <path d={illustration.mark} fill={detail}/>
      <AvatarFace x={illustration.face?.[0]} y={facialY} spacing={illustration.face?.[2]} expression={appearance?.expression}/>
    </> : <>
      {animal === 'rabbit' && <path d="M17 27C12 17 13 5 18 4c5-1 8 12 8 20 0-8 4-20 9-19 5 2 3 15-1 22" fill={fur}/>}
      {(animal === 'fox' || animal === 'cat') && <path d="m10 25 1-16 12 11m17 5-1-16-12 11" fill={fur} stroke={fur} strokeWidth="2" strokeLinejoin="round"/>}
      {(animal === 'panda' || animal === 'bear') && <path d="M21 18a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm26 0a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" fill={animal === 'panda' ? detail : fur}/>}
      <path d={animal === 'owl' ? 'M8 19V10l8 4c4-3 16-3 20 0l8-4v13c0 12-7 20-18 20S8 35 8 23Z' : 'M8 28c0-9 8-15 18-15s18 6 18 15-8 15-18 15S8 37 8 28Z'} fill={fur}/>
      {(animal === 'panda' || animal === 'owl') && <path d="M23 26a5.5 6 0 1 1-11 0 5.5 6 0 0 1 11 0Zm17 0a5.5 6 0 1 1-11 0 5.5 6 0 0 1 11 0Z" fill={detail}/>}
      {animal === 'fox' && <path d="M11 30c6 0 10 2 15 8 5-6 9-8 15-8-2 7-8 12-15 13-7-1-13-6-15-13Z" fill={detail}/>}
      {animal === 'bear' && <ellipse cx="26" cy="34" rx="9" ry="6" fill={detail}/>}
      {(!appearance?.expression || appearance.expression === 'classic') ? <>
        <path d="M17.7 27h.1m16.4 0h.1" stroke={animal === 'panda' ? '#f9eaca' : '#2b342b'} strokeWidth="3.5" strokeLinecap="round"/>
        <path d="M24 33h4l-2 2Z" fill="#49372f" stroke="#49372f" strokeLinejoin="round"/>
      </> : <AvatarFace ink={animal === 'panda' ? '#f9eaca' : '#2b342b'} expression={appearance.expression}/>}
      {animal === 'rabbit' && <path d="M12 33h4m20 0h4" stroke={detail} strokeWidth="3" strokeLinecap="round"/>}
    </>}
    <AvatarAccessory accessory={appearance?.accessory} y={facialY}/>
    {frame && (square ? <rect x="2" y="2" width="48" height="48" rx="11" stroke={frame} strokeWidth="2.2" fill="none"/>
      : <circle cx="26" cy="26" r="24" stroke={frame} strokeWidth="2.2" fill="none"/>)}
  </svg>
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
  const arc = useRef<SVGPathElement>(null)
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
  return <span className="avatar-clock" role="img" aria-label={label} title={label} data-deadline={deadline ?? undefined} data-urgent={deadline !== null && seconds <= 5 || undefined}>
    <svg viewBox="0 0 52 52" aria-hidden="true">
      <rect x="2" y="2" width="48" height="48" rx="13" className="avatar-clock-track"/>
      {deadline !== null && <path ref={arc} d="M26 2 H37 A13 13 0 0 1 50 15 V37 A13 13 0 0 1 37 50 H15 A13 13 0 0 1 2 37 V15 A13 13 0 0 1 15 2 Z" pathLength="1" strokeDasharray="1" />}
    </svg>
  </span>
}
