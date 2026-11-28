import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  DoorOpen,
  Hash,
  LoaderCircle,
  MessageCircle,
  Play,
  Radio,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  languages,
  type Command,
  type GameId,
  type Language,
  type ModeId,
  type QueueOptions,
  type SessionView,
} from "@bimasa/shared";
import { Avatar } from "./Avatar";
import type { PlayMethod } from "./Landing";

export const languageNames: Record<Language, string> = {
  tr: "Türkçe",
  az: "Azərbaycanca",
  en: "English",
};

const optionsByGame: Record<GameId, ModeId[]> = {
  renk: ["duel", "trio", "classic", "teams"],
  okey: ["classic", "teams"],
};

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
  const [chat, setChat] = useState(method !== "practice");
  const [chatLanguage, setChatLanguage] = useState(language);
  const [length, setLength] = useState<"quick" | "standard">("quick");

  return (
    <form
      className="form-stack"
      onSubmit={(event) => {
        event.preventDefault();
        onStart({ game, mode, chat, language: chatLanguage, length });
      }}
    >
      <div className="setup-summary">
        <img src={`/art/${game}.svg`} width="112" height="70" alt="" />
        <div>
          <strong>{t(game)}</strong>
          <span>{t(`${game}Desc`)}</span>
        </div>
      </div>
      <fieldset>
        <legend>{t("mode")}</legend>
        <div className="segmented mode-options">
          {optionsByGame[game].map((option) => (
            <label key={option}>
              <input
                type="radio"
                name="room-mode"
                value={option}
                checked={mode === option}
                onChange={() => setMode(option)}
              />
              <span>{t(option)}</span>
            </label>
          ))}
        </div>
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
              <span>{t(`${option}Match`)}</span>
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
                  <MessageCircle size={16} />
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
                <span>{t("gameOnly")}</span>
              </label>
            </div>
          </fieldset>
          {chat && (
            <label className="field">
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
            </label>
          )}
        </>
      )}
      <button className="button primary full-width" disabled={busy}>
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
}: {
  room: NonNullable<SessionView["room"]>;
  profile: SessionView["profile"];
  command: (value: Command) => void;
  busy: boolean;
  embedded?: boolean;
}) {
  const { t } = useTranslation();
  const [copyState, setCopyState] = useState<"idle" | "success" | "failure">("idle");
  const [mySeat] = room.players.filter((player) => player.id === profile.id);
  const missing = Math.max(0, room.capacity - room.players.length);
  async function copyCode() {
    if (!room.code) return;
    try {
      const link = new URL("/", window.location.origin);
      link.searchParams.set("join", room.code);
      await navigator.clipboard.writeText(link.href);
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
        <div className="section-icon waiting-icon">
          <UsersRound size={28} />
        </div>
        <h1>{t(room.status === "ready" ? "readyCheck" : "waitingTitle")}</h1>
        <p>
          {t(
            room.status === "waiting" && room.code
              ? "privateWaiting"
              : "waitingOthers",
          )}
        </p>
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
        <ul className="seats">
          {room.players.map((player) => (
            <li className="seat" key={player.id}>
              <Avatar animal={player.avatar} />
              <span className="seat-name">
                <strong>{player.nickname}</strong>
                <small>
                  {t(
                    player.bot
                      ? "bot"
                      : player.ready
                        ? "playerReady"
                        : player.connected
                          ? "playerWaiting"
                          : "notOnline",
                  )}
                </small>
              </span>
              {player.ready && <Check size={18} />}
            </li>
          ))}
          {Array.from({ length: missing }, (_, index) => (
            <li className="seat empty-seat" key={index}>
              <span className="seat-placeholder">
                <UserRound size={20} />
              </span>
              <span>{t("openSeat")}</span>
            </li>
          ))}
        </ul>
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
          {room.status === "waiting" &&
            room.host === profile.id &&
            missing === 0 && (
              <button
                className="button primary"
                disabled={busy}
                onClick={() => command({ type: "room.start" })}
              >
                <Play size={17} />
                {t("start")}
              </button>
            )}
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => command({ type: "room.leave" })}
          >
            <DoorOpen size={18} />
            {t("leave")}
          </button>
        </div>
      </section>
    </Container>
  );
}
