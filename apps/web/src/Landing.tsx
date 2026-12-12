import {useAvailableGames} from './game-availability'
import {
  ArrowRight,
  Bot, Plus, MessageCircle, LayoutGrid, List,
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
import {  type GameId, type Profile, type SocialProfile, type PublicTable, type Friend } from "@bimasa/shared";
import {Avatar} from "./Avatar";
import {motion,useReducedMotion} from "motion/react";
import { DailyTable } from "./DailyTable";
import "./live-lobby.css";

const SpectatorPreview = lazy(() => import("./Spectator").then(module => ({ default: module.SpectatorPreview })));

export type PlayMethod = "quick" | "private" | "practice";

export function Landing({
  friends = [], openFriends,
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
  friends?: Friend[];
  openFriends:()=>void;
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
  const reduce=useReducedMotion();
  const [seatsOnly,setSeatsOnly]=useState(false);
  const [capacity,setCapacity]=useState('all');
  const [tableStatus,setTableStatus]=useState('all');
  const [view,setView]=useState<'grid'|'list'>('grid');
  const visibleTables = tables?.filter(table => gameIds.includes(table.game) && (filter === "all" || table.game === filter) && (capacity==='all'||String(table.capacity)===capacity) && (tableStatus==='all'||table.status===tableStatus) && (!seatsOnly || table.status === "waiting" && table.openSeats > 0))
    .sort((a,b) => Number(b.status === "waiting" && b.openSeats > 0) - Number(a.status === "waiting" && a.openSeats > 0));
  return (
    <main id="main" className="site-main discovery-workspace">
      <section className="hero discovery-hero" aria-labelledby="hero-heading">
        <div className="hero-copy"><span className="discovery-eyebrow"><Gamepad2 size={19}/>{t('quick')}</span>
          <h1 id="hero-heading">{t('discoveryFirst')}<br/><em>{t('discoverySecond')}</em></h1><p>{t('discoveryText')}</p>
        </div>
        <img className="discovery-art" src="/art/hero-table.svg" alt="" width="760" height="520"/>
        <div className="discovery-actions">
          <button className="discovery-action primary" disabled={instantPending} onClick={()=>instant()}><Play size={25}/><span><strong>{t('playNow')}</strong><small>{t('quick')}</small></span><ArrowRight size={21}/></button>
          <button className="discovery-action" onClick={()=>choose('private')}><Plus size={25}/><span><strong>{t('privateRoom')}</strong><small>{t('discoveryFriendsText')}</small></span></button>
          <button className="discovery-action" onClick={openFriends}><UsersRound size={25}/><span><strong>{t('friends')}</strong><small>{t('discoveryFriendsText')}</small></span></button>
          <button className="discovery-action" onClick={()=>choose('practice')}><Bot size={25}/><span><strong>{t('tryBots')}</strong><small>{t('practiceText')}</small></span></button>
        </div>
      </section>
      <aside className="discovery-social"><h2><UsersRound size={24}/>{t('friends')}</h2><p>{t('discoveryFriendsText')}</p>
        {friends.length?<ul>{friends.slice(0,5).map(friend=><li key={friend.id}><Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><span><strong>{friend.nickname}</strong><small>{t(friend.connected?'online':'notOnline')}</small></span><button className="icon-button" onClick={openFriends} aria-label={`${t('friends')} · ${friend.nickname}`}><MessageCircle size={20}/></button></li>)}</ul>:<div className="discovery-friends-empty"><img src="/art/goygoy.svg" width="240" height="120" alt=""/><p>{t('emptyFriends')}</p></div>}
        <button className="button secondary" onClick={openFriends}><UsersRound size={18}/>{t('friends')}</button>
        <div className="discovery-invite"><h2>{t('discoveryFriends')}</h2><p>{t('discoveryText')}</p><button className="button primary" onClick={()=>choose('private')}><Plus size={18}/>{t('privateRoom')}</button></div>
      </aside>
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
          {(["all", ...gameIds] as const).map(game => <motion.button layout={!reduce} whileTap={reduce?undefined:{scale:.97}} type="button" className="quiet-button" key={game} aria-pressed={filter === game} onClick={() => setFilter(game)}>{game!=="all"&&<img src={`/art/${game}.svg`} width="30" height="24" alt=""/>}{t(game === "all" ? "allGames" : game)}</motion.button>)}
        </div>
        <div className="discovery-table-tools"><details><summary><SlidersHorizontal size={17}/>{t('gameSettings')}</summary><label className="checkbox-row"><input type="checkbox" checked={seatsOnly} onChange={event=>setSeatsOnly(event.currentTarget.checked)}/>{t('availableSeatsOnly')}</label><label className="discovery-select">{t('maxSeats')}<select value={capacity} onChange={event=>setCapacity(event.currentTarget.value)}><option value="all">{t('allGames')}</option>{[...new Set(tables?.map(table=>table.capacity).filter((value):value is number=>value!==undefined))].sort((a,b)=>a-b).map(value=><option key={value} value={value}>{value}</option>)}</select></label><label className="discovery-select">{t('liveLobby')}<select value={tableStatus} onChange={event=>setTableStatus(event.currentTarget.value)}><option value="all">{t('allGames')}</option>{(['waiting','ready','playing'] as const).map(value=><option key={value} value={value}>{t(`publicTable_${value}`)}</option>)}</select></label></details><div role="group" aria-label={t('tableView')}>{(['grid','list'] as const).map(value=><button type="button" className="icon-button" key={value} aria-pressed={view===value} aria-label={t(value==='grid'?'gridView':'listView')} onClick={()=>setView(value)}>{value==='grid'?<LayoutGrid size={18}/>:<List size={18}/>}</button>)}</div></div>
        {!tables ? <p className="muted live-lobby-loading">{t("liveLobbyUnavailable")}</p> : visibleTables?.length ? <motion.ul layout={!reduce} className={`live-tables discovery-tables ${view}`}>
          {visibleTables.map(table => <motion.li layout={!reduce} initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduce?0:.18}} key={table.id} data-game={table.game}>
            <img className="live-game-art" src={`/art/${table.game}.svg`} alt="" width="320" height="144"/>
            <div><strong>{t(table.game)}</strong>{table.hostName && <span className="live-host">{table.hostName}</span>}<small>{t(`publicTable_${table.status}`)}{table.beginner && ` · ${t("beginnerTable")}`}</small></div>
            <div className="live-table-counts"><span><UsersRound size={15} aria-hidden="true"/> {table.humans} / {table.capacity ?? table.humans + table.openSeats}</span>
              <span>{t("publicOpenSeats", { count: table.openSeats })}</span></div>
            {table.status === "waiting" && table.openSeats > 0 && <button className="button primary" disabled={instantPending} onClick={() => joinPublic(table.id)}>{t("joinPublicTable")}</button>}
            {table.status === "waiting" && table.openSeats === 0 && <span className="muted">{t("publicTableFull")}</span>}
            {table.status === "playing" && watchPlayers?.[table.id] && <Suspense fallback={null}>
              <SpectatorPreview player={watchPlayers[table.id]}/>
            </Suspense>}
          </motion.li>)}
        </motion.ul> : <div className="live-lobby-empty">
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
