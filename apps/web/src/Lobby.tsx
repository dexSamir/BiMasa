import {AnimatePresence, motion, useReducedMotion} from 'motion/react';
import {parseSavedOptions} from './quick-play'
import {serverConfiguration} from './api'
import { useEffect, useState } from "react";
import { buildRoomInvitationURL, copyRoomInvitation } from "./room-invite";
import {
  ArrowRight,
  Check,
  Copy,
  DoorOpen,
  Hash,
  ChevronDown,
  Gamepad2,
  Globe2,
  Layers3,
  Trophy,
  LoaderCircle,
  MessageCircle,
  Play,
  Radio,
  UserRound,
  UsersRound,
  Bot,
  UserRoundPlus,
  X,
  Settings2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  languages, defaultKelimeSettings, cizgiScoreTargets, defaultCizgiScoreTarget, type KelimeSettings,
  goygoyCardsNeeded, goygoyMaxPlayers,
  goygoyMinPlayers,
  lobbyCanStart,
  seatCount,
  type Command,
  type GameId,
  type Language,
  type ModeId,
  type QueueOptions,
  type SessionView,
} from "@bimasa/shared";
import { ReactionBubble } from './TableReactionBubble'
import { Dialog } from "./Dialog";
import { Avatar } from "./Avatar";
import { workspaceGameArt } from "./workspace-art";
import type { PlayMethod } from "./Landing";
import "./matchmaking.css";

export const languageNames: Record<Language, string> = {
  tr: "Türkçe",
  az: "Azərbaycanca",
  en: "English",
};

const optionsByGame: Record<GameId, ModeId[]> = {
  renk: ["duel", "trio", "classic", "teams"],
  okey: ["classic", "teams"],
  goygoy: ["trio"],
  cizgi:["trio","classic"],
  kelime:["duel", "trio", "classic"],
};

const seating: Record<ModeId, readonly [number, number][]> = {
  duel: [[32, 8], [32, 40]],
  trio: [[32, 8], [12, 34], [52, 34]],
  classic: [[32, 7], [55, 24], [32, 41], [9, 24]],
  teams: [[32, 7], [55, 24], [32, 41], [9, 24]],
};

function SeatingPreview({ mode }: { mode: ModeId }) {
  return <svg className="seating-preview" viewBox="0 0 64 48" aria-hidden="true">
    <rect x="16" y="13" width="32" height="22" rx="10" className="seating-table" />
    <rect x="28" y="20" width="6" height="9" rx="1" transform="rotate(-16 31 24)" className="seating-card" />
    <rect x="33" y="20" width="6" height="9" rx="1" transform="rotate(16 36 24)" className="seating-card" />
    {seating[mode].map(([x, y], index) => <g
      key={index}
      transform={`translate(${x} ${y})`}
      className={mode === "teams" && index % 2 ? "seating-other-team" : "seating-player"}
    >
      <circle r="6.5" />
      <path d="M-3.6 3a3.7 3.1 0 0 1 7.2 0M0-2.7h.01" />
    </g>)}
  </svg>;
}

export function GameSetup({
  game,
  method,
  language,
  defaults: initialDefaults,
  goygoyDeckSize,
  onStart,
  busy,
  submitLabel,
}: {
  submitLabel?:string;
  game: GameId;
  method: PlayMethod;
  language: Language;
  defaults?: QueueOptions;
  goygoyDeckSize?: number | null;
  busy: boolean;
  onStart: (options: QueueOptions) => void;
}) {
  const { t } = useTranslation();
  const draftKey=submitLabel==='applyRoomSettings'?null:`bimasa.setupDraft.${method}.${game}${initialDefaults?.beginner?'.beginner':''}`
  const [defaults]=useState(()=>{try{return draftKey&&parseSavedOptions(sessionStorage.getItem(draftKey)??'null',game)||initialDefaults}catch{return initialDefaults}})
  const [mode, setMode] = useState<ModeId>(
    defaults?.mode ?? (game === "renk" || game === "kelime" ? "duel" : game === "goygoy" ? "trio" : "classic"),
  );
  const [capacity, setCapacity] = useState(defaults?.capacity ?? seatCount[mode]);
  const reduceMotion=useReducedMotion();
  const [advanced,setAdvanced]=useState(false);
  const [stacking,setStacking]=useState(defaults?.stacking !== false);
  const [circularSequences,setCircularSequences]=useState(defaults?.circularSequences !== false);
  const [sevenZero,setSevenZero]=useState(defaults?.sevenZero===true);
  const [chat, setChat] = useState(defaults?.chat ?? method !== "practice");
  const [chatLanguage, setChatLanguage] = useState(defaults?.language ?? language);
  const [beginner, setBeginner] = useState(defaults?.beginner === true);
  const cizgi=game==='cizgi';
  const [cizgiPace,setCizgiPace]=useState<NonNullable<QueueOptions['cizgiPace']>>(defaults?.cizgiPace??'normal');
  const [cizgiMode,setCizgiMode]=useState<NonNullable<QueueOptions['cizgiMode']>>(method==='practice'?'chain':defaults?.cizgiMode??'chain');
  const [cizgiTarget,setCizgiTarget]=useState(defaults?.cizgiTarget??defaultCizgiScoreTarget);
  const goygoy = game === "goygoy";
  const [goygoyMode,setGoygoyMode]=useState<'cards'|'writing'>(defaults?.goygoyMode??'cards');
  const kelime = game === "kelime";
  const [wordSettings,setWordSettings] = useState<KelimeSettings>(defaults?.kelime ?? defaultKelimeSettings);
  const [length, setLength] = useState<NonNullable<QueueOptions["length"]>>(defaults?.length ?? (goygoy ? "standard" : "quick"));
  const lengths = goygoy ? ["quick", "standard", "extended"] as const : ["quick", "standard"] as const;

  const fits = (seats: number, rounds: typeof length) => !goygoy || goygoyMode==='writing' || goygoyDeckSize == null || goygoyDeckSize >= goygoyCardsNeeded(seats, rounds);
  const [partyEnabled,setPartyEnabled] = useState<boolean | null>(null);
  useEffect(() => { let active=true; void serverConfiguration().then(config => {if(active)setPartyEnabled(config.features?.kelimeParty===true)}).catch(()=>{}); return()=>{active=false}; },[]);
  const partyUnavailable = game==='kelime' && wordSettings.mode==='party' && partyEnabled!==true;
  const unavailable = !fits(capacity, length) || partyUnavailable;

  const setupOptions:QueueOptions={ game, mode, chat, ...(cizgi&&{cizgiPace,cizgiMode:method==='practice'?'chain':cizgiMode,...(method!=='practice'&&cizgiMode==='score'&&{cizgiTarget})}), ...(goygoy&&{goygoyMode}), ...(game==='renk' && {sevenZero,stacking}), ...(game==='okey' && {circularSequences}), language: chatLanguage, length, beginner:!cizgi && !goygoy && !kelime && beginner, ...(kelime && {kelime:wordSettings}),
          ...((cizgi || goygoy || kelime || game === "renk" && mode !== "teams") && { capacity }) }
  const storedDraft=JSON.stringify(setupOptions)
  useEffect(()=>{if(!draftKey)return;try{sessionStorage.setItem(draftKey,storedDraft)}catch{/* The current form remains usable when browser storage is unavailable. */}},[draftKey,storedDraft])

  return (
    <motion.form initial={{opacity:0}} animate={{opacity:1}} transition={{duration:reduceMotion ? 0 : .16}}
      className="form-stack matchmaking-form game-launch"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        if (busy || unavailable) return;
        onStart(setupOptions);
      }}
    >
      <div className={`launch-preview launch-${game}`}>
        <div><small>{t('launchEyebrow')}</small><h2>{t(game)}</h2><p>{t(`launch_${game}`)}</p></div>
        <motion.img key={game} initial={{opacity:0,scale:reduceMotion?1:.94}} animate={{opacity:1,scale:1}} src={workspaceGameArt[game]} width="140" height="92" alt="" />
        <div className="launch-seats" aria-label={t('launchSeats',{count:capacity})}>
          <AnimatePresence initial={false}>{Array.from({length:capacity},(_,seat)=><motion.span key={seat} initial={{opacity:0,scale:reduceMotion?1:.6}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:reduceMotion?0:.16}}><UserRound size={16}/></motion.span>)}</AnimatePresence>
          <small>{t('launchSeats',{count:capacity})}{mode==='teams'?' · 2v2':''}</small>
        </div>
      </div>
      <fieldset>
        <legend>{t("mode")}</legend>
        {!cizgi && !goygoy && !kelime && <div className="segmented mode-options visual-seating">
          {optionsByGame[game].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="room-mode"
                value={option}
                checked={mode === option && (game === "okey" || capacity === seatCount[option])}
                onChange={() => { setMode(option); setCapacity(seatCount[option]); }}
              />
              <span className="launch-mode"><SeatingPreview mode={option} />{t(option)}{mode===option && <motion.i className="launch-mode-indicator" layoutId="launch-mode-indicator" transition={{duration:reduceMotion?0:.16}}/>}</span>
            </label>
          ))}
        </div>}
        {(cizgi || goygoy || kelime) && <div className="segmented seat-options" aria-label={t("maxSeats")}>
          {Array.from({length:cizgi?8:kelime ? (wordSettings.mode==='party'?8:9) : goygoyMaxPlayers - goygoyMinPlayers + 1}, (_, index) => {
            const count = index + (kelime ? wordSettings.mode==='party'?3:2 : goygoyMinPlayers);
            return <label key={count}><input type="radio" name="goygoy-seats" value={count} checked={capacity === count}
              disabled={!fits(count, 'quick')} onChange={() => {
                setCapacity(count);
                if (kelime) setMode(count === 2 ? "duel" : count === 3 ? "trio" : "classic");
                if (!fits(count, length)) setLength('quick');
              }}/><span>{count}</span></label>;
          })}
        </div>}
        {game === "renk" && mode !== "teams" && <label className="matchmaking-language capacity-option">
          <UsersRound size={17} aria-hidden="true"/>
          <span>{t("maxSeats")}</span>
          <select value={capacity} onChange={event => {
            const count = Number(event.currentTarget.value);
            setCapacity(count);
            setMode(count === 2 ? "duel" : count === 3 ? "trio" : "classic");
          }}>{Array.from({length:9}, (_, index) => <option key={index + 2} value={index + 2}>{index + 2}</option>)}</select>
          <ChevronDown size={15} aria-hidden="true"/>
        </label>}
        </fieldset>
      {cizgi&&method!=='practice'&&<fieldset>
        <legend>{t('cizgiMode')}</legend>
        <div className="segmented">{(['chain','score'] as const).map(value=><label key={value}>
          <input type="radio" name="cizgi-mode" checked={cizgiMode===value} onChange={()=>setCizgiMode(value)}/><span>{t(`cizgiMode_${value}`)}</span>
        </label>)}</div>
        {cizgiMode==='score'&&<label className="field"><span>{t('cizgiTarget')}</span><select value={cizgiTarget} onChange={event=>{
          const target=cizgiScoreTargets.find(value=>String(value)===event.currentTarget.value);
          if(target)setCizgiTarget(target);
        }}>{cizgiScoreTargets.map(value=><option key={value} value={value}>{value}</option>)}</select></label>}
      </fieldset>}
      {cizgi&&<fieldset><legend>{t('cizgiPace')}</legend><div className="segmented">{(['quick','normal','relaxed'] as const).map(pace=><label key={pace}><input type="radio" name="pace" checked={cizgiPace===pace} onChange={()=>setCizgiPace(pace)}/><span>{t(`cizgiPace_${pace}`)}</span></label>)}</div><p className="muted">{t('cizgiPlayers')}</p></fieldset>}
      {goygoy&&<fieldset><legend>{t('kelimeMode')}</legend><div className="segmented">{(['cards','writing'] as const).map(value=><label key={value}><input type="radio" name="goygoy-mode" checked={goygoyMode===value} onChange={()=>setGoygoyMode(value)}/><span>{t(`goygoyMode_${value}`)}</span></label>)}</div></fieldset>}
      {kelime && <fieldset><legend>{t('kelimeMode')}</legend><div className="segmented">{(['classic','party'] as const).map(wordMode=><label key={wordMode}><input type="radio" name="kelime-mode" disabled={wordMode==='party' && partyEnabled!==true} checked={(wordSettings.mode??'classic')===wordMode} onChange={()=>{setWordSettings({...wordSettings,mode:wordMode,...(wordMode==='party'?{lives:2}:{})});if(wordMode==='party' && capacity<3){setCapacity(3);setMode('trio');}}}/><span>{t(`kelimeMode_${wordMode}`)}</span></label>)}</div>{wordSettings.mode==='party' && <p className="muted">{t('kelimePartyRules')}</p>}</fieldset>}
      {!cizgi && !kelime && <fieldset>
        <legend>{t("length")}</legend>
        <div className="segmented">
          {lengths.map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="length"
                value={option}
                disabled={!fits(capacity, option)}
                checked={length === option}
                onChange={() => setLength(option)}
              />
              <span>{option === "quick" ? <Layers3 size={17} aria-hidden="true" /> : <Trophy size={17} aria-hidden="true" />}{t(goygoy ? `goygoyLength_${option}` : `${option}Match`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      }
      <button type="button" className="quiet-button launch-advanced-toggle" aria-expanded={advanced} aria-controls="launch-advanced" onClick={()=>setAdvanced(!advanced)}><Settings2 size={17}/>{t('launchSettings')}<ChevronDown size={16}/></button>
      <AnimatePresence initial={false}>{advanced && <motion.div id="launch-advanced" className="launch-advanced form-stack" initial={{opacity:0,y:reduceMotion?0:-4}} animate={{opacity:1,y:0}} exit={{opacity:0}} transition={{duration:reduceMotion?0:.16}}>
      {kelime && <><p className="muted" role="status">{partyEnabled===null ? t('loading') : !partyEnabled ? t('partyReleaseGate') : ''}</p><fieldset><legend>{t("kelimeLives")}</legend><div className="segmented seat-options">{[1,2,3,4,5].map(lives => <label key={lives}><input type="radio" name="kelime-lives" checked={wordSettings.lives === lives} onChange={() => setWordSettings({...wordSettings,lives})}/><span>{lives} ♥</span></label>)}</div></fieldset>
        {wordSettings.mode!=='party' && <fieldset><legend>{t("kelimeTime")}</legend><div className="segmented seat-options">{([5,10,15,20,30] as const).map(turnSeconds => <label key={turnSeconds}><input type="radio" name="kelime-time" checked={wordSettings.turnSeconds === turnSeconds} onChange={() => setWordSettings({...wordSettings,turnSeconds})}/><span>{turnSeconds} s</span></label>)}</div></fieldset>}
        <fieldset><legend>{t("kelimeDifficulty")}</legend><div className="segmented">{(["easy","medium","hard","mixed"] as const).map(difficulty => <label key={difficulty}><input type="radio" name="kelime-difficulty" checked={wordSettings.difficulty === difficulty} onChange={() => setWordSettings({...wordSettings,difficulty})}/><span>{t(`kelime_${difficulty}`)}</span></label>)}</div></fieldset></>}
      {!cizgi && !goygoy && !kelime && <label className="checkbox-row beginner-option">
        <input type="checkbox" checked={beginner} onChange={event => setBeginner(event.currentTarget.checked)}/>
        <span><strong>{t("beginnerTable")}</strong><small>{t("beginnerDescription")}</small></span>
      </label>}
      {game === "okey" && <p className="muted">{t(length === "standard" ? "okeyStandardScoring" : "okeyQuickScoring")}</p>}
      {method !== "practice" && (
        <>
          <fieldset>
            <legend>{t("tableMode")}</legend>
            <div className="segmented">
              <label>
                <input
                  type="radio"
                  name="chat"
                  checked={chat}
                  onChange={() => setChat(true)}
                />
                <span>
                  <MessageCircle size={17} aria-hidden="true" />
                  {t("chatEnabled")}
                </span>
              </label>
              <label>
                <input
                  type="radio"
                  name="chat"
                  checked={!chat}
                  onChange={() => setChat(false)}
                />
                <span><Gamepad2 size={17} aria-hidden="true" />{t("gameOnly")}</span>
              </label>
            </div>
          </fieldset>
          {chat && (
            <label className="matchmaking-language">
              <Globe2 size={17} aria-hidden="true" />
              <span>{t("chatLanguage")}</span>
              <select
                value={chatLanguage}
                onChange={(event) => {
                  const next = languages.find(
                    (candidate) => candidate === event.currentTarget.value,
                  );
                  if (next) setChatLanguage(next);
                }}
              >
                {languages.map((option) => (
                  <option key={option} value={option}>
                    {languageNames[option]}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} aria-hidden="true" />
            </label>
          )}
        </>
      )}
      {game==='renk' && <label className="checkbox-row house-rule-option"><input type="checkbox" checked={sevenZero} onChange={event=>setSevenZero(event.currentTarget.checked)}/><span><strong>{t('sevenZeroLabel')}</strong><small className="muted">{t('sevenZeroDescription')}</small></span></label>}
      {game==='renk' && <label className="checkbox-row house-rule-option"><input type="checkbox" checked={stacking} onChange={event=>setStacking(event.currentTarget.checked)}/><span><strong>{t('stackingLabel')}</strong><small>{t('stackingDescription')}</small></span></label>}
      {game==='okey' && <label className="checkbox-row house-rule-option"><input type="checkbox" checked={circularSequences} onChange={event=>setCircularSequences(event.currentTarget.checked)}/><span><strong>{t('circularLabel')}</strong><small>{t('circularDescription')}</small></span></label>}
      </motion.div>}</AnimatePresence>
      <div className="launch-ready" role="status"><Check size={16}/>{busy ? t('tablePreparing') : t('launchReady')}</div>
      {unavailable && <p className="muted" role="status">{t(partyUnavailable ? partyEnabled===null ? "loading" : "partyReleaseGate" : "goygoy_deck")}</p>}
      <button className="button primary full-width matchmaking-submit" disabled={busy || unavailable}>
        {busy ? (
          <LoaderCircle size={18} className="spinner" />
        ) : (
          <ArrowRight size={18} />
        )}{" "}
        {t(
          submitLabel ?? (method === "private"
            ? "privateRoom"
            : method === "practice"
              ? "practice"
              : "quick"),
        )}
      </button>
    </motion.form>
  );
}

export function JoinForm({
  onJoin,
  busy,
  initialCode,
}: {
  onJoin: (code: string) => void;
  initialCode?: string;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const [code, setCode] = useState(initialCode ?? "");
  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        onJoin(code.trim().toUpperCase());
      }}
    >
      <label className="field">
        <span>{t("code")}</span>
        <input
          autoComplete="off"
          autoCapitalize="characters"
          value={code}
          onChange={(event) => setCode(event.target.value.toUpperCase())}
          maxLength={6}
          minLength={6}
          pattern="[A-Z2-9]{6}"
          required
        />
      </label>
      <button
        className="button primary full-width"
        disabled={busy || !code.trim()}
      >
        <Hash size={19} />
        {t("join")}
      </button>
    </form>
  );
}

function PracticeOffer({ since, clockOffset, busy, start, standard }: {
  since?: number; clockOffset: number; busy: boolean; start: (keepSearching: boolean) => void; standard?: () => void;
}) {
  const { t } = useTranslation();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [keepSearching, setKeepSearching] = useState(false);
  useEffect(() => {
    if (since === undefined) return;
    const timer = window.setTimeout(() => setReady(true), Math.max(0, since + 25_000 - Date.now() - clockOffset));
    return () => window.clearTimeout(timer);
  }, [since, clockOffset]);
  if (!ready || dismissed || since === undefined) return null;
  return <div className="practice-offer">
    <div role="status"><strong>{t("practiceOffer")}</strong><p>{t("practiceOfferText")}</p></div>
    <label className="checkbox-row"><input type="checkbox" checked={keepSearching}
      onChange={event => setKeepSearching(event.currentTarget.checked)}/>{t("keepSearching")}</label>
    <div className="actions centered">
      <button className="button primary" disabled={busy} onClick={() => start(keepSearching)}>{t("startPractice")}</button>
      {standard && <button className="button secondary" disabled={busy} onClick={standard}>{t("beginnerStandardFallback")}</button>}
      <button className="quiet-button" disabled={busy} onClick={() => setDismissed(true)}>{t("keepWaiting")}</button>
    </div>
  </div>;
}

export function Queue({
  queue,
  cancel,
  practice,
  standard,
  transition,
  clockOffset,
  busy,
}: {
  queue: NonNullable<SessionView["queue"]>;
  cancel: () => void;
  practice: (keepSearching: boolean) => void;
  standard: () => void;
  transition: (method: "quick" | "practice") => void;
  clockOffset: number;
  busy: boolean;
}) {
  const { t } = useTranslation();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);
  const seconds = Math.max(0, Math.floor((now + clockOffset - queue.since) / 1000));
  const elapsed = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <main id="main" className="site-main isolated">
      <section className="status-panel matchmaking-queue">
        <div className="lobby-introduction">
          <img src={workspaceGameArt[queue.game]} width="132" height="90" alt=""/>
          <div><p className="lobby-game"><Radio size={16} aria-hidden="true"/>{t(queue.game)}</p><h1>{t("waitingTitle")}</h1></div>
        </div>
        <p>{t("waitingQueue")}</p>
        <p className="queue-time"><span>{t("elapsedSearch")}</span> <strong>{elapsed}</strong></p>
        <div className="actions centered">
          <span className="small-pill">{t(queue.game)}</span>
          <span className="small-pill">{t(queue.game==='cizgi'?`cizgiMode_${queue.cizgiMode??'chain'}`:queue.mode)}</span>
          {queue.beginner && <span className="small-pill">{t("beginnerTable")}</span>}
          <span className="small-pill">
            {t(queue.chat ? "chatEnabled" : "gameOnly")}
          </span>
        </div>
        <PracticeOffer key={queue.since} since={queue.since} clockOffset={clockOffset} busy={busy} start={practice} standard={queue.beginner ? standard : undefined}/>
        <div className="actions centered queue-actions">
          <button className="button secondary" disabled={busy} onClick={() => transition("quick")}>{t("changeQueue")}</button>
          <button className="quiet-button" disabled={busy} onClick={cancel}>
          {t("cancel")}
        </button></div>
      </section>
    </main>
  );
}

export function WaitingRoom({
  room,
  profile,
  command,
  busy,
  embedded = false,
  transition,
  openPlayer,
  clockOffset = 0,
}: {
  room: NonNullable<SessionView["room"]>;
  profile: SessionView["profile"];
  command: (value: Command) => Promise<boolean>;
  busy: boolean;
  openPlayer?: (seat: NonNullable<SessionView["room"]>["players"][number], anchor: HTMLElement) => void;
  clockOffset?: number;
  embedded?: boolean;
  transition?: (method: "quick" | "practice") => void;
}) {
  const { t } = useTranslation();
  const [editing,setEditing]=useState<typeof room|null>(null);
  const [settingsError,setSettingsError]=useState(false);
  const [copyState, setCopyState] = useState<'copied' | 'fallback'>()
  const inviteLink = room.code ? buildRoomInvitationURL(window.location.origin, room.code, room.id, Boolean(room.directChallenge)) : undefined
  useEffect(() => {
    if (copyState !== 'copied') return
    const timer = setTimeout(() => setCopyState(undefined), 2200)
    return () => clearTimeout(timer)
  }, [copyState])
  const [mySeat] = room.players.filter((player) => player.id === profile.id);
  const missing = Math.max(0, room.capacity - room.players.length);
  const isHost = room.host === profile.id;
  const waiting = room.status === "waiting";
  const seats = Array.from({ length: room.capacity }, (_, index) => room.players[index]);
  const host = room.players.find(player => player.id === room.host);
  function lobbySeats() {
    return <ul className="lobby-seats">
      {seats.map((seat, index) => seat
        ? <li className="lobby-seat lobby-occupied" key={seat.id} data-lobby-seat={seat.id}>
          <span data-speech-seat={seat.id}><Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={44}/></span>
          <ReactionBubble room={room} target={seat.id} clockOffset={clockOffset}/>
          {openPlayer && seat.id !== profile.id && <button type="button" className="lobby-player-action" aria-haspopup="dialog"
            aria-label={t("playerActions", { name: seat.nickname })} onClick={event => openPlayer(seat, event.currentTarget)}/>}
          <strong title={seat.nickname}>{seat.nickname}</strong>
          <small data-ready={seat.ready || undefined} data-host={seat.id === room.host || undefined}>{t(seat.bot ? "bot" : !seat.connected ? "notOnline" : seat.id === room.host ? "lobbyHost" : seat.ready ? "playerReady" : "online")}</small>
          {waiting && isHost && seat.bot && <button type="button" className="icon-button lobby-remove" title={t("removeLobbyBot", { name: seat.nickname })}
            aria-label={t("removeLobbyBot", { name: seat.nickname })} disabled={busy} onClick={() => command({ type: "room.bot.remove", bot: seat.id })}><X size={15}/></button>}
        </li>
        : <li className="lobby-seat lobby-empty" key={`open-${index}`}>
          <span className="seat-placeholder"><UserRound size={21} aria-hidden="true"/></span>
          <strong>{t("openSeat")}</strong><small aria-hidden="true">&nbsp;</small>
        </li>)}
    </ul>;
  }
  const Container = embedded ? "div" : "main";
  return (
    <Container
      id={embedded ? undefined : "main"}
      className={embedded ? "embedded-waiting" : "site-main isolated"}
    >
      <section className="status-panel waiting-room">
        <p className="muted lobby-settings-summary" role="status" aria-label={t('roomSettingsSummary')}>
          {room.game==='kelime' ? <>{room.kelime?.lives ?? defaultKelimeSettings.lives} ♥ · {room.kelime?.turnSeconds ?? defaultKelimeSettings.turnSeconds} s · {t(`kelime_${room.kelime?.difficulty ?? 'mixed'}`)}</>
            : t(room.game==='goygoy'?`goygoyLength_${room.length??'standard'}`:`${room.length??'quick'}Match`)}
          {room.game==='renk' && ` · ${t(room.stacking ? 'stackingLabel' : 'stackingOff')}`}
          {room.game==='okey' && ` · ${t(room.circularSequences ? 'circularLabel' : 'circularTraditional')}`}
          {room.sevenZero && ` · ${t('sevenZeroLabel')}`}
          {room.game==='cizgi' && ` · ${t(`cizgiMode_${room.cizgiMode??'chain'}`)}`}
          {room.cizgiMode==='score' && ` · ${t('cizgiTargetCount',{count:room.cizgiTarget??defaultCizgiScoreTarget})}`}
        </p>
        <div className="lobby-introduction">
          <img src={workspaceGameArt[room.game]} width="132" height="90" alt=""/>
          <div><p className="lobby-game">{t(room.game)} · {t("lobbyCapacity", { count: room.capacity })}{room.beginner && ` · ${t("beginnerTable")}`}</p>
            <h1>{t(room.status === "ready" ? "readyCheck" : "waitingTitle")}</h1></div>
        </div>
        <p>{t(room.status === "ready" ? "waitingOthers" : room.directChallenge ? "challengeWaiting" : room.code ? "privateWaiting" : "waitingQueue")}</p>
        <div className="lobby-table">
          <p className="lobby-occupancy" role="status"><UsersRound size={19} aria-hidden="true"/>{t("lobbyOccupancy", { occupied: room.players.filter(seat => seat.connected).length, capacity: room.capacity })}</p>
          {lobbySeats()}
          <progress className="lobby-progress" aria-hidden="true" max={room.capacity} value={room.players.filter(seat => seat.connected).length}/>
        </div>
        {room.code && inviteLink && <div className="room-invitation">
          <div className="room-code"><span>{t("code")}</span><strong>{room.code}</strong><button type="button" className="icon-button" aria-label={t("copyRoomLink")} title={t("copyRoomLink")} onClick={async () => setCopyState(await copyRoomInvitation(inviteLink) ? 'copied' : 'fallback')}><Copy size={18}/></button></div>
          {copyState === 'copied' && <small role="status">{t("roomLinkCopied")}</small>}
          {copyState === 'fallback' && <label className="field"><span>{t("copyRoomLink")}</span><input readOnly value={inviteLink} onFocus={event => event.currentTarget.select()}/></label>}
        </div>}
        {room.chat && !room.practice && (isHost || room.challenges) && <label className="moment-challenge-setting">
          <input type="checkbox" checked={Boolean(room.challenges)} disabled={busy || !isHost}
            onChange={event => command({ type:"room.challenges", enabled:event.target.checked })}/>
          <span className="lobby-switch" aria-hidden="true"/><span>{t("challengeSetting")}</span>
        </label>}
        {waiting && !isHost && host && <p className="muted">{t("lobbyController", { name: host.nickname })}</p>}
        {room.goygoyUnavailable && <p className="muted" role="status">{t("goygoy_deck")}</p>}
        <div className="actions centered">
          {room.status === "ready" && (
            <button
              className="button primary"
              disabled={busy || !mySeat?.ready && room.goygoyUnavailable}
              onClick={() => command({ type: "room.ready", ready: !mySeat?.ready })}
            >
              <Check size={18} />
              {t(mySeat?.ready ? "cancelReady" : "ready")}
            </button>
          )}
          {waiting && isHost && <>
            <button className="icon-button" type="button" aria-label={t('roomSettings')} title={t('roomSettings')} disabled={busy} onClick={()=>{setSettingsError(false);setEditing({...room});}}><Settings2 size={19}/></button>
            <button className="button primary" disabled={busy || room.goygoyUnavailable || !lobbyCanStart(room)} onClick={() => command({ type: "room.start" })}>
              <Play size={17}/>{t("start")}
            </button>
            {!!missing && room.cizgiMode!=='score' && <>
              <button className="button secondary" disabled={busy} onClick={() => command({ type: "room.bot.add" })}><Bot size={17}/>{t("addLobbyBot")}</button>
              {missing > 1 && <button className="quiet-button" disabled={busy} onClick={() => command({ type: "room.bot.fill" })}><UserRoundPlus size={17}/>{t("fillLobbyBots")}</button>}
            </>}
          </>}
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => command({ type: "room.leave" })}
          >
            <DoorOpen size={18} />
            {t("leave")}
          </button>
        </div>
        {room.matchmaking && waiting && <PracticeOffer key={room.searchSince} since={room.searchSince}
          clockOffset={clockOffset} busy={busy} start={keepSearching => command({type:"queue.practice", keepSearching})}
          standard={room.beginner ? () => command({type:"queue.standard"}) : undefined}/>}
        {room.matchmaking && waiting && transition && <details className="lobby-preferences">
          <summary>{t("lobbyOptions")}</summary>
          <div className="actions centered">
            <button className="quiet-button" disabled={busy} onClick={() => transition("quick")}>{t("changeQueue")}</button>
            <button className="quiet-button" disabled={busy} onClick={() => transition("practice")}>{t("practice")}</button>
          </div>
        </details>}
        {editing && waiting && isHost && <Dialog title={t('roomSettings')} onClose={()=>setEditing(null)}>
        <GameSetup key={`${editing.id}:${editing.settingsRevision??0}`} game={room.game} method="private" language={room.language} defaults={editing} submitLabel="applyRoomSettings" busy={busy} onStart={options=>{
          void command({type:'room.settings',roomId:editing.id,revision:editing.settingsRevision??0,options}).then(ok=>{if(ok)setEditing(null);else setSettingsError(true);});
        }}/>
        {settingsError && <p role="alert" className="form-error">{t('settingsNotSaved')}</p>}
      </Dialog>}
    </section>
    </Container>
  );
}
