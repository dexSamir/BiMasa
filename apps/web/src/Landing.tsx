import {useAvailableGames} from './game-availability'
import {
  ArrowRight,
  BookOpen,
  CirclePlay,
  Dices,
  Gamepad2,
  Hash,
  Play,
  SlidersHorizontal,
  Star,
  UsersRound,
} from "lucide-react";
import {Link} from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {  type GameId, type Profile, type SocialProfile, type PublicTable } from "@bimasa/shared";
import { GameplayPreview } from "./GameplayPreview";
import { DailyTable } from "./DailyTable";
import "./live-lobby.css";

const SpectatorPreview = lazy(() => import("./Spectator").then(module => ({ default: module.SpectatorPreview })));

export type PlayMethod = "quick" | "private" | "practice";

export function Landing({
  play,
  goygoyAvailable,
  instant,
  instantPending,
  tables,
  watchPlayers,
  joinPublic,
  choose,
  join,
  rules,
  count,
  profile,
}: {
  goygoyAvailable?: boolean;
  play: (game: GameId) => void;
  instant: (game?: GameId) => void;
  instantPending: boolean;
  tables: PublicTable[] | null;
  watchPlayers?: Record<string, string>;
  joinPublic: (roomId: string) => void;
  choose: (method: PlayMethod, beginner?: boolean) => void;
  join: () => void;
  rules: () => void;
  count: number | null;
  profile: Profile | null;
}) {
  const { t } = useTranslation();
  const gameIds = useAvailableGames()
  const [favorites,setFavorites]=useState<GameId[]>([])
  useEffect(()=>{
    setFavorites([])
    if(!profile)return
    const controller=new AbortController()
    void fetch('/api/profile/me',{signal:controller.signal}).then(async response=>response.ok?await response.json() as SocialProfile:null).then(value=>{if(!controller.signal.aborted)setFavorites(value?.details?.favorites??[])}).catch(()=>{})
    return()=>controller.abort()
  },[profile?.id])
  const orderedGames=[...gameIds].sort((a,b)=>Number(favorites.includes(b))-Number(favorites.includes(a)))
  const [filter, setFilter] = useState<GameId | "all">("all");
  const visibleTables = tables?.filter(table => filter === "all" || table.game === filter)
    .sort((a,b) => Number(b.status === "waiting" && b.openSeats > 0) - Number(a.status === "waiting" && a.openSeats > 0));
  return (
    <main id="main" className="site-main">
      <section className="hero" aria-labelledby="hero-heading">
        <div className="hero-copy">
          <h1 id="hero-heading">
            {t("heroFirst")}
            <br />
            <em>{t("heroSecond")}</em>
          </h1>
          <p>{t("heroText")}</p>
          <div className="actions hero-actions">
            <button className="button primary" disabled={instantPending} onClick={() => instant()}>
              <Play size={17} fill="currentColor" /> {t("playNow")}
            </button>
            <button className="quiet-button" onClick={() => choose("quick")}>
              <SlidersHorizontal size={17} /> {t("gameSettings")}
            </button>
          </div>
        </div>
        <GameplayPreview/>
      </section>
      {gameIds.includes('kelime') && <p className="daily-challenge-link"><Link className="quiet-button" to="/gunun-7si">{t('dailyKelime')} · {t('dailyIntro')} <ArrowRight size={16}/></Link></p>}

      {count !== null && (
        <span className="presence mobile-presence" role="status">
          <i />
          {t("presence", { count })}
        </span>
      )}
      <section
        className="games-section"
        id="oyunlar"
        aria-labelledby="games-heading"
      >
        <div className="section-heading">
          <div className="section-title">
            <span className="section-icon">
              <Gamepad2 size={21} />
            </span>
            <h2 id="games-heading">{t("chooseTable")}</h2>
          </div>
          <button className="quiet-button" onClick={rules}>
            <BookOpen size={16} />
            {t("how")}
          </button>
        </div>
        <div className="game-grid">
          {orderedGames.map((game) => (
            <article className={`game-card ${game}`} key={game}>
              <div className="game-media">
                <img src={`/art/${game}.svg`} alt="" width="500" height="225" />
              </div>
              <div className="game-info">
                <div className="game-summary">
                  <h3>{t(game)} {favorites.includes(game)&&<Star size={15} aria-label={t('profileFavorites')}/>}</h3>
                  <span className="game-seats">
                    <UsersRound size={15} />
                    {t(`${game}Players`)}
                  </span>
                </div>
                <p>{t(game === "goygoy" && goygoyAvailable === false ? "goygoy_deck" : `${game}Desc`)}</p>
                <button
                  className="game-open"
                  disabled={instantPending || game === "goygoy" && goygoyAvailable === false}
                  onClick={() => instant(game)}
                  aria-label={`${t(game)} · ${t("playNow")}`}
                >
                  {t("playNow")} <ArrowRight size={18} />
                </button>
                <button className="quiet-button game-settings-link" disabled={instantPending || game==='goygoy'&&goygoyAvailable===false} onClick={()=>play(game)} aria-label={`${t(game)} · ${t('gameSettings')}`}><SlidersHorizontal size={14}/>{t('gameSettings')}</button>
              </div>
            </article>
          ))}
        </div>
        <div className="alternative-grid">
          <button className="alternative" onClick={() => choose("quick", true)}>
            <span className="section-icon"><BookOpen size={22}/></span>
            <span><strong>{t("beginnerTable")}</strong><small>{t("beginnerDescription")}</small></span>
            <ArrowRight size={18}/>
          </button>
          <button className="alternative" onClick={() => choose("practice")}>
            <span className="section-icon">
              <Dices size={22} />
            </span>
            <span>
              <strong>{t("practice")}</strong>
              <small>{t("practiceText")}</small>
            </span>
            <CirclePlay size={18} />
          </button>
        </div>
        <details className="lobby-preferences">
          <summary>{t("privateTableOptions")}</summary>
          <div className="actions">
            <button className="quiet-button" onClick={join}><Hash size={17} /> {t("join")}</button>
            <button className="quiet-button" onClick={() => choose("private")}>{t("privateRoom")}</button>
          </div>
        </details>
      </section>
      <section className="live-lobby" aria-labelledby="live-lobby-heading">
        <div className="section-heading"><div className="section-title"><span className="section-icon"><UsersRound size={21}/></span><h2 id="live-lobby-heading">{t("liveLobby")}</h2></div><button className="quiet-button" onClick={join}><Hash size={17}/>{t("join")}</button></div>
        <div className="live-filters" role="group" aria-label={t("liveLobbyFilter")}>
          {(["all", ...gameIds] as const).map(game => <button type="button" className="quiet-button" key={game} aria-pressed={filter === game} onClick={() => setFilter(game)}>{t(game === "all" ? "allGames" : game)}</button>)}
        </div>
        {!tables ? <p className="muted live-lobby-loading">{t("liveLobbyUnavailable")}</p> : visibleTables?.length ? <ul className="live-tables">
          {visibleTables.map(table => <li key={table.id}>
            <div><strong>{t(table.game)}</strong>{table.hostName && <span className="live-host">{table.hostName}</span>}<small>{t(`publicTable_${table.status}`)}{table.beginner && ` · ${t("beginnerTable")}`}</small></div>
            <div className="live-table-counts"><span><UsersRound size={15} aria-hidden="true"/> {table.humans} / {table.capacity ?? table.humans + table.openSeats}</span>
              <span>{t("publicOpenSeats", { count: table.openSeats })}</span></div>
            {table.status === "waiting" && table.openSeats > 0 && <button className="button secondary" disabled={instantPending} onClick={() => joinPublic(table.id)}>{t("joinPublicTable")}</button>}
            {table.status === "waiting" && table.openSeats === 0 && <span className="muted">{t("publicTableFull")}</span>}
            {table.status === "playing" && watchPlayers?.[table.id] && <Suspense fallback={null}>
              <SpectatorPreview player={watchPlayers[table.id]}/>
            </Suspense>}
          </li>)}
        </ul> : <div className="live-lobby-empty">
          <strong>{t(tables?.length ? "liveLobbyFilterEmpty" : "liveLobbyEmpty")}</strong>
          <div className="actions">
            <button className="quiet-button" disabled={instantPending} onClick={() => instant()}>{t("quick")}</button>
            <button className="quiet-button" onClick={() => choose("practice")}>{t("tryBots")}</button>
          </div>
        </div>}
      </section>
      <DailyTable key={profile?.id ?? 'guest'} profile={profile} play={play} playAny={() => instant()} playWithFriends={() => choose('private')}/>
    </main>
  );
}
