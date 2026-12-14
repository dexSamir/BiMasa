import { ArrowRight, Gamepad2, Rows2, UsersRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import type { GameId } from '@bimasa/shared'
import type { ReactNode } from 'react'
import { useAvailableGames } from './game-availability'
import { tablesDestination } from './MobileNavigation'
import { workspaceGameArt } from './workspace-art'
import './home.css'

export function Home({ play, selectGame, pending, goygoyAvailable, openFriends, friendsLabel, unreadBadge, guest }: {
  play: () => void
  selectGame: (game: GameId) => void
  pending: boolean
  goygoyAvailable: boolean
  openFriends: () => void
  friendsLabel: string
  unreadBadge: ReactNode
  guest: boolean
}) {
  const { t } = useTranslation()
  const enabled = useAvailableGames()
  const games = (['renk', 'okey', 'goygoy', 'cizgi', 'kelime'] as const).filter(game => enabled.includes(game))

  return <main id="main" className="site-main home-workspace">
    <section className="home-hero" aria-labelledby="home-title">
      <h1 id="home-title">{t('homeHeroFirst')}<br/><em>{t('homeHeroSecond')}</em></h1>
      <p>{t(guest ? 'adultService' : 'homeIntro')}</p>
      <div className="home-actions">
        <button className="button primary home-play" disabled={pending} onClick={play}>
          <Gamepad2 size={21} aria-hidden="true"/>{t('homePlay')}<ArrowRight size={19} aria-hidden="true"/>
        </button>
        <div className="home-secondary">
          <Link className="button secondary" to={tablesDestination}><Rows2 size={18} aria-hidden="true"/>{t('discoveryTablesTab')}</Link>
          <button className="button secondary" aria-label={friendsLabel} onClick={openFriends}><UsersRound size={18} aria-hidden="true"/>{t('friends')}{unreadBadge}</button>
        </div>
      </div>
    </section>
    <section className="home-games" aria-labelledby="home-games-title">
      <header><h2 id="home-games-title">{t('games')}</h2><Link to="/#oyunlar">{t('homeAllGames')}<ArrowRight size={14} aria-hidden="true"/></Link></header>
      <ul>
        {games.map(game => {
          const available = game !== 'goygoy' || goygoyAvailable
          return <li key={game}>
            <button type="button" className="home-game" disabled={pending || !available} aria-label={`${t(game)} · ${t('goTable')}`} aria-description={available ? undefined : t('goygoy_deck')} onClick={() => selectGame(game)}>
              <img src={workspaceGameArt[game]} width="60" height="46" alt=""/>
              <span>{t(game)}</span>
            </button>
          </li>
        })}
      </ul>
    </section>
  </main>
}
