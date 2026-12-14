import type { TableMove } from '@bimasa/shared'

type Transfer = NonNullable<TableMove['handTransfer']>
export type TransferPoint = { x: number; y: number }

export function unoTransferRoutes(transfer: Transfer) {
  const { kind, players, direction } = transfer
  return players.map((from, index) => ({
    from,
    to: players[kind === 'swap' ? 1 - index : (index + direction + players.length) % players.length],
  }))
}

export function unoTransferPath(from: TransferPoint, to: TransferPoint, transfer: Transfer) {
  const start = Math.atan2(from.y - .5, from.x - .5)
  const end = Math.atan2(to.y - .5, to.x - .5)
  const circle = Math.PI * 2
  const sweep = ((end - start) * transfer.direction + circle) % circle * transfer.direction
  const startRadius = Math.hypot(from.x - .5, from.y - .5)
  const endRadius = Math.hypot(to.x - .5, to.y - .5)
  const dx = to.x - from.x
  const dy = to.y - from.y
  return Array.from({length: 17}, (_, index) => {
    if (index === 0) return from
    if (index === 16) return to
    const progress = index / 16
    if (transfer.kind === 'swap') {
      const bend = Math.sin(progress * Math.PI) * .22
      return {x: from.x + dx * progress - dy * bend, y: from.y + dy * progress + dx * bend}
    }
    const angle = start + sweep * progress
    const x = Math.cos(angle), y = Math.sin(angle)
    const radius = Math.min(.46 / Math.max(Math.abs(x), Math.abs(y)), startRadius + (endRadius - startRadius) * progress)
    return { x:.5 + radius * x, y:.5 + radius * y }
  })
}
