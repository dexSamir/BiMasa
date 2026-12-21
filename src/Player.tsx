import { useId, useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { UserPlus, UserCheck, X } from "lucide-react";
import { Avatar } from "./art";
import type { View, Person } from "./model";

export function Countdown({ end, duration }: { end: number; duration: number }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 500);
    return () => clearInterval(id);
  }, []);
  const left = Math.max(0, end - now);
  return (
    <svg
      className="countdown"
      viewBox="0 0 48 48"
      role="timer"
      aria-label={Math.ceil(left / 1000) + " saniye kaldı"}
      data-urgent={left <= 10000}
    >
      <circle cx="24" cy="24" r="22" opacity=".22" />
      <circle
        cx="24"
        cy="24"
        r="22"
        pathLength="100"
        strokeDasharray="100"
        strokeDashoffset={100 * (1 - Math.min(1, left / duration))}
      />
    </svg>
  );
}

export function PlayerFace({
  p,
  v,
  active,
  send,
  chat,
  named,
}: {
  p: Person;
  v: View;
  active: boolean;
  send: (cmd: string, id: string) => void;
  chat: () => void;
  named?: boolean;
}) {
  const id = useId(),
    panel = useRef<HTMLDivElement>(null),
    anchor = useRef<HTMLButtonElement>(null);
  const b = v.room!.board,
    self = p.id === v.me.id,
    bot = p.id.startsWith("bot"),
    friend = v.friends.includes(p.id),
    following = v.following?.includes(p.id);
  function position() {
    const box = anchor.current?.getBoundingClientRect(),
      el = panel.current;
    if (!box || !el) return;
    el.style.left =
      Math.max(
        10,
        Math.min(
          innerWidth - el.offsetWidth - 10,
          box.left + box.width / 2 - el.offsetWidth / 2,
        ),
      ) + "px";
    el.style.top =
      Math.max(
        8,
        box.bottom + el.offsetHeight + 10 < innerHeight
          ? box.bottom + 10
          : box.top - el.offsetHeight - 10,
      ) + "px";
  }
  useEffect(() => {
    const el = panel.current!;
    const toggle = () => {
      if (el.matches(":popover-open")) {
        position();
        el.querySelector("button")?.focus({ preventScroll: true });
      }
    };
    el.addEventListener("toggle", toggle);
    const reposition = () => {
      if (el.matches(":popover-open")) position();
    };
    window.addEventListener("resize", reposition);
    window.addEventListener("scroll", reposition);
    return () => {
      el.removeEventListener("toggle", toggle);
      window.removeEventListener("resize", reposition);
      window.removeEventListener("scroll", reposition);
    };
  }, []);
  return (
    <>
      <button
        ref={anchor}
        className={named ? "peerProfile" : "playerHit"}
        aria-label={p.name + " · Oyuncu bilgileri"}
        popoverTarget={id}
        onClick={position}
      >
        <Avatar n={p.avatar} size={42} />
        {named && <b>{p.name}</b>}
        {active && b.duration > 0 && b.deadline > 0 && (
          <Countdown key={b.deadline} end={b.deadline} duration={b.duration} />
        )}
      </button>
      {createPortal(
        <div
          id={id}
          ref={panel}
          className="playerInfo"
          popover="auto"
          role="dialog"
          aria-label={p.name}
        >
          <div className="title">
            <Avatar n={p.avatar} />
            <span>
              <b>{p.name}</b>
              <small>
                {self
                  ? "Sen"
                  : friend
                    ? "Arkadaşın"
                    : bot
                      ? "Bilgisayar"
                      : p.online
                        ? "Çevrimiçi"
                        : "Çevrimdışı"}
              </small>
            </span>
            <button
              aria-label="Bilgileri kapat"
              popoverTarget={id}
              popoverTargetAction="hide"
            >
              <X size={18} />
            </button>
          </div>
          {p.stats ? (
            <>
              <div className="numbers">
                <span>
                  <b>{p.stats.count}</b> oyun
                </span>
                <span>
                  <b>
                    {p.stats.rate === null
                      ? "—"
                      : "%" + Math.round(p.stats.rate * 100)}
                  </b>{" "}
                  kazanma
                </span>
              </div>
              {p.stats.results?.map(({ name, wins, count }) => (
                <small className="gameRecord" key={name}>
                  <b>{name}</b>
                  {wins} galibiyet / {count} oyun
                </small>
              ))}
              {p.stats.favorite && <small>Favori · {p.stats.favorite}</small>}
            </>
          ) : (
            <p>{bot ? "Botlar için karne tutulmaz." : "Gizli profil"}</p>
          )}
          {v.following && !self && !bot && (
            <button
              className="primary"
              aria-pressed={following}
              onClick={() => send("follow", p.id)}
            >
              {following ? <UserCheck /> : <UserPlus />}
              {following ? "Takibi bırak" : "Takip et"}
            </button>
          )}
          {!self &&
            !bot &&
            !friend &&
            (v.requests.includes(p.id) ? (
              <button onClick={() => send("accept", p.id)}>Kabul et</button>
            ) : (
              <button
                disabled={v.sent.includes(p.id)}
                onClick={() => send("request", p.id)}
              >
                {v.sent.includes(p.id) ? "İstek gönderildi" : "Arkadaş ekle"}
              </button>
            ))}
          {!self &&
            !bot &&
            !v.quiet &&
            (friend || (following && v.followers?.includes(p.id))) && (
              <button
                onClick={() => {
                  panel.current?.hidePopover();
                  chat();
                }}
              >
                Özel mesaj
              </button>
            )}
        </div>,
        document.body,
      )}
    </>
  );
}
