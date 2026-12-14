import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import type { RenkView, RoomView } from '@bimasa/shared'
import { unoTransferPath, unoTransferRoutes, type TransferPoint } from './uno-transfer'

const duration = .76
const px = (value: number) => `${value * 100}%`
const motionPreference = '(prefers-reduced-motion: reduce)'

export function UnoTransfer({ board, room, surface, reconnecting }: {
  board: RenkView
  room: RoomView
  surface: RefObject<HTMLDivElement | null>
  reconnecting: boolean
}) {
  const { t } = useTranslation()
  const [reduced, setReduced] = useState(() => matchMedia(motionPreference).matches)
  const latest = useRef({version:board.version, reconnecting})
  const [visual, setVisual] = useState<{
    version: number
    kind: 'swap' | 'rotate'
    direction: 1 | -1
    width: number
    height: number
    routes: { from:string; to:string; path:TransferPoint[] }[]
  } | null>(null)
  const move = board.move

  useEffect(() => {
    const preference = matchMedia(motionPreference)
    const sync = () => setReduced(preference.matches)
    preference.addEventListener('change', sync)
    return () => preference.removeEventListener('change', sync)
  }, [])

  useLayoutEffect(() => {
    const previous = latest.current
    latest.current = {version:board.version, reconnecting}
    const transfer = move?.handTransfer
    if (!transfer && !reconnecting && (move?.action === 'declare' || move?.action === 'unoPenalty')) return
    const table = surface.current
    if (!table || !transfer || reconnecting || previous.reconnecting ||
      board.version !== previous.version + 1 || move.version !== board.version) {
      if (reconnecting || previous.version !== board.version) setVisual(null)
      return
    }
    const { left, top, width, height } = table.getBoundingClientRect()
    if (!width || !height) return
    const points = new Map([...table.querySelectorAll<HTMLElement>('[data-seat-id]')].flatMap(seat => {
      const avatar = seat.querySelector('.seat-avatar')?.getBoundingClientRect()
      return avatar && seat.dataset.seatId
        ? [[seat.dataset.seatId, {x:(avatar.left + avatar.width / 2 - left) / width, y:(avatar.top + avatar.height / 2 - top) / height}] as const]
        : []
    }))
    const routes = unoTransferRoutes(transfer).flatMap(({from, to}) => {
      const start = points.get(from), end = points.get(to)
      return start && end ? [{from, to, path:unoTransferPath(start, end, transfer)}] : []
    })
    setVisual({version:move.version, kind:transfer.kind, direction:transfer.direction, width, height, routes})
  }, [board.version, move, reconnecting, surface])

  useLayoutEffect(() => {
    if (!visual) return
    const timer = window.setTimeout(() => setVisual(current => current === visual ? null : current), reduced ? 1200 : 1050)
    return () => window.clearTimeout(timer)
  }, [visual, reduced])

  if (!visual) return null
  const name = (id: string) => room.players.find(seat => seat.id === id)?.nickname
  const direction = visual.direction === 1 ? 'clockwise' : 'counterclockwise'
  return <div className="uno-transfer" data-transfer={visual.kind} data-direction={visual.direction} data-reduced={reduced || undefined} key={visual.version}>
    <motion.div className="uno-transfer-caption" role="status" initial={{opacity:0}} animate={{opacity:[0,1,1,0]}}
      transition={{duration:reduced ? 1.2 : 1.05, times:[0,.13,.83,1]}}>
      <span aria-hidden="true">{visual.kind === 'swap' ? '⇄' : visual.direction === 1 ? '↻' : '↺'}</span>
      {visual.kind === 'swap' ? t('sevenZeroSwap',{name:name(visual.routes[0]?.from), target:name(visual.routes[0]?.to)}) : t(direction)}
      {visual.kind === 'rotate' && <span className="sr-only">. {t('sevenZeroRotate')}</span>}
    </motion.div>
    {visual.routes.map(({from, to, path}) => {
      const start = path[0], end = path[path.length - 1]
      return <div key={from} aria-hidden="true" data-transfer-from={from} data-transfer-to={to}>
        <motion.i className="uno-transfer-ring" style={{left:px(start.x), top:px(start.y)}}
          initial={{opacity:0}} animate={{opacity:[0,1,.6,0]}} transition={{duration:reduced ? 1.2 : 1.05, times:[0,.12,.72,1]}}/>
        {!reduced && <motion.div className="uno-transfer-stack"
          initial={{x:start.x * visual.width,y:start.y * visual.height,opacity:0}}
          animate={{x:path.map(point => point.x * visual.width), y:path.map(point => point.y * visual.height), opacity:[0,1,1,0]}}
          transition={{
            x:{duration, delay:.08, ease:[.34,.05,.22,1]}, y:{duration, delay:.08, ease:[.34,.05,.22,1]},
            opacity:{duration:.99, times:[0,.13,.84,1]},
          }}>
          <motion.div animate={{scale:[.75,1,.82], rotate:[-7 * visual.direction,5 * visual.direction,0]}}
            transition={{duration,delay:.08,ease:'easeInOut'}}>
            <i className="uno-back"/><i className="uno-back"/><i className="uno-back"/>
          </motion.div>
        </motion.div>}
        {!reduced && <motion.i className="uno-transfer-ring" style={{left:px(end.x), top:px(end.y)}}
          initial={{opacity:0}} animate={{opacity:[0,1,0]}} transition={{duration:.31, delay:.7}}/>}
      </div>
    })}
  </div>
}
