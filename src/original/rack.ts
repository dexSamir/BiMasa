import type { OkeyView, Tile, TileColor } from './core'
import { suggestOkeyGroups } from './validator'

const oldRackColumns = 12
export const rackColumns = 16
export const rackSize = rackColumns * 2
export type Rack = Array<string | null>
export type InsertionSide = 'before' | 'after'
export const tileColors = ['red', 'yellow', 'blue', 'black'] as const

export function actualFace(tile: Tile, joker: OkeyView['joker']) {
  return tile.color === null ? joker : tile
}

export function migrateRack(slots: Rack): Rack {
  if (slots.length !== oldRackColumns * 2) return slots
  return Array.from({ length: rackSize }, (_, index) => {
    const column = index % rackColumns
    return column < oldRackColumns ? slots[Math.floor(index / rackColumns) * oldRackColumns + column] : null
  })
}

export function resizeRack(saved: Rack, columns: number): Rack {
  const old = saved.length / 2
  if (columns === old) return saved
  const rows = [saved.slice(0, old), saved.slice(old)]
  const overflow: string[] = []
  for (const row of rows) {
    while (row.length > columns) {
      const gap = row.lastIndexOf(null)
      if (gap < 0) overflow.unshift(row.pop()!)
      else row.splice(gap, 1)
    }
    while (row.length < columns) row.push(null)
  }
  const result = rows.flat()
  for (const id of overflow) result[result.indexOf(null)] = id
  return result
}

export function reconcileRack(saved: readonly unknown[], hand: readonly Tile[], destination?: number, columns = rackColumns): Rack {
  const remaining = new Set(hand.map(tile => tile.id))
  const slots = Array.from({ length: columns * 2 }, (_, index) => {
    const id = saved[index]
    return typeof id === 'string' && remaining.delete(id) ? id : null
  })
  for (const id of remaining) {
    const spot = destination !== undefined && slots[destination] === null ? destination
      : slots.findIndex((slot, index) => slot === null && index < 8)
    if (spot >= 0) slots[spot] = id
    else {
      const second = slots.findIndex((slot, index) => slot === null && index >= columns)
      slots[second >= 0 ? second : slots.indexOf(null)] = id
    }
  }
  return slots
}

export function moveRackTile(rack: Rack, id: string, to: number, side?: InsertionSide): Rack {
  const columns = rack.length / 2
  const from = rack.indexOf(id)
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= rack.length || from === to) return rack
  const next = [...rack]
  next[from] = null
  if (next[to] !== null) {
    const direction = (side ?? (to > from ? 'after' : 'before')) === 'after' ? -1 : 1
    const row = Math.floor(to / columns)
    let gap = to + direction
    while (Math.floor(gap / columns) === row && next[gap] !== null) gap += direction
    if (Math.floor(gap / columns) !== row) return rack
    for (let index = gap; index !== to; index -= direction) next[index] = next[index - direction]
  }
  next[to] = id
  return next
}

export function okeyPracticeGroups(hand: readonly Tile[], joker: OkeyView['joker'], circular = false): Tile[][] {
  if (joker.color === null || joker.number === null) return []
  return suggestOkeyGroups(hand, { color: joker.color, number: joker.number }, circular).filter(group => group.length >= 3)
}

export function initialRack(hand: readonly Tile[], joker: OkeyView['joker'], circular = false): Rack {
  if (joker.color === null || joker.number === null) return reconcileRack([], hand)
  const sorted = [...hand].sort((a, b) => {
    const first = actualFace(a, joker), second = actualFace(b, joker)
    return tileColors.indexOf(first.color ?? 'black') - tileColors.indexOf(second.color ?? 'black') ||
      (first.number ?? 0) - (second.number ?? 0) || a.id.localeCompare(b.id)
  })
  const groups = suggestOkeyGroups(sorted, { color: joker.color, number: joker.number }, circular)
  const grouped = new Set(groups.flat())
  const rack = Array<string | null>(rackSize).fill(null)
  let position = 0
  for (const group of groups) {
    if (position < rackColumns && position + group.length > rackColumns) position = rackColumns
    for (const tile of group) rack[position++] = tile.id
    if (position !== rackColumns) position++
  }
  const singles = sorted.filter(tile => !grouped.has(tile))
  singles.forEach((tile, index) => { rack[rackSize - singles.length + index] = tile.id })
  return rack
}

export function arrangeRack(hand: readonly Tile[], joker: OkeyView['joker'], by: 'sets' | 'pairs', circular = false): Rack {
  if(by==='sets' && circular) return initialRack(hand,joker,true)
  const rank = (tile: Tile) => actualFace(tile, joker).number ?? 0
  const color = (tile: Tile) => actualFace(tile, joker).color ?? 'black'
  const order = (tile: Tile) => tileColors.indexOf(color(tile))
  const rest = [...hand].sort((a, b) => order(a) - order(b) || rank(a) - rank(b))
  const groups: Tile[][] = []
  function group(tiles: Tile[]) {
    groups.push(tiles)
    for (const tile of tiles) rest.splice(rest.indexOf(tile), 1)
  }
  const find = (suit: TileColor, number: number) => rest.find(tile => !tile.joker && color(tile) === suit && rank(tile) === number)
  if (by === 'pairs') {
    for (const tile of [...rest]) {
      if (tile.joker || !rest.includes(tile)) continue
      const mate = rest.find(other => tile !== other && !other.joker && color(tile) === color(other) && rank(tile) === rank(other))
      if (mate) group([tile, mate])
    }
  } else {
    for (const suit of tileColors) {
      for (let start = 1; start <= 13; start++) {
        const run: Tile[] = []
        for (let offset = 0; offset <= 13 - start + (start > 1 ? 1 : 0); offset++) {
          const tile = find(suit, ((start + offset - 1) % 13) + 1)
          if (!tile) break
          run.push(tile)
        }
        if (run.length >= 3) group(run)
      }
    }
    for (let number = 1; number <= 13; number++) {
      const set = tileColors.flatMap(suit => find(suit, number) ?? [])
      if (set.length >= 3) group(set)
    }
  }

  const rows: [Rack, Rack] = [[], []]
  for (const tiles of [...groups, ...rest.map(tile => [tile])]) {
    const shortest = rows[0].length <= rows[1].length ? 0 : 1
    const row = rows[shortest]
    if (row.length + tiles.length <= rackColumns) {
      row.push(...tiles.map(tile => tile.id))
      if (tiles.length > 1 && row.length < rackColumns) row.push(null)
    } else {
      return reconcileRack(rows.flatMap(line => [...line, ...Array(rackColumns - line.length).fill(null)]), hand)
    }
  }
  return rows.flatMap(row => [...row, ...Array(rackColumns - row.length).fill(null)])
}

export function okeySeats(players: readonly string[], local: string) {
  const index = players.indexOf(local)
  return Array.from({ length: players.length }, (_, offset) => players[(index + offset) % players.length])
}

// Reserve a space for an incoming tile without inventing its server ID.
// The placeholder is removed before the rack is reconciled with the new hand.
export function openRackSlot(rack: Rack, to: number, side: InsertionSide): Rack | undefined {
  if(!Number.isInteger(to)||to<0||to>=rack.length)return
  if(rack[to]===null)return rack
  const scratch=[...rack],gap=scratch.indexOf(null)
  if(gap<0)return
  scratch[gap]="incoming"
  for(const direction of [side,side==="before"?"after":"before"] as const){
    const next=moveRackTile(scratch,"incoming",to,direction)
    if(next!==scratch){next[to]=null;return next}
  }
}
