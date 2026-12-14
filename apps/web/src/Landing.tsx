import {useAvailableGames} from './game-availability'
import {
  ArrowRight,
  Plus, MessageCircle, LayoutGrid, List, LockKeyhole,
  BookOpen,
  CirclePlay,
  Dices,
  Gamepad2,
  Hash,
  Play,
  SlidersHorizontal,
  Star,
  UsersRound, UserRound,
} from "lucide-react";
import {Link} from 'react-router-dom';
import { lazy, Suspense, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {  type GameId, type Profile, type SocialProfile, type PublicTable, type Friend } from "@bimasa/shared";
import {Avatar} from "./Avatar";
import {motion,useReducedMotion} from "motion/react";
import { DailyTable } from "./DailyTable";
import {workspaceGameArt} from "./workspace-art";
import {Button, Choices, SearchField} from "./ui/Reading";
import "./live-lobby.css";

const SpectatorPreview = lazy(() => import("./Spectator").then(module => ({ default: module.SpectatorPreview })));
const gameCategories = ['allGames', 'categoryCards', 'categoryTiles', 'categoryParty', 'categoryWords'] as const
type GameCategory = typeof gameCategories[number]
const categoryByGame = {
  renk: 'categoryCards', okey: 'categoryTiles', goygoy: 'categoryParty',
  cizgi: 'categoryParty', kelime: 'categoryWords',
} satisfies Record<GameId, GameCategory>

export type PlayMethod = "quick" | "private" | "practice";

export function Landing({
  scrollTarget,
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
  scrollTarget: string;
  friends?: Friend[];
  openFriends:(friend?:Friend)=>void;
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
  const { t, i18n } = useTranslation();
  useEffect(() => {
    if (scrollTarget) document.getElementById(scrollTarget)?.scrollIntoView()
  }, [scrollTarget])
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
  const [gameCategory, setGameCategory] = useState<GameCategory>('allGames')
  const [gameSearch, setGameSearch] = useState('')
  const gameQuery = gameSearch.trim().toLocaleLowerCase(i18n.language)
  const visibleGames = profile ? orderedGames : orderedGames.filter(game =>
    (gameCategory === 'allGames' || categoryByGame[game] === gameCategory) &&
    t(game).toLocaleLowerCase(i18n.language).includes(gameQuery))
  const [filter, setFilter] = useState<GameId | "all">("all");
  const reduce=useReducedMotion();
  const [seatsOnly,setSeatsOnly]=useState(false);
  const [capacity,setCapacity]=useState('all');
  const [tableStatus,setTableStatus]=useState('all');
  const [view,setView]=useState<'grid'|'list'>('grid');
  const [sort,setSort]=useState<'available'|'occupancy'>('available');
  const [tableLimit,setTableLimit]=useState(8);
  const [friendSearch,setFriendSearch]=useState('');
  const [onlineOnly,setOnlineOnly]=useState(false);
  const [friendLimit,setFriendLimit]=useState(5);
  const catalogue = (['goygoy','cizgi','renk','okey','kelime'] as const).filter(game=>gameIds.includes(game));
  const listedTables = tables?.filter(table => gameIds.includes(table.game));
  const visibleTables = listedTables?.filter(table =>
    (filter === "all" || table.game === filter) && (capacity==='all'||String(table.capacity ?? table.humans + table.openSeats)===capacity) &&
    (tableStatus==='all'||table.status===tableStatus) && (!seatsOnly || table.status === "waiting" && table.openSeats > 0))
    .sort((a,b) => sort === 'occupancy' ? b.humans-a.humans
      : Number(b.status === "waiting" && b.openSeats > 0) - Number(a.status === "waiting" && a.openSeats > 0));
  const capacities = [...new Set(listedTables?.map(table=>table.capacity ?? table.humans + table.openSeats))].sort((a,b)=>a-b);
  const search=friendSearch.trim().toLocaleLowerCase(i18n.language);
  const matchingFriends = friends.filter(friend => (!onlineOnly || friend.connected) && friend.nickname.toLocaleLowerCase(i18n.language).includes(search));

  const introduction = <section className="hero discovery-hero" aria-labelledby="hero-heading">
    <div className="hero-copy"><span className="discovery-eyebrow">{profile ? t('discoveryEyebrow') : `${t('heroFirst')} ${t('heroSecond')}`}</span>
      <h1 id="hero-heading">{t('discoveryFirst')} <em>{t('discoverySecond')}</em></h1><p>{t(profile ? 'discoveryIntro' : 'adultService')}</p>
      <div className="discovery-actions">
        <button className="button primary" disabled={instantPending} onClick={()=>instant()}><Gamepad2 size={19}/>{t('playNow')}</button>
        <a className="button secondary" href="#discovery-friends"><UsersRound size={18}/>{t('findFriends')}</a>
      </div>
    </div>
    <img className="discovery-art" src="/art/workspace-discovery.webp" alt="" width="900" height="410" fetchPriority="high"/>
  </section>

  return (
    <main id="main" className="site-main discovery-workspace" data-public={!profile}>
      {!profile && introduction}
      <div className="discovery-primary">
        {profile && introduction}
        <section className="live-lobby" id="canli-masalar" aria-labelledby="live-lobby-heading">
          <div className="live-filters" role="group" aria-label={t("liveLobbyFilter")}>
            {(["all", ...catalogue] as const).map(game => <motion.button whileTap={reduce?undefined:{scale:.97}} type="button" className="quiet-button" key={game}
              aria-pressed={filter === game} onClick={() => {setFilter(game);setTableLimit(8)}}>
              {game === 'all' ? <img src="/art/mark.svg" width="44" height="44" alt=""/> : <img src={workspaceGameArt[game]} width="72" height="51" alt=""/>}
              {t(game === "all" ? "allGames" : game)}
            </motion.button>)}
          </div>
          <div className="discovery-table-tools">
            <label className="discovery-select">{t('maxSeats')}<select value={capacity} onChange={event=>{setCapacity(event.currentTarget.value);setTableLimit(8)}}>
              <option value="all">{t('allGames')}</option>{capacities.map(value=><option key={value} value={value}>{value}</option>)}
            </select></label>
            <label className="discovery-select">{t('tableStatusFilter')}<select value={tableStatus} onChange={event=>{setTableStatus(event.currentTarget.value);setTableLimit(8)}}>
              <option value="all">{t('allGames')}</option>{(['waiting','ready','playing'] as const).map(value=><option key={value} value={value}>{t(`publicTable_${value}`)}</option>)}
            </select></label>
            <label className="checkbox-row"><input type="checkbox" checked={seatsOnly} onChange={event=>{setSeatsOnly(event.currentTarget.checked);setTableLimit(8)}}/>{t('availableSeatsOnly')}</label>
          </div>
          <div className="section-heading discovery-live-heading">
            <div className="section-title"><span className="table-live-dot" aria-hidden="true"/><h2 id="live-lobby-heading">{t('liveLobby')}</h2>
              {visibleTables && <span className="small-pill">{visibleTables.length}</span>}</div>
            <div className="discovery-view-tools">
              <select aria-label={t('tableSort')} value={sort} onChange={event=>setSort(event.currentTarget.value === 'occupancy' ? 'occupancy' : 'available')}>
                <option value="available">{t('sortAvailable')}</option><option value="occupancy">{t('sortOccupancy')}</option>
              </select>
              <div className="discovery-view-switch" role="group" aria-label={t('tableView')}>
                {(['grid','list'] as const).map(value=><button type="button" className="icon-button" key={value} aria-pressed={view===value}
                  aria-label={t(value==='grid'?'gridView':'listView')} onClick={()=>setView(value)}>{value==='grid'?<LayoutGrid size={18}/>:<List size={18}/>}</button>)}
              </div>
            </div>
          </div>
          {!tables ? <p className="muted live-lobby-loading">{t("liveLobbyUnavailable")}</p> : visibleTables?.length ? <>
            <motion.ul layout={!reduce} className={`live-tables discovery-tables ${view}`}>
              {visibleTables.slice(0,tableLimit).map(table => <motion.li layout={!reduce} initial={{opacity:0}} animate={{opacity:1}}
                transition={{duration:reduce?0:.18}} key={table.id} data-game={table.game}>
                <div className="live-table-identity">
                  <img className="live-game-art" src={workspaceGameArt[table.game]} alt="" width="150" height="110" loading="lazy"/>
                  <strong>{t(table.game)}</strong><small>{t(`publicTable_${table.status}`)}{table.beginner && ` · ${t("beginnerTable")}`}</small>
                  {table.hostName && <span className="live-host">{table.hostName}</span>}
                </div>
                <div className="live-table-counts"><span><UsersRound size={15} aria-hidden="true"/> {table.humans} / {table.capacity ?? table.humans + table.openSeats}</span>
                  <span>{t("publicOpenSeats", { count: table.openSeats })}</span></div>
                {table.status === "waiting" && table.openSeats > 0 &&
                  <button className="button primary" disabled={instantPending} onClick={() => joinPublic(table.id)}><Play size={14}/>{t("joinPublicTable")}</button>}
                {table.status === "waiting" && table.openSeats === 0 && <span className="room-full"><LockKeyhole size={14}/>{t("publicTableFull")}</span>}
                {table.status === "playing" && watchPlayers?.[table.id] && <Suspense fallback={null}><SpectatorPreview player={watchPlayers[table.id]}/></Suspense>}
              </motion.li>)}
            </motion.ul>
            {visibleTables.length>tableLimit && <button className="button secondary show-more-tables" onClick={()=>setTableLimit(value=>value+8)}>{t('moreTables')}</button>}
          </> : <div className="live-lobby-empty">
            {!profile && <img className="public-lobby-empty-art" src="/art/workspace-binoculars.webp" width="128" height="80" alt="" loading="lazy"/>}
            <strong>{t(listedTables?.length ? "liveLobbyFilterEmpty" : "liveLobbyEmpty")}</strong>
            <div className="actions">
              <button className="quiet-button" disabled={instantPending} onClick={() => instant()}>{t("quick")}</button>
              <button className="quiet-button" onClick={() => choose("practice")}>{t("tryBots")}</button>
            </div>
          </div>}
          <div className="discovery-table-actions actions">
            <button className="quiet-button" onClick={()=>choose('quick')}><SlidersHorizontal size={16}/>{t('gameSettings')}</button>
            <button className="quiet-button" onClick={join}><Hash size={16}/>{t('join')}</button>
            <button className="quiet-button" onClick={()=>choose('private')}><Plus size={17}/>{t('privateRoom')}</button>
          </div>
        </section>
      </div>
      <aside id="discovery-friends" className="discovery-social">
        <div className="discovery-social-intro"><h2><UsersRound size={23}/>{t('findFriends')}</h2>
          <p>{t('discoveryFriendsText')}</p>
          <img src="/art/workspace-binoculars.webp" width="110" height="85" alt="" loading="lazy"/>
        </div>
        <SearchField className="social-search" label={t('findFriends')} value={friendSearch}
          onChange={value=>{setFriendSearch(value);setFriendLimit(5)}}/>
        <div className="discovery-friend-filters">
          <button type="button" className="button secondary" aria-pressed={onlineOnly} onClick={()=>{setOnlineOnly(!onlineOnly);setFriendLimit(5)}}>
            <span className="table-live-dot" aria-hidden="true"/>{t('online')}
          </button>
          {(friendSearch || onlineOnly) && <button type="button" className="quiet-button" onClick={()=>{setFriendSearch('');setOnlineOnly(false);setFriendLimit(5)}}>{t('clearFriendFilters')}</button>}
        </div>
        {matchingFriends.length ? <ul>{matchingFriends.slice(0,friendLimit).map(friend=><li key={friend.id}>
          <Avatar animal={friend.avatar} appearance={friend.avatarStyle}/><span><strong>{friend.nickname}</strong>
            <small data-online={friend.connected}>{t(friend.connected?'online':'notOnline')}</small></span>
          <button className="icon-button" onClick={()=>openFriends(friend)} aria-label={t('openPlayerProfile',{name:friend.nickname})}><UserRound size={17}/></button>
        </li>)}</ul> : <div className="discovery-friends-empty">
          <img src="/art/workspace-friends.webp" width="128" height="74" alt="" loading="lazy"/>
          <p>{t(friends.length ? 'friendSearchEmpty' : 'emptyFriends')}</p>
        </div>}
        {matchingFriends.length>friendLimit && <button className="button secondary" onClick={()=>setFriendLimit(value=>value+5)}>{t('moreFriends')}</button>}
        <button className="button secondary discovery-open-friends" onClick={()=>openFriends()}><MessageCircle size={18}/>{t('friends')}</button>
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
        {!profile && <div className="catalog-filters">
          <Choices label={t('gameCategory')} options={gameCategories.filter(category =>
            category === 'allGames' || orderedGames.some(game => categoryByGame[game] === category))}
            value={gameCategory} optionLabel={category=>t(category)} onChange={setGameCategory}/>
          <SearchField label={t('gameSearch')} value={gameSearch} onChange={setGameSearch}/>
        </div>}
        {visibleGames.length === 0 && <div className="catalog-empty">
          <img src="/art/workspace-binoculars.webp" width="128" height="80" alt=""/>
          <p role="status">{t('gameSearchEmpty')}</p>
          <Button onClick={()=>{setGameCategory('allGames');setGameSearch('')}}>{t('clearGameFilters')}</Button>
        </div>}
        <div className="game-grid">
          {visibleGames.map((game) => (
            <article className={`game-card ${game}`} key={game}>
              <div className="game-media">
                <img src={workspaceGameArt[game]} alt="" width="208" height="112" loading="lazy" />
              </div>
              <div className="game-info">
                <div className="game-summary">
                  <h3>{t(game)} {favorites.includes(game)&&<Star size={15} aria-label={t('profileFavorites')}/>}</h3>
                  <span className="game-seats">
                    <UsersRound size={15} />
                    {t(`${game}Players`)}
                  </span>
                </div>
                {!profile && <small className="catalog-category">{t(categoryByGame[game])}</small>}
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
      <DailyTable key={profile?.id ?? 'guest'} profile={profile} play={play} playAny={() => instant()} playWithFriends={() => choose('private')}/>
    </main>
  );
}
