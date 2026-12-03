import type {GameId} from '@bimasa/shared'

// A small sample is not a meaningful best game. Equal rates have no unique best.
export function bestVerifiedGame(rows: readonly {game: GameId; played: number; wins: number}[]): GameId | undefined {
  const ranked = rows.filter(row => row.played >= 10 && row.wins > 0)
    .sort((a,b) => b.wins / b.played - a.wins / a.played)
  const [best, second] = ranked
  return best && (!second || best.wins / best.played > second.wins / second.played) ? best.game : undefined
}
