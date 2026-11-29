import type { OkeyView, Tile, TileColor } from '@bimasa/shared'

export const rackColumns = 12
export const rackSize = rackColumns * 2
export type Rack = Array<string | null>
export const tileColors = ['red', 'yellow', 'blue', 'black'] as const

export function actualFace(tile: Tile, joker: OkeyView['joker']) {
  return tile.color === null ? joker : tile
}

export function reconcileRack(saved: readonly unknown[], hand: readonly Tile[], destination?: number): Rack {
  const remaining = new Set(hand.map(tile => tile.id))
  const slots = Array.from({ length: rackSize }, (_, index) => {
    const id = saved[index]
    return typeof id === 'string' && remaining.delete(id) ? id : null
  })
  for (const id of remaining) {
    const spot = destination !== undefined && slots[destination] === null ? destination
      : slots.findIndex((slot, index) => slot === null && index < 8)
    if (spot >= 0) slots[spot] = id
    else {
      const second = slots.findIndex((slot, index) => slot === null && index >= rackColumns)
      slots[second >= 0 ? second : slots.indexOf(null)] = id
    }
  }
  return slots
}

export function moveRackTile(rack: Rack, id: string, to: number): Rack {
  const from = rack.indexOf(id)
  if (from < 0 || !Number.isInteger(to) || to < 0 || to >= rackSize || from === to) return rack
  const next = [...rack]
  next[from] = next[to]
  next[to] = id
  return next
}

export function arrangeRack(hand: readonly Tile[], joker: OkeyView['joker'], by: 'sets' | 'pairs'): Rack {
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
