import {useTeachingHints} from './teaching-preference'
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type CollisionDetection, type DragEndEvent, type DragMoveEvent } from '@dnd-kit/core'
import { ArrowDownUp, ArrowLeft, ArrowRight, CornerDownRight, Flag, Layers3, RotateCcw, RotateCw, Undo2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameAction, OkeyView, RoomView, Tile } from '@bimasa/shared'
import { Dialog } from './Dialog'
import { arrangeRack, actualFace, initialRack, migrateRack, moveRackTile, okeyPracticeGroups, okeySeats, rackColumns, reconcileRack, type InsertionSide, type Rack } from './okey-rack'
import {moveSound} from './table-sound'
import './okey.css'
import {groupOkeyHand, suggestOkeyGroups} from '../../../packages/game-okey/src/validator'

const positions = ['south', 'west', 'north', 'east']
const doubleTapMs = 360
const storageKey = 'bimasa.okey-rack'
const guidePreference = 'bimasa.okeyGuide'
const guideSteps = ['indicator', 'joker', 'draw', 'discard', 'meld', 'finish'] as const
const rackStyle = { '--rack-columns': rackColumns } as CSSProperties

type PendingMove = { version: number } & (
  | { kind: 'draw' | 'take'; index: number; hand: ReadonlySet<string>; tile?: Tile; from?: string }
  | { kind: 'discard' | 'finish'; tile: Tile }
)
type DropPreview = { slots: Rack; index: number }
type RackTarget = { index: number; side?: InsertionSide }
type RackDrag = { rack: Rack; target: RackTarget | null }

function rackSlotIndex(id?: string | number) {
  return typeof id === 'string' && id.startsWith('slot:') ? Number(id.slice(5)) : null
}

function rackCollision(args: Parameters<CollisionDetection>[0], drag: RackDrag | null) {
  const hits = pointerWithin(args)
  const hit = hits[0]
  const index = rackSlotIndex(hit?.id)
  const point = args.pointerCoordinates
  if (!drag || !hit || index === null || !point) return hits
  const rect = args.droppableRects.get(hit.id)!
  const previous = drag.target
  const tolerance = Math.min(4, rect.width * 0.2)
  if (previous && previous.index !== index) {
    // The library measures the slot wrappers, with scroll offsets, while their tile faces animate.
    const previousId = `slot:${previous.index}`
    const bounds = args.droppableRects.get(previousId)
    if (bounds && point.x >= bounds.left - tolerance && point.x <= bounds.right + tolerance &&
        point.y >= bounds.top && point.y <= bounds.bottom) {
      return [{ id: previousId, data: { side: previous.side } }, ...hits]
    }
  }
  if (drag.rack[index] === null || drag.rack[index] === args.active.id) return hits
  const offset = point.x - (rect.left + rect.width / 2)
  const side = previous?.index === index && Math.abs(offset) < tolerance && previous.side
    ? previous.side : offset < 0 ? 'before' : 'after'
  return [{ ...hit, data: { ...hit.data, side } }, ...hits.slice(1)]
}

function describe(tile: Tile, joker: OkeyView['joker'], t: (key: string) => string) {
  const face = actualFace(tile, joker)
  const label = face.color ? `${t(face.color)} ${face.number}` : ''
  if (tile.color === null) return `${t('falseJoker')} ★ · ${label}`
  return tile.joker ? `${t('trueJoker')} · ${label}` : label
}

const tileMotifs = {red:'✿', blue:'☾', yellow:'✧', black:'❧'} as const

function TileFace({ tile, joker }: { tile: Tile; joker: OkeyView['joker'] }) {
  const face = actualFace(tile, joker)
  return <span className={`tile-print tile-${face.color ?? 'black'}`} aria-hidden="true">
    <b>{tile.color === null ? '★' : tile.number}</b>
    {tile.color !== null && <span className="tile-motif">{tileMotifs[tile.color]}</span>}
  </span>
}

function TileBack() {
  return <span className="okey-tile-back" aria-hidden="true">✦</span>
}

function TileView({ tile, joker, facedown = false }: { tile: Tile; joker: OkeyView['joker']; facedown?: boolean }) {
  const { t } = useTranslation()
  return <span className="okey-tile" role="img" aria-label={facedown ? t('okeyJokerBack') : describe(tile, joker, t)}>
    {facedown ? <TileBack/> : <TileFace tile={tile} joker={joker}/>}
  </span>
}

export function WinningRack({ board }: { board: OkeyView }) {
  const { t } = useTranslation()
  const win = board.winningHand
  if (!win) return null
  return <section className="winning-rack">
    <h3>{t(win.kind === 'pairs' ? 'okeyWinningPairs' : 'okeyWinningSets')}</h3>
    <div className="okey-rack winning-groups">{win.groups.map((group, index) => <div key={index} className="winning-group" role="group" aria-label={t(`group_${group.kind}`)}>
      {group.tiles.map(({ tile, as }) => <div className="winning-piece" key={tile.id}>
        <TileView tile={tile} joker={board.joker}/>
        {tile.joker && <span className="winning-substitute">{t(as.color)} {as.number}</span>}
      </div>)}
    </div>)}</div>
    <div className="winning-finish">
      <TileView tile={win.discard} joker={board.joker}/>
      <p>{t(win.jokerDiscard ? 'jokerFinish' : 'normalFinish', { tile: describe(win.discard, board.joker, t), debit: win.debit })}</p>
    </div>
  </section>
}

function TileButton({ id, label, onClick, children, selected, disabled = false, piece = false, explain = false }: {
  id: string; label: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void; children: ReactNode; selected?: boolean; disabled?: boolean; piece?: boolean
  explain?: boolean
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })
  return <button type="button" ref={setNodeRef}
    {...attributes} {...listeners}
    aria-roledescription={undefined} aria-describedby={undefined} aria-disabled={undefined}
    aria-pressed={selected} disabled={disabled && !explain} data-unavailable={disabled || undefined} aria-label={label} title={label}
    data-piece-id={piece ? id : undefined}
    data-okey-source={piece ? undefined : id}
    className={`okey-tile ${piece ? 'rack-tile' : id === 'draw' ? 'stock-tile' : 'take-tile'} ${isDragging ? 'tile-picked-up' : ''}`}
    onClick={onClick}>{children}</button>
}

function RackSlot({ index, children, empty, onClick, selectable, drag, preview }: {
  index: number; children: ReactNode; empty: boolean; onClick: () => void; selectable: boolean; drag: string | null; preview: boolean
}) {
  const { t } = useTranslation()
  const eligible = Boolean(drag && (empty || (drag !== 'draw' && drag !== 'take')))
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${index}`, disabled: Boolean(drag && !eligible) })
  return <div ref={setNodeRef} className={`rack-slot ${eligible ? 'slot-valid' : ''} ${preview || (empty && isOver && eligible) ? 'slot-over' : ''}`} data-slot={index}>
    {empty ? <button type="button" className="rack-space" tabIndex={selectable ? 0 : -1} aria-disabled={!selectable}
      aria-label={t('okeySlot', { row: Math.floor(index / rackColumns) + 1, column: index % rackColumns + 1 })} onClick={onClick}/> : children}
  </div>
}

function DiscardPosition({ owner, position, local, active, board, canTake, canDiscard, discardReady, canInspect, onTake, onDiscard, onInspect, pending }: {
  owner: RoomView['players'][number]; position: string; local: boolean; active: boolean; board: OkeyView;
  canTake: boolean; canDiscard: boolean; discardReady: boolean; canInspect: boolean; onTake: () => void; onDiscard: () => void; onInspect: () => void;
  pending: PendingMove | null
}) {
  const { t } = useTranslation()
  const awaitingDiscard = local && pending?.kind === 'discard' ? pending.tile : undefined
  const covered = board.winningHand?.player === owner.id || (pending?.kind === 'take' && pending.from === owner.id)
  const tile = awaitingDiscard ?? board.discards[owner.id]?.at(covered ? -2 : -1)
  const { setNodeRef, isOver } = useDroppable({ id: local ? 'discard' : `discard:${owner.id}`, disabled: !local || !canDiscard })
  return <div className={`okey-discard discard-${position} ${active ? 'discard-active' : ''}`}
    data-discard-owner={owner.id} data-discard-position={position}>
    <div ref={local ? setNodeRef : undefined} data-pending-piece={awaitingDiscard?.id}
      className={`okey-piece-target ${discardReady ? 'okey-target-ready' : ''} ${isOver ? 'okey-target-over' : ''}`}>
      {canTake && tile ? <TileButton id="take" label={`${t('takeDiscard')} · ${describe(tile, board.joker, t)}`} onClick={onTake}>
        <TileFace tile={tile} joker={board.joker}/>
      </TileButton> : discardReady ? <button type="button" className={tile ? 'okey-tile' : 'empty-tile'}
        title={t('okeyDiscardHere')} aria-label={tile ? `${t('okeyDiscardHere')} · ${describe(tile, board.joker, t)}` : t('okeyDiscardHere')}
        onClick={onDiscard}>{tile ? <TileFace tile={tile} joker={board.joker}/> : <CornerDownRight size={18}/>}</button>
        : tile ? <TileView tile={tile} joker={board.joker}/> : <span className="empty-tile" aria-hidden="true"><CornerDownRight size={15}/></span>}
    </div>
    <span className="discard-name" title={owner.nickname}>{local ? t('okeyMyDiscard') : owner.nickname}</span>
    {canInspect && Boolean(board.discards[owner.id]?.length) && <button type="button" className="discard-history" title={t('discardPile')}
      aria-label={`${t('discardPile')} · ${owner.nickname}`} onClick={onInspect}><Layers3 size={15}/></button>}
  </div>
}

function FinishPosition({ board, ready, selected, onFinish, pending }: {
  board: OkeyView; ready: boolean; selected: boolean; onFinish: () => void; pending: PendingMove | null
}) {
  const { t } = useTranslation()
  const { setNodeRef, isOver } = useDroppable({ id: 'finish', disabled: !ready })
  const tile = pending?.kind === 'finish' ? pending.tile : board.winningHand?.discard
  return <div className="table-pile okey-finish">
    <div ref={setNodeRef} data-okey-finish data-pending-piece={pending?.kind === 'finish' ? tile?.id : undefined}
      className={`okey-piece-target ${ready ? 'okey-target-ready' : ''} ${isOver ? 'okey-target-over' : ''}`}>
      {tile ? <TileView tile={tile} joker={board.joker}/> : <button type="button" className="empty-tile" disabled={!ready || !selected}
        aria-label={t('okeyFinishHere')} title={t('okeyFinishHere')} onClick={onFinish}><Flag size={18} aria-hidden="true"/></button>}
    </div>
    <small>{t('okeyFinishHere')}</small>
  </div>
}

function loadRack(key: string, board: OkeyView): Rack {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    if (value?.key === key && Array.isArray(value?.slots)) return migrateRack(value.slots)
  } catch { /* An unavailable browser store does not prevent arranging tiles. */ }
  return initialRack(board.hand, board.joker, board.circularSequences === true)
}

export function OkeyBoard({ board, room, player, action, busy, seats }: {
  board: OkeyView; room: RoomView; player: string; action: (value: GameAction, presented?: boolean) => Promise<boolean>; busy: boolean; seats: ReactNode
}) {
  const teaching = useTeachingHints()
  const { t } = useTranslation()
  const key = `${player}:${room.rackKey ?? `${room.id}:${board.round}`}`
  const [saved, setSaved] = useState(() => loadRack(key, board))
  const [selected, setSelected] = useState<string | null>(null)
  const [ruleHint, setRuleHint] = useState<{ version: number; text: string }>()
  const assisted = room.practice || room.beginner
  const [guide, setGuide] = useState<number | null>(() => assisted && teaching && localStorage.getItem(guidePreference) !== 'done' ? 0 : null)
  const [suggestions, setSuggestions] = useState<{ hand: string; groups: Map<string, number> }>()
  const [manualGuide, setManualGuide] = useState(false)
  const guideStep = guide === null || !teaching && !manualGuide ? undefined : guideSteps[guide]
  const guideId = useId()
  const [drag, setDrag] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const tap = useRef<{ id: string; at: number; move?: number } | null>(null)
  const dragSize = useRef<{ width: number; height: number } | undefined>(undefined)
  const [pile, setPile] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ slots: Rack; hand: string } | null>(null)
  const [pending, setPending] = useState<PendingMove | null>(null)
  const [preview, setPreview] = useState<DropPreview | null>(null)
  const rackDrag = useRef<RackDrag | null>(null)
  const tableElement = useRef<HTMLDivElement>(null)
  const rackElement = useRef<HTMLDivElement>(null)
  const origins = useRef<Map<string, DOMRect> | null>(null)
  const focusMoved = useRef<string | null>(null)
  const restore = useRef<{ move: PendingMove; from: DOMRect } | null>(null)
  const byId = new Map(board.hand.map(tile => [tile.id, tile]))
  const hand = [...byId.keys()].sort().join('|')
  const groups = assisted && suggestions?.hand === hand ? suggestions.groups : undefined

  function closeGuide() {
    setGuide(null)
    setManualGuide(false)
    localStorage.setItem(guidePreference, 'done')
  }

  function suggestGroups() {
    const groups = new Map<string, number>()
    okeyPracticeGroups(board.hand, board.joker, board.circularSequences === true).forEach((group, index) => {
      for (const tile of group) groups.set(tile.id, index + 1)
    })
    setSuggestions({ hand, groups })
    if (guideStep === 'meld') setGuide(guideSteps.indexOf('finish'))
  }
  const arrival = pending && 'index' in pending ? pending : null
  const departure = pending && !('index' in pending) ? pending : null
  const arriving = arrival && board.version > arrival.version && board.hand.some(tile =>
    !arrival.hand.has(tile.id) && (arrival.kind === 'draw' || arrival.tile?.id === tile.id)) ? arrival.index : undefined
  const departed = departure && board.version > departure.version && !byId.has(departure.tile.id)
  const settled = pending && (arriving !== undefined || departed || (
    board.version > pending.version && (board.turn !== player || board.roundResult)
  ))
  const shownPending = settled ? null : pending
  const rack = reconcileRack(saved, board.hand, arriving)
  const current = !shownPending && selected && byId.has(selected) ? selected : null
  const selectedIndex = current ? rack.indexOf(current) : -1
  const canDraw = !shownPending && !busy && board.legal.includes('draw')
  const canTake = !shownPending && !busy && board.legal.includes('take')
  const canDiscard = !shownPending && !busy && board.legal.includes('discard')
  const canFinish = !shownPending && !busy && board.legal.includes('finish')
  const finishTiles = board.hand.filter(tile => tile.id !== current)
  const numberedIndicator = {id:board.indicator.id, color:board.indicator.color!, number:board.indicator.number!}
  const finishValid = Boolean(current && groupOkeyHand(finishTiles.map(tile => tile.color === null ? {id:tile.id,color:null,number:null} : {id:tile.id,color:tile.color,number:tile.number!}), numberedIndicator, board.circularSequences === true))
  const grouped = current && board.hand.length === 15 && !finishValid
    ? suggestOkeyGroups(finishTiles, {color:board.joker.color!, number:board.joker.number!}, board.circularSequences === true).filter(group => group.length >= 3) : []
  const groupedIds = new Set(grouped.flat().map(tile => tile.id))
  const leftovers = finishTiles.filter(tile => !groupedIds.has(tile.id))
  const previous = board.discards[board.takingFrom]?.at(-1)
  const players = okeySeats(room.players.map(seat => seat.id), player)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 145, tolerance: 8 } }))

  function readTiles() {
    return [...(rackElement.current?.querySelectorAll<HTMLElement>('[data-piece-id]') ?? [])]
  }

  function updateRack(slots: Rack, remember = true, dragged?: string) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) origins.current = new Map(
      readTiles().filter(node => node.dataset.pieceId !== dragged).map(node => [node.dataset.pieceId!, node.getBoundingClientRect()]))
    setUndo(remember ? { slots: rack, hand } : null)
    setSaved(slots)
  }

  function cancelTap() {
    window.clearTimeout(tap.current?.move)
    tap.current = null
  }

  const rackState = JSON.stringify(rack)
  useLayoutEffect(() => cancelTap, [rackState])
  useLayoutEffect(() => {
    const slots: Rack = JSON.parse(rackState)
    setSaved(current => current.length === slots.length && current.every((id, index) => id === slots[index]) ? current : slots)
    try { sessionStorage.setItem(storageKey, JSON.stringify({ key, slots })) } catch { /* Browser storage may be disabled. */ }
  }, [key, rackState])
  useLayoutEffect(() => {
    if (settled) setPending(null)
  }, [settled])
  useLayoutEffect(() => {
    if (focusMoved.current) {
      readTiles().find(node => node.dataset.pieceId === focusMoved.current)?.focus({ preventScroll: true })
      focusMoved.current = null
    }
    const locations = origins.current
    origins.current = null
    if (!locations) return
    const motions = readTiles().flatMap(node => {
      const before = locations.get(node.dataset.pieceId!)
      if (!before) return []
      const after = node.getBoundingClientRect()
      const x = before.x - after.x, y = before.y - after.y
      return Math.abs(x) + Math.abs(y) > 2 ? [node.animate([
        { transform: `translate(${x}px, ${y}px)` }, { transform: 'none' },
      ], { duration: 150, easing: 'ease-out' })] : []
    })
    return () => motions.forEach(motion => motion.cancel())
  }, [rackState])
  useLayoutEffect(() => {
    const rollback = restore.current
    restore.current = null
    if (!rollback || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const { move, from } = rollback
    const source = 'index' in move
      ? tableElement.current?.querySelector<HTMLElement>(`[data-okey-source="${move.kind}"]`)
      : readTiles().find(node => node.dataset.pieceId === move.tile.id)
    if (!source) return
    const to = source.getBoundingClientRect()
    const motion = source.animate([
      { transformOrigin: 'top left', transform: `translate(${from.x - to.x}px, ${from.y - to.y}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transform: 'none' },
    ], { duration: 165, easing: 'ease-out' })
    return () => motion.cancel()
  }, [pending])

  function move(id: string, index: number, side?: InsertionSide, focus = false) {
    cancelTap()
    const next = moveRackTile(rack, id, index, side)
    if (next !== rack) {
      if (focus) focusMoved.current = id
      updateRack(next)
      moveSound('tile')
    }
    setSelected(null)
  }

  async function present(move: PendingMove, value: GameAction) {
    setPending(move)
    const accepted = await action(value, true)
    if (accepted) {
      const completed = value.type === 'take' || value.type === 'draw' ? 'draw' : value.type === 'discard' ? 'discard' : undefined
      if (completed) setGuide(step => step !== null && guideSteps[step] === completed ? step + 1 : step)
      return
    }
    const visual = tableElement.current?.querySelector('[data-pending-piece]') ?? rackElement.current?.querySelector('[data-pending-piece]')
    if (visual) restore.current = { move, from: visual.getBoundingClientRect() }
    setPending(current => current === move ? null : current)
  }

  function draw(type: 'draw' | 'take', index?: number) {
    if (type === 'draw' ? !canDraw : !canTake) {
      if (!busy && !shownPending) setRuleHint({version:board.version, text:board.turn !== player ? 'not_your_turn' : 'must_discard'})
      return
    }
    setRuleHint(undefined)
    const target = index ?? rack.lastIndexOf(null)
    if (target < 0 || rack[target] !== null) return
    void present({ kind: type, index: target, version: board.version, hand: new Set(byId.keys()),
      ...(type === 'take' && { tile: previous, from: board.takingFrom }) }, { type })
  }

  function submit(type: 'discard' | 'finish', id: string) {
    const tile = byId.get(id)
    if (!tile || (type === 'discard' ? !canDiscard : !canFinish)) {
      if (!busy && !shownPending) setRuleHint({version:board.version, text:board.turn !== player ? 'not_your_turn' : 'must_draw'})
      return
    }
    setRuleHint(undefined)
    void present({ kind: type, tile, version: board.version }, { type, id })
  }

  function previewDrag({ active, collisions }: DragMoveEvent) {
    const drag = rackDrag.current
    if (!drag) return
    const hit = collisions?.[0]
    const index = rackSlotIndex(hit?.id)
    const side = hit?.data?.side as InsertionSide | undefined
    if (drag.target?.index === (index ?? undefined) && drag.target?.side === side) return
    drag.target = index === null ? null : { index, side }
    const slots = index === null ? drag.rack : moveRackTile(drag.rack, String(active.id), index, side)
    setPreview(index === null || slots === drag.rack ? null : { slots, index })
  }

  function clearDrag() {
    setDrag(null)
    setPreview(null)
    rackDrag.current = null
  }

  function onDragEnd({ active, collisions }: DragEndEvent) {
    const snapshot = rackDrag.current?.rack
    clearDrag()
    const id = String(active.id)
    const hit = collisions?.[0]
    const target = hit?.id
    if (target === 'discard' || target === 'finish') submit(target, id)
    const index = rackSlotIndex(target)
    if (index === null) return
    if (id === 'draw' || id === 'take') return draw(id, index)
    if (!snapshot || shownPending || !snapshot.every((tile, slot) => tile === rack[slot])) return
    const slots = moveRackTile(snapshot, id, index, hit?.data?.side)
    if (slots === snapshot) return
    updateRack(slots, true, id)
    moveSound('tile')
    setSelected(null)
  }

  function flip(id: string) {
    setRevealed(current => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function chooseTile(tile: Tile, index: number, event: MouseEvent<HTMLButtonElement>) {
    const now = performance.now()
    const previousTap = tap.current
    const box = event.currentTarget.getBoundingClientRect()
    const side = event.detail ? event.clientX < box.left + box.width / 2 ? 'before' : 'after' : undefined
    cancelTap()
    if (tile.joker && event.detail) {
      if (previousTap?.id === tile.id && now - previousTap.at < doubleTapMs) {
        flip(tile.id)
        setSelected(tile.id)
        return
      }
      tap.current = { id: tile.id, at: now }
      if (current && current !== tile.id) {
        tap.current.move = window.setTimeout(() => move(current, index, side), doubleTapMs)
        return
      }
    }
    if (current && current !== tile.id) move(current, index, side, !event.detail)
    else setSelected(current ? null : tile.id)
  }

  const dragTile = drag === 'take' ? previous : drag ? byId.get(drag) : undefined
  return <DndContext sensors={sensors} autoScroll={{
    // The table and rack fit together on desktop. Keep their drop targets fixed
    // while preserving scroll-to-place on narrow screens and within the rack.
    canScroll: element => element === rackElement.current || window.innerWidth < 900,
  }} collisionDetection={args => rackCollision(args, rackDrag.current)} onDragStart={({ active }) => {
    origins.current = null
    cancelTap()
    const id = String(active.id)
    rackDrag.current = byId.has(id) ? { rack, target: null } : null
    const source = id === 'draw' || id === 'take'
      ? tableElement.current?.querySelector(`[data-okey-source="${id}"]`)
      : readTiles().find(node => node.dataset.pieceId === id)
    const box = source?.getBoundingClientRect()
    dragSize.current = box && { width: box.width, height: box.height }
    setDrag(id)
  }} onDragMove={previewDrag} onDragOver={previewDrag} onDragEnd={onDragEnd} onDragCancel={clearDrag} accessibility={{
    screenReaderInstructions: { draggable: teaching ? t('okeyRackHelp') : '' },
    announcements: {
      onDragStart: () => t('okeyTileLifted'),
      onDragOver: () => undefined,
      onDragEnd: event => {
        const { active, over } = event
        const target = String(over?.id ?? '')
        const fromRack = byId.has(String(active.id))
        const valid = fromRack ? (target === 'discard' && canDiscard) || (target === 'finish' && canFinish) || Boolean(preview)
          : target.startsWith('slot:') && rack[Number(target.slice(5))] === null
        return t(valid ? 'okeyTilePlaced' : 'okeyTileReturned')
      },
      onDragCancel: () => t('okeyTileReturned'),
    },
  }}>
    <div className="gameplay-board-grid">
    <div className="table-surface tabletop-felt okey-table" ref={tableElement}>
      {seats}
      <div className="okey-center">
        <span className="okey-direction" title={t('counterclockwise')}><RotateCcw size={15}/> {t('counterclockwise')}</span>
        <div className="table-center">
          <div className="table-pile" data-guide-target={guideStep === "indicator" || undefined} aria-describedby={guideStep === "indicator" ? guideId : undefined}><TileView tile={board.indicator} joker={board.joker}/><small>{t('indicator')}</small></div>
          <div className="table-pile" data-guide-target={guideStep === "draw" && canDraw || undefined} aria-describedby={guideStep === "draw" ? guideId : undefined}>
            <TileButton id="draw" disabled={!canDraw} explain={!busy && !shownPending} label={`${t('drawTile')} · ${board.stock}`} onClick={() => draw('draw')}>
              <Layers3 size={20} aria-hidden="true"/><b>{board.stock}</b>
            </TileButton><small>{t('stock')}</small>
          </div>
          <FinishPosition board={board} ready={canFinish} selected={Boolean(current)} pending={shownPending}
            onFinish={() => { if (current) submit('finish', current) }}/>
        </div>
      </div>
      {players.map((id, index) => {
        const owner = room.players.find(seat => seat.id === id)!
        return <DiscardPosition key={id} owner={owner} position={positions[index]} local={id === player}
          active={canTake && id === board.takingFrom} canTake={canTake && id === board.takingFrom}
          canDiscard={canDiscard} discardReady={id === player && canDiscard && Boolean(current || drag && byId.has(drag))}
          canInspect={id === player || id === players[1]} board={board} pending={shownPending}
          onTake={() => draw('take')} onDiscard={() => { if (current) submit('discard', current) }}
          onInspect={() => setPile(id)}/>
      })}
      {!board.winningHand && Object.entries(board.revealed ?? {}).map(([id, tiles]) => <div className="okey-reveal" key={id}>
        <small>{room.players.find(seat => seat.id === id)?.nickname} · {t('indicator')}</small>
        {tiles.map(tile => <TileView key={tile.id} tile={tile} joker={board.joker}/>)}
      </div>)}
    </div>
    <div className="gameplay-dock">
    {canDiscard && teaching && <section className="okey-finish-help" aria-live="polite">
      <p>{t(!current ? 'okeyChooseFinishTile' : finishValid ? 'okeyFinishReady' : 'okeyFinishIncomplete',{count:leftovers.length})}</p>
      {current && !finishValid && <details><summary>{t('okeyWhyNot')}</summary>
        <p>{t(board.circularSequences ? 'circularFinishRules' : 'okeyFinishRules')}</p><p>{t('okeyFalseJokerRule',{color:t(board.joker.color!),number:board.joker.number})}</p>
        <small>{t('okeyUngrouped')}</small><div className="okey-leftovers">{leftovers.map(tile => <TileView key={tile.id} tile={tile} joker={board.joker}/>)}</div>
      </details>}
    </section>}
    <div className="okey-rack-tools hand-heading">
      <h3>{t('yourRack')} <span className="piece-total">{board.hand.length}</span></h3>
      <div className="rack-tools">
        <button type="button" className="quiet-button" disabled={Boolean(shownPending)} onClick={() => updateRack(arrangeRack(board.hand, board.joker, 'sets', board.circularSequences === true))}>{t('okeyArrangeSets')}</button>
        <button type="button" className="quiet-button" disabled={Boolean(shownPending)} onClick={() => updateRack(arrangeRack(board.hand, board.joker, 'pairs'))}>{t('okeyArrangePairs')}</button>
        {undo?.hand === hand && <button type="button" className="icon-button" aria-label={t('undoRack')} title={t('undoRack')}
          disabled={Boolean(shownPending)} onClick={() => updateRack(undo.slots, false)}><Undo2 size={17}/></button>}
      </div>
    </div>
    <div className={`okey-rack rack-scroll ${drag ? 'rack-previewing' : ''}`} ref={rackElement} style={rackStyle} tabIndex={0} aria-label={t('yourRack')} role="group" aria-describedby={guideStep === 'meld' || guideStep === 'joker' || guideStep === 'discard' ? guideId : undefined} onKeyDown={event => {
      if (event.key === 'Escape') {
        cancelTap()
        setSelected(null)
      }
    }}>
      {[0, 1].map(row => <div key={row} className="rack-row">
        {rack.slice(row * rackColumns, (row + 1) * rackColumns).map((id, column) => {
          const index = row * rackColumns + column
          const removed = shownPending && !('index' in shownPending) && shownPending.tile.id === id
          const receiving = shownPending && 'index' in shownPending && shownPending.index === index ? shownPending : null
          const tile = id && !removed ? byId.get(id) : undefined
          const facedown = Boolean(tile?.joker && !revealed.has(tile.id))
          const meld = tile && groups?.get(tile.id)
          const receivingFace = receiving?.tile && (!receiving.tile.joker || revealed.has(receiving.tile.id)) ? receiving.tile : null
          return <RackSlot key={index} index={index} drag={drag} empty={!tile && !receiving} selectable={Boolean(current)}
            preview={preview?.index === index} onClick={() => { if (current) move(current, index, undefined, true) }}>
            {receiving && <span className="okey-tile rack-pending" data-pending-piece={receiving.tile?.id ?? 'closed-stock'}
              role="img" aria-label={receivingFace ? describe(receivingFace, board.joker, t) : receiving.tile ? t('okeyJokerBack') : t('drawTile')}>
              {receivingFace ? <TileFace tile={receivingFace} joker={board.joker}/> : <TileBack/>}
            </span>}
            {tile && <TileButton key={tile.id} id={tile.id} label={`${facedown ? t('okeyJokerBack') : describe(tile, board.joker, t)}${meld ? ` · ${t('okeyMeldNumber', { number:meld })}` : ''}`} piece selected={current === tile.id}
              disabled={Boolean(shownPending)} onClick={event => chooseTile(tile, index, event)}>
              <div className="rack-tile-face" data-meld={meld} data-guide-target={guideStep === "joker" && tile.joker || undefined} data-joker={tile.joker || undefined} data-facedown={facedown}>
                {facedown ? <TileBack/> : <TileFace tile={tile} joker={board.joker}/>}
                {meld && <span className="okey-meld-number" aria-hidden="true">{meld}</span>}
              </div>
            </TileButton>}
          </RackSlot>
        })}
      </div>)}
    </div>
    <div className="play-controls okey-actions">
      {board.legal.includes('draw') && <button type="button" className="button secondary thumb-action"
        disabled={!canDraw} onClick={() => draw('draw')}>{t('drawTile')}</button>}
      {board.legal.includes('take') && <button type="button" className="button secondary thumb-action"
        disabled={!canTake} onClick={() => draw('take')}>{t('takeDiscard')}</button>}
      {current && <div className="rack-move" role="group" aria-label={t('moveTile')}>
        <button type="button" className="icon-button thumb-action" aria-label={t('clearTileSelection')} title={t('clearTileSelection')}
          onClick={() => { cancelTap(); setSelected(null) }}><X size={17}/></button>
        <button type="button" className="icon-button" disabled={selectedIndex % rackColumns === 0} aria-label={t('moveLeft')} title={t('moveLeft')} onClick={() => move(current, selectedIndex - 1, 'before', true)}><ArrowLeft size={17}/></button>
        <button type="button" className="icon-button" aria-label={t('moveRow')} title={t('moveRow')} onClick={() => {
          const opposite = (selectedIndex + rackColumns) % rack.length
          const offset = opposite < rackColumns ? 0 : rackColumns
          const empty = rack.findIndex((id, index) => id === null && index >= offset && index < offset + rackColumns)
          move(current, rack[opposite] === null || empty < 0 ? opposite : empty, undefined, true)
        }}><ArrowDownUp size={17}/></button>
        <button type="button" className="icon-button" disabled={selectedIndex % rackColumns === rackColumns - 1} aria-label={t('moveRight')} title={t('moveRight')} onClick={() => move(current, selectedIndex + 1, 'after', true)}><ArrowRight size={17}/></button>
      </div>}
      {current && byId.get(current)?.joker && <button className="icon-button" aria-label={t('okeyFlipJoker')} title={t('okeyFlipJoker')} onClick={() => { cancelTap(); flip(current) }}><RotateCw size={17}/></button>}
      {current && <button type="button" className={`button ${canDiscard ? 'secondary' : 'quiet-button'}`} disabled={busy} onClick={() => submit('discard', current)}><CornerDownRight size={17}/>{t('discardTile')}</button>}
      {board.legal.includes('finish') && <button type="button" className="button primary" disabled={!current || !canFinish} onClick={() => {
        if (current) submit('finish', current)
      }}><Flag size={17}/>{t('finishHand')}</button>}
      {board.legal.includes('indicator') && <button type="button" className="button secondary" disabled={busy} onClick={() => action({ type: 'indicator' })}>{t('showIndicator')}</button>}
    </div>
    <div className="actions okey-practice-tools">
        <button type="button" className="quiet-button" disabled={Boolean(shownPending)} onClick={() => updateRack(initialRack(board.hand, board.joker, board.circularSequences === true))}>{t('okeyAutoArrange')}</button>
      {assisted && <button type="button" className="quiet-button" disabled={Boolean(shownPending)} onClick={suggestGroups}>{t('okeySuggestGroups')}</button>}
      {!teaching && canDiscard && <details className="okey-finish-help"><summary>{t('okeyWhyNot')}</summary><p>{t(board.circularSequences ? 'circularFinishRules' : 'okeyFinishRules')}</p><p>{t('okeyFalseJokerRule',{color:t(board.joker.color!),number:board.joker.number})}</p></details>}
      {!guideStep && <button type="button" className="quiet-button" onClick={() => { setManualGuide(true); setGuide(0) }}>{t('okeyGuideReplay')}</button>}
    </div>
    {groups && <p role="status" className="okey-turn-help muted">{t(groups.size ? 'okeyGroupsFound' : 'okeyNoGroups')}</p>}
    {guideStep && <section className="okey-practice-guide context-tip" data-step={guideStep} aria-label={t('okeyPracticeGuide')}>
      <p id={guideId} aria-live="polite">{t(guideStep === 'draw' && canDiscard ? 'okeyGuideOpening' : guideStep === 'draw' && board.turn !== player
        ? 'okeyGuideWaiting' : `okeyGuide_${guideStep}`, {
        joker: `${board.joker.color ? t(board.joker.color) : ''} ${board.joker.number ?? ''}`.trim(),
      })}</p>
      <div className="actions">
        <button type="button" className="quiet-button" onClick={closeGuide}>{t('okeyGuideSkip')}</button>
        <button type="button" className="button secondary" onClick={() => {
          if (guideStep === 'finish') closeGuide()
          else setGuide(step => (step ?? 0) + 1)
        }}>{t(guideStep === 'finish' ? 'okeyGuideDone' : 'okeyGuideNext')}</button>
      </div>
    </section>}
    {(ruleHint?.version === board.version || (teaching && !guideStep && board.turn === player && !busy && !shownPending)) && <p className="okey-turn-help muted" role="status">
      {t(ruleHint?.version === board.version ? ruleHint.text : canDiscard ? 'okeySelectDiscard' : 'okeyChooseDraw')}
    </p>}
    </div>
    </div>
    {pile && <Dialog title={t('discardPile')} onClose={() => setPile(null)}><div className="pile-dialog">{(board.discards[pile] ?? []).map(tile => <TileView key={tile.id} tile={tile} joker={board.joker}/>)}</div></Dialog>}
    {createPortal(<DragOverlay dropAnimation={null}>{drag && <div className="okey-drag-preview" style={dragSize.current}>
      {dragTile ? <TileView tile={dragTile} joker={board.joker} facedown={drag !== 'take' && Boolean(dragTile.joker && !revealed.has(dragTile.id))}/>
        : drag === 'draw' ? <span className="okey-tile"><TileBack/></span> : null}
    </div>}</DragOverlay>, document.body)}
  </DndContext>
}
