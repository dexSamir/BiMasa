import { useLayoutEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { ArrowDownUp, ArrowLeft, ArrowRight, CornerDownRight, Flag, Layers3, RotateCcw, RotateCw, Undo2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { GameAction, OkeyView, RoomView, Tile } from '@bimasa/shared'
import { Dialog } from './Dialog'
import { arrangeRack, actualFace, moveRackTile, okeySeats, rackColumns, reconcileRack, type Rack } from './okey-rack'
import './okey.css'

const positions = ['south', 'west', 'north', 'east']
const doubleTapMs = 360
const storageKey = 'bimasa.okey-rack'

function describe(tile: Tile, joker: OkeyView['joker'], t: (key: string) => string) {
  const face = actualFace(tile, joker)
  const label = face.color ? `${t(face.color)} ${face.number}` : ''
  if (tile.color === null) return `${t('falseJoker')} ★ · ${label}`
  return tile.joker ? `${t('trueJoker')} · ${label}` : label
}

function TileFace({ tile, joker }: { tile: Tile; joker: OkeyView['joker'] }) {
  const face = actualFace(tile, joker)
  return <span className={`tile-print tile-${face.color ?? 'black'}`} aria-hidden="true">
    <b>{tile.color === null ? '★' : tile.number}</b>
    {tile.color !== null && <span className="tile-dot"/>}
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
    <p>{t(win.jokerDiscard ? 'jokerFinish' : 'normalFinish', { tile: describe(win.discard, board.joker, t), debit: win.debit })}</p>
  </section>
}

function TileButton({ id, label, onClick, children, selected, disabled = false, piece = false }: {
  id: string; label: string; onClick: (event: MouseEvent<HTMLButtonElement>) => void; children: ReactNode; selected?: boolean; disabled?: boolean; piece?: boolean
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id, disabled })
  return <button type="button" ref={setNodeRef}
    {...attributes} {...listeners}
    aria-roledescription={undefined} aria-describedby={undefined} aria-disabled={undefined}
    aria-pressed={selected} disabled={disabled} aria-label={label} title={label}
    data-piece-id={piece ? id : undefined}
    className={`okey-tile ${piece ? 'rack-tile' : id === 'draw' ? 'stock-tile' : 'take-tile'} ${isDragging ? 'tile-picked-up' : ''}`}
    onClick={onClick}>{children}</button>
}

function RackSlot({ index, children, empty, onClick, selectable, drag }: {
  index: number; children: ReactNode; empty: boolean; onClick: () => void; selectable: boolean; drag: string | null
}) {
  const { t } = useTranslation()
  const eligible = Boolean(drag && (empty || (drag !== 'draw' && drag !== 'take')))
  const { setNodeRef, isOver } = useDroppable({ id: `slot:${index}`, disabled: Boolean(drag && !eligible) })
  return <div ref={setNodeRef} className={`rack-slot ${eligible ? 'slot-valid' : ''} ${isOver && eligible ? empty ? 'slot-over' : 'slot-swap' : ''}`} data-slot={index}>
    {empty ? <button type="button" className="rack-space" tabIndex={selectable ? 0 : -1} aria-disabled={!selectable}
      aria-label={t('okeySlot', { row: Math.floor(index / rackColumns) + 1, column: index % rackColumns + 1 })} onClick={onClick}/> : children}
  </div>
}

function DiscardPosition({ owner, position, local, active, board, canTake, canDiscard, canInspect, onTake, onDiscard, onInspect }: {
  owner: RoomView['players'][number]; position: string; local: boolean; active: boolean; board: OkeyView;
  canTake: boolean; canDiscard: boolean; canInspect: boolean; onTake: () => void; onDiscard: () => void; onInspect: () => void
}) {
  const { t } = useTranslation()
  const tile = board.discards[owner.id]?.at(-1)
  const { setNodeRef, isOver } = useDroppable({ id: local ? 'discard' : `discard:${owner.id}`, disabled: !local || !canDiscard })
  return <div className={`okey-discard discard-${position} ${active ? 'discard-active' : ''} ${local && canDiscard ? 'discard-ready' : ''} ${isOver ? 'slot-over' : ''}`}
    ref={local ? setNodeRef : undefined} data-discard-owner={owner.id} data-discard-position={position}>
    {canTake && tile ? <TileButton id="take" label={`${t('takeDiscard')} · ${describe(tile, board.joker, t)}`} onClick={onTake}>
      <TileFace tile={tile} joker={board.joker}/>
    </TileButton> : local && canDiscard ? <button type="button" className={tile ? 'okey-tile' : 'empty-tile'}
      title={t('okeyDiscardHere')} aria-label={tile ? `${t('okeyDiscardHere')} · ${describe(tile, board.joker, t)}` : t('okeyDiscardHere')}
      onClick={onDiscard}>{tile ? <TileFace tile={tile} joker={board.joker}/> : <CornerDownRight size={18}/>}</button>
      : tile ? <TileView tile={tile} joker={board.joker}/> : <span className="empty-tile" aria-hidden="true"><CornerDownRight size={15}/></span>}
    <span className="discard-name" title={owner.nickname}>{local ? t('okeyMyDiscard') : owner.nickname}</span>
    {canInspect && Boolean(board.discards[owner.id]?.length) && <button type="button" className="discard-history" title={t('discardPile')}
      aria-label={`${t('discardPile')} · ${owner.nickname}`} onClick={onInspect}><Layers3 size={15}/></button>}
  </div>
}

function loadRack(key: string | undefined): Rack {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null')
    if (value?.key === key && Array.isArray(value?.slots)) return value.slots
  } catch { /* An unavailable browser store does not prevent arranging tiles. */ }
  return []
}

export function OkeyBoard({ board, room, player, action, busy, seats }: {
  board: OkeyView; room: RoomView; player: string; action: (value: GameAction) => void; busy: boolean; seats: ReactNode
}) {
  const { t } = useTranslation()
  const key = `${player}:${room.rackKey ?? `${room.id}:${board.round}`}`
  const [saved, setSaved] = useState(() => loadRack(key))
  const [selected, setSelected] = useState<string | null>(null)
  const [drag, setDrag] = useState<string | null>(null)
  const [revealed, setRevealed] = useState<Set<string>>(() => new Set())
  const tap = useRef<{ id: string; at: number; swap?: number } | null>(null)
  const dragSize = useRef<{ width: number; height: number } | undefined>(undefined)
  const [pile, setPile] = useState<string | null>(null)
  const [undo, setUndo] = useState<{ slots: Rack; hand: string } | null>(null)
  const [placement, setPlacement] = useState<{ version: number; index: number } | null>(null)
  const rackElement = useRef<HTMLDivElement>(null)
  const origins = useRef<Map<string, DOMRect> | null>(null)
  const focusMoved = useRef<string | null>(null)
  const byId = new Map(board.hand.map(tile => [tile.id, tile]))
  const hand = [...byId.keys()].sort().join('|')
  const arriving = placement && board.move?.actor === player && board.version === placement.version + 1 &&
    (board.move.action === 'draw' || board.move.action === 'take') ? placement.index : undefined
  const rack = reconcileRack(saved, board.hand, arriving)
  const current = selected && byId.has(selected) ? selected : null
  const selectedIndex = current ? rack.indexOf(current) : -1
  const canDraw = !busy && board.legal.includes('draw')
  const canTake = !busy && board.legal.includes('take')
  const canDiscard = !busy && board.legal.includes('discard')
  const previous = board.discards[board.takingFrom]?.at(-1)
  const players = okeySeats(room.players.map(seat => seat.id), player)
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 145, tolerance: 8 } }))

  function readTiles() {
    return [...(rackElement.current?.querySelectorAll<HTMLElement>('[data-piece-id]') ?? [])]
  }

  function updateRack(slots: Rack, remember = true) {
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) origins.current = new Map(
      readTiles().map(node => [node.dataset.pieceId!, node.getBoundingClientRect()]))
    setUndo(remember ? { slots: rack, hand } : null)
    setSaved(slots)
  }

  function cancelTap() {
    window.clearTimeout(tap.current?.swap)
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

  function move(id: string, index: number) {
    cancelTap()
    const next = moveRackTile(rack, id, index)
    if (next !== rack) {
      focusMoved.current = id
      updateRack(next)
    }
    setSelected(null)
  }

  function draw(type: 'draw' | 'take', index?: number) {
    if (type === 'draw' ? !canDraw : !canTake) return
    setPlacement(index === undefined ? null : { index, version: board.version })
    action({ type })
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    setDrag(null)
    const id = String(active.id)
    const target = String(over?.id ?? '')
    if (target === 'discard' && canDiscard && byId.has(id)) action({ type: 'discard', id })
    if (!target.startsWith('slot:')) return
    const index = Number(target.slice(5))
    if (byId.has(id)) move(id, index)
    else if ((id === 'draw' || id === 'take') && rack[index] === null) draw(id, index)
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
    cancelTap()
    if (tile.joker && event.detail) {
      if (previousTap?.id === tile.id && now - previousTap.at < doubleTapMs) {
        flip(tile.id)
        setSelected(tile.id)
        return
      }
      tap.current = { id: tile.id, at: now }
      if (current && current !== tile.id) {
        tap.current.swap = window.setTimeout(() => move(current, index), doubleTapMs)
        return
      }
    }
    if (current && current !== tile.id) move(current, index)
    else setSelected(current ? null : tile.id)
  }

  const dragTile = drag === 'take' ? previous : drag ? byId.get(drag) : undefined
  return <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={({ active }) => {
    origins.current = null
    cancelTap()
    const box = rackElement.current?.querySelector('.rack-slot')?.getBoundingClientRect()
    dragSize.current = box && { width: box.width, height: box.height }
    setDrag(String(active.id))
  }} onDragEnd={onDragEnd} onDragCancel={() => setDrag(null)} accessibility={{
    screenReaderInstructions: { draggable: t('okeyRackHelp') },
    announcements: {
      onDragStart: () => t('okeyTileLifted'),
      onDragOver: () => undefined,
      onDragEnd: ({ active, over }) => {
        const target = String(over?.id ?? '')
        const valid = target === 'discard' || target.startsWith('slot:') &&
          (byId.has(String(active.id)) || rack[Number(target.slice(5))] === null)
        return t(valid ? 'okeyTilePlaced' : 'okeyTileReturned')
      },
      onDragCancel: () => t('okeyTileReturned'),
    },
  }}>
    <div className="table-surface okey-table">
      {seats}
      <div className="okey-center">
        <span className="okey-direction" title={t('counterclockwise')}><RotateCcw size={15}/> {t('counterclockwise')}</span>
        <div className="table-center">
          <div className="table-pile"><TileView tile={board.indicator} joker={board.joker}/><small>{t('indicator')}</small></div>
          <div className="table-pile">
            <TileButton id="draw" disabled={!canDraw} label={`${t('drawTile')} · ${board.stock}`} onClick={() => draw('draw')}>
              <Layers3 size={20} aria-hidden="true"/><b>{board.stock}</b>
            </TileButton><small>{t('stock')}</small>
          </div>
        </div>
      </div>
      {players.map((id, index) => {
        const owner = room.players.find(seat => seat.id === id)!
        return <DiscardPosition key={id} owner={owner} position={positions[index]} local={id === player}
          active={canTake && id === board.takingFrom} canTake={canTake && id === board.takingFrom}
          canDiscard={canDiscard && Boolean(current || drag && byId.has(drag))} canInspect={id === player || id === players[1]}
          board={board} onTake={() => draw('take')} onDiscard={() => { if (current && canDiscard) action({ type: 'discard', id: current }) }}
          onInspect={() => setPile(id)}/>
      })}
      {!board.winningHand && Object.entries(board.revealed ?? {}).map(([id, tiles]) => <div className="okey-reveal" key={id}>
        <small>{room.players.find(seat => seat.id === id)?.nickname} · {t('indicator')}</small>
        {tiles.map(tile => <TileView key={tile.id} tile={tile} joker={board.joker}/>)}
      </div>)}
    </div>
    <div className="okey-rack-tools hand-heading">
      <h3>{t('yourRack')} <span className="piece-total">{board.hand.length}</span></h3>
      <div className="rack-tools">
        <button type="button" className="quiet-button" onClick={() => updateRack(arrangeRack(board.hand, board.joker, 'sets'))}>{t('okeyArrangeSets')}</button>
        <button type="button" className="quiet-button" onClick={() => updateRack(arrangeRack(board.hand, board.joker, 'pairs'))}>{t('okeyArrangePairs')}</button>
        {undo?.hand === hand && <button type="button" className="icon-button" aria-label={t('undoRack')} title={t('undoRack')} onClick={() => updateRack(undo.slots, false)}><Undo2 size={17}/></button>}
      </div>
    </div>
    <div className="okey-rack rack-scroll" ref={rackElement} aria-label={t('yourRack')} role="group" onKeyDown={event => {
      if (event.key === 'Escape') {
        cancelTap()
        setSelected(null)
      }
    }}>
      {[0, 1].map(row => <div key={row} className="rack-row">
        {rack.slice(row * rackColumns, (row + 1) * rackColumns).map((id, column) => {
          const index = row * rackColumns + column
          const tile = id ? byId.get(id) : undefined
          const facedown = Boolean(tile?.joker && !revealed.has(tile.id))
          return <RackSlot key={index} index={index} drag={drag} empty={!tile} selectable={Boolean(current)} onClick={() => { if (current) move(current, index) }}>
            {tile && <TileButton id={tile.id} label={facedown ? t('okeyJokerBack') : describe(tile, board.joker, t)} piece selected={current === tile.id}
              onClick={event => chooseTile(tile, index, event)}>
              <div className="rack-tile-face" data-joker={tile.joker || undefined} data-facedown={facedown}>
                {facedown ? <TileBack/> : <TileFace tile={tile} joker={board.joker}/>}
              </div>
            </TileButton>}
          </RackSlot>
        })}
      </div>)}
    </div>
    <div className="play-controls okey-actions">
      {current && <div className="rack-move" role="group" aria-label={t('moveTile')}>
        <button type="button" className="icon-button" disabled={selectedIndex % rackColumns === 0} aria-label={t('moveLeft')} title={t('moveLeft')} onClick={() => move(current, selectedIndex - 1)}><ArrowLeft size={17}/></button>
        <button type="button" className="icon-button" aria-label={t('moveRow')} title={t('moveRow')} onClick={() => {
          const opposite = (selectedIndex + rackColumns) % rack.length
          const offset = opposite < rackColumns ? 0 : rackColumns
          const empty = rack.findIndex((id, index) => id === null && index >= offset && index < offset + rackColumns)
          move(current, rack[opposite] === null || empty < 0 ? opposite : empty)
        }}><ArrowDownUp size={17}/></button>
        <button type="button" className="icon-button" disabled={selectedIndex % rackColumns === rackColumns - 1} aria-label={t('moveRight')} title={t('moveRight')} onClick={() => move(current, selectedIndex + 1)}><ArrowRight size={17}/></button>
      </div>}
      {current && byId.get(current)?.joker && <button className="icon-button" aria-label={t('okeyFlipJoker')} title={t('okeyFlipJoker')} onClick={() => { cancelTap(); flip(current) }}><RotateCw size={17}/></button>}
      {canDiscard && current && <button type="button" className="button secondary" onClick={() => action({ type: 'discard', id: current })}><CornerDownRight size={17}/>{t('discardTile')}</button>}
      {board.legal.includes('finish') && <button type="button" className="button primary" disabled={!current || busy} onClick={() => {
        if (current) action({ type: 'finish', id: current })
      }}><Flag size={17}/>{t('finishHand')}</button>}
      {board.legal.includes('indicator') && <button type="button" className="button secondary" disabled={busy} onClick={() => action({ type: 'indicator' })}>{t('showIndicator')}</button>}
    </div>
    {pile && <Dialog title={t('discardPile')} onClose={() => setPile(null)}><div className="pile-dialog">{(board.discards[pile] ?? []).map(tile => <TileView key={tile.id} tile={tile} joker={board.joker}/>)}</div></Dialog>}
    {createPortal(<DragOverlay dropAnimation={null}>{drag && <div className="okey-drag-preview" style={dragSize.current}>
      {dragTile ? <TileView tile={dragTile} joker={board.joker} facedown={drag !== 'take' && Boolean(dragTile.joker && !revealed.has(dragTile.id))}/>
        : drag === 'draw' ? <span className="okey-tile stock-tile"><Layers3 size={20}/></span> : null}
    </div>}</DragOverlay>, document.body)}
  </DndContext>
}
