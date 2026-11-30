import { useEffect, useState, type CSSProperties } from "react";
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
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  languages,
  lobbyCanStart,
  seatCount,
  type Command,
  type GameId,
  type Language,
  type ModeId,
  type QueueOptions,
  type SessionView,
} from "@bimasa/shared";
import { roomInviteLink } from "./room-invite";
import { ReactionBubble } from './TableReactionBubble'
import { Avatar } from "./Avatar";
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
  onStart,
  busy,
}: {
  game: GameId;
  method: PlayMethod;
  language: Language;
  busy: boolean;
  onStart: (options: QueueOptions) => void;
}) {
  const { t } = useTranslation();
  const [mode, setMode] = useState<ModeId>(
    game === "renk" ? "duel" : "classic",
  );
  const [capacity, setCapacity] = useState(2);
  const [chat, setChat] = useState(method !== "practice");
  const [chatLanguage, setChatLanguage] = useState(language);
  const [length, setLength] = useState<"quick" | "standard">("quick");

  return (
    <form
      className="form-stack matchmaking-form"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        onStart({ game, mode, chat, language: chatLanguage, length, ...(game === "renk" && mode !== "teams" && { capacity }) });
      }}
    >
      <div className="matchmaking-game">
        <img src={`/art/${game}.svg`} width="112" height="70" alt="" />
        <strong>{t(game)}</strong>
      </div>
      <fieldset>
        <legend>{t("mode")}</legend>
        <div className="segmented mode-options visual-seating">
          {optionsByGame[game].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="room-mode"
                value={option}
                checked={mode === option && (game === "okey" || capacity === seatCount[option])}
                onChange={() => { setMode(option); setCapacity(seatCount[option]); }}
              />
              <span><SeatingPreview mode={option} />{t(option)}</span>
            </label>
          ))}
        </div>
        {game === "renk" && mode !== "teams" && <label className="matchmaking-language capacity-option">
          <UsersRound size={17} aria-hidden="true"/>
          <span>{t("maxSeats")}</span>
          <select value={capacity} onChange={event => {
            const count = Number(event.currentTarget.value);
            setCapacity(count);
            setMode(count === 2 ? "duel" : count === 3 ? "trio" : "classic");
          }}>{Array.from({ length: 9 }, (_, index) => <option key={index} value={index + 2}>{index + 2}</option>)}</select>
          <ChevronDown size={15} aria-hidden="true"/>
        </label>}
      </fieldset>
      <fieldset>
        <legend>{t("length")}</legend>
        <div className="segmented">
          {(["quick", "standard"] as const).map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="length"
                value={option}
                checked={length === option}
                onChange={() => setLength(option)}
              />
              <span>{option === "quick" ? <Layers3 size={17} aria-hidden="true" /> : <Trophy size={17} aria-hidden="true" />}{t(`${option}Match`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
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
      <button className="button primary full-width matchmaking-submit" disabled={busy}>
        {busy ? (
          <LoaderCircle size={18} className="spinner" />
        ) : (
          <ArrowRight size={18} />
        )}{" "}
        {t(
          method === "private"
            ? "privateRoom"
            : method === "practice"
              ? "practice"
              : "quick",
        )}
      </button>
    </form>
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

export function Queue({
  queue,
  cancel,
  transition,
  clockOffset,
  busy,
}: {
  queue: NonNullable<SessionView["queue"]>;
  cancel: () => void;
  transition: (method: "quick" | "private" | "practice" | "invite") => void;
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
      <section className="status-panel">
        <div className="queue-symbol">
          <Radio size={34} />
        </div>
        <h1>{t("waitingTitle")}</h1>
        <p>{t("waitingQueue")}</p>
        <p className="queue-time"><span>{t("elapsedSearch")}</span> <strong>{elapsed}</strong></p>
        <div className="actions centered">
          <span className="small-pill">{t(queue.game)}</span>
          <span className="small-pill">{t(queue.mode)}</span>
          <span className="small-pill">
            {t(queue.chat ? "chatEnabled" : "gameOnly")}
          </span>
        </div>
        <div className="actions centered queue-actions">
          <button className="button primary" disabled={busy} onClick={() => transition("practice")}>{t("practice")}</button>
          <button className="button secondary" disabled={busy} onClick={() => transition("quick")}>{t("changeQueue")}</button>
          <button className="button secondary" disabled={busy} onClick={() => transition("private")}>{t("privateRoom")}</button>
          <button className="button secondary" disabled={busy} onClick={() => transition("invite")}>{t("inviteFriendQueue")}</button>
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
  command: (value: Command) => void;
  busy: boolean;
  openPlayer?: (seat: NonNullable<SessionView["room"]>["players"][number]) => void;
  clockOffset?: number;
  embedded?: boolean;
  transition?: (method: "quick" | "practice" | "invite") => void;
}) {
  const { t } = useTranslation();
  const [copyState, setCopyState] = useState<"idle" | "success" | "failure">("idle");
  const [mySeat] = room.players.filter((player) => player.id === profile.id);
  const missing = Math.max(0, room.capacity - room.players.length);
  const isHost = room.host === profile.id;
  const waiting = room.status === "waiting";
  const seats = Array.from({ length: room.capacity }, (_, index) => room.players[index]);
  const split = Math.ceil(room.capacity / 2);
  const host = room.players.find(player => player.id === room.host);
  function seatRow(from: number, to: number) {
    return <ul className="lobby-seats" style={{ "--seat-columns": to - from } as CSSProperties}>
      {seats.slice(from, to).map((seat, index) => seat
        ? <li className="lobby-seat lobby-occupied" key={seat.id} data-lobby-seat={seat.id}>
          <Avatar animal={seat.avatar} size={44} square/>
          <ReactionBubble room={room} target={seat.id} clockOffset={clockOffset}/>
          {openPlayer && room.socialMoments?.targets.includes(seat.id) && <button type="button" className="lobby-player-action"
            aria-label={t("playerActions", { name: seat.nickname })} onClick={() => openPlayer(seat)}/>}
          <strong title={seat.nickname}>{seat.nickname}</strong>
          <small>{t(seat.bot ? "bot" : !seat.connected ? "notOnline" : seat.id === room.host ? "lobbyHost" : seat.ready ? "playerReady" : "online")}</small>
          {waiting && isHost && seat.bot && <button type="button" className="icon-button lobby-remove" title={t("removeLobbyBot", { name: seat.nickname })}
            aria-label={t("removeLobbyBot", { name: seat.nickname })} disabled={busy} onClick={() => command({ type: "room.bot.remove", bot: seat.id })}><X size={15}/></button>}
        </li>
        : <li className="lobby-seat lobby-empty" key={`open-${from + index}`}>
          <span className="seat-placeholder"><UserRound size={21} aria-hidden="true"/></span>
          <small>{t("openSeat")}</small>
        </li>)}
    </ul>;
  }
  async function copyCode() {
    if (!room.code) return;
    try {
      await navigator.clipboard.writeText(roomInviteLink(room.code, room.id));
      setCopyState("success");
    } catch {
      setCopyState("failure");
    }
  }
  const Container = embedded ? "div" : "main";
  return (
    <Container
      id={embedded ? undefined : "main"}
      className={embedded ? "embedded-waiting" : "site-main isolated"}
    >
      <section className="status-panel waiting-room">
        <p className="lobby-game">{t(room.game)} · {t("lobbyCapacity", { count: room.capacity })}</p>
        <h1>{t(room.status === "ready" ? "readyCheck" : "waitingTitle")}</h1>
        <p>{t(room.status === "ready" ? "waitingOthers" : room.code ? "privateWaiting" : "waitingQueue")}</p>
        {room.code && (
          <div className="room-code">
            <div>
              <span>{t("code")}</span>
              <strong>{room.code}</strong>
            </div>
            <button
              className="quiet-button"
              onClick={() => {
                void copyCode();
              }}
              title={t("copyInviteLink")}
              aria-label={t("copyInviteLink")}
            >
              {copyState === "success" ? <Check size={19} /> : <Copy size={19} />}
            </button>
          </div>
        )}
        {copyState !== "idle" && <p role="status">{t(copyState === "success" ? "inviteLinkCopied" : "inviteCopyFailed")}</p>}
        {copyState === "failure" && room.code && <label className="field">
          <span>{t("copyInviteLink")}</span>
          <input readOnly value={roomInviteLink(room.code, room.id)} onFocus={event => event.currentTarget.select()}/>
        </label>}
        <div className="lobby-table">
          {seatRow(0, split)}
          <p className="lobby-occupancy" role="status"><UsersRound size={19} aria-hidden="true"/>{t("lobbyOccupancy", { occupied: room.players.filter(seat => seat.connected).length, capacity: room.capacity })}</p>
          {seatRow(split, room.capacity)}
        </div>
        {room.chat && !room.practice && (isHost || room.challenges) && <label className="moment-challenge-setting">
          <input type="checkbox" checked={Boolean(room.challenges)} disabled={busy || !isHost}
            onChange={event => command({ type:"room.challenges", enabled:event.target.checked })}/>{t("challengeSetting")}
        </label>}
        {waiting && !isHost && host && <p className="muted">{t("lobbyController", { name: host.nickname })}</p>}
        <div className="actions centered">
          {room.status === "ready" && !mySeat?.ready && (
            <button
              className="button primary"
              disabled={busy}
              onClick={() => command({ type: "room.ready" })}
            >
              <Check size={18} />
              {t("ready")}
            </button>
          )}
          {waiting && isHost && <>
            <button className="button primary" disabled={busy || !lobbyCanStart(room)} onClick={() => command({ type: "room.start" })}>
              <Play size={17}/>{t("start")}
            </button>
            {!!missing && <>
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
        {room.matchmaking && waiting && transition && <details className="lobby-preferences">
          <summary>{t("lobbyOptions")}</summary>
          <div className="actions centered">
            <button className="quiet-button" disabled={busy} onClick={() => transition("quick")}>{t("changeQueue")}</button>
            <button className="quiet-button" disabled={busy} onClick={() => transition("practice")}>{t("practice")}</button>
            <button className="quiet-button" disabled={busy} onClick={() => transition("invite")}>{t("inviteFriendQueue")}</button>
          </div>
        </details>}
      </section>
    </Container>
  );
}
