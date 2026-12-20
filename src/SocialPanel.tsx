import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, X } from "lucide-react";
import { m } from "framer-motion";
import Chat from "./Chat";
import { body } from "./messages";
import type { View } from "./model";
import "./social.css";

export function canChat(v: View, id: string) {
  return (
    v.friends.includes(id) ||
    (v.following.includes(id) && !!v.followers?.includes(id))
  );
}

type Send = (action: string, id: string) => void;
type Alert = {
  key: string;
  from: string;
  text: string;
  private?: boolean;
  table?: boolean;
};

function incoming(old: View, v: View): Alert[] {
  const list: Alert[] = [];
  for (const id of v.followers ?? [])
    if (!old.followers?.includes(id))
      list.push({ key: "follow" + id, from: id, text: "seni takip etti" });
  for (const id of v.requests)
    if (!old.requests.includes(id))
      list.push({
        key: "request" + id,
        from: id,
        text: "arkadaşlık isteği gönderdi",
      });
  for (const id of v.friends)
    if (!old.friends.includes(id) && old.sent.includes(id))
      list.push({
        key: "friend" + id,
        from: id,
        text: "isteğini kabul etti",
        private: true,
      });
  if (old.quiet || v.quiet) return list;
  const table = v.live ?? v.room,
    prior = old.live ?? old.room;
  const messages = table && table.id === prior?.id ? table.messages : [];
  const known = new Set(
    [...old.mail, ...(prior?.messages ?? [])].map((msg) => msg.id),
  );
  for (const msg of [...v.mail, ...messages])
    if (msg.from !== v.me.id && !known.has(msg.id))
      list.push({
        key: msg.id,
        from: msg.from,
        text: body(msg),
        private: !!msg.to,
        table: !msg.to,
      });
  return list;
}

export function Followers({
  v,
  send,
  chat,
}: {
  v: View;
  send: Send;
  chat: (id: string) => void;
}) {
  return v.followers?.map((id) => {
    const person = v.people.find((p) => p.id === id);
    if (!person) return null;
    return (
      <article className="row" key={id}>
        <span>
          <b>{person.name}</b>
          <small>Seni takip etti</small>
        </span>
        {!v.following.includes(id) && (
          <button onClick={() => send("follow", id)}>Geri takip et</button>
        )}
        {canChat(v, id) && !v.quiet && (
          <button onClick={() => chat(id)}>Özel mesaj</button>
        )}
      </article>
    );
  });
}

export function SocialPanel({
  v,
  send,
  target,
  open,
}: {
  v: View;
  send: Send;
  target: string;
  open: (id: string) => void;
}) {
  const previous = useRef(v);
  const dialog = useRef<HTMLDialogElement>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [muted, mute] = useState(() => localStorage.biMuteAlerts === "1");
  const [inbox, show] = useState(false);
  const peer = v.people.find(
    (p) => p.id === target && canChat(v, p.id) && !v.quiet,
  );
  const active = !!peer || inbox;
  useEffect(() => {
    if (target && !peer) open("");
  }, [target, peer, open]);
  useEffect(() => {
    const fresh = incoming(previous.current, v);
    previous.current = v;
    if (!muted && fresh.length) setAlerts((a) => [...a, ...fresh]);
  }, [v, muted]);
  const first = alerts[0];
  useEffect(() => {
    if (!first) return;
    const timer = setTimeout(() => setAlerts((a) => a.slice(1)), 3800);
    return () => clearTimeout(timer);
  }, [first]);
  useEffect(() => {
    const el = dialog.current!;
    if (active && !el.open) el.showModal();
    if (!active && el.open) el.close();
  }, [active]);
  function close() {
    open("");
    show(false);
  }
  function chat(id: string) {
    show(false);
    open(id);
  }
  const sender = v.people.find((p) => p.id === first?.from);
  return (
    <>
      {(v.room || v.live) && (
        <button
          className="plain socialBell"
          aria-label="Masa bildirimleri"
          onClick={() => show(true)}
        >
          {muted ? <BellOff /> : <Bell />}
          {!!(
            v.requests.length ||
            v.followers?.some((id) => !v.following.includes(id))
          ) && <sup>•</sup>}
        </button>
      )}
      {first &&
        sender &&
        !muted &&
        createPortal(
          <m.div
            key={first.key}
            className="messageAlert"
            role="status"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <button
              onClick={() => {
                setAlerts((a) => a.slice(1));
                if (first.private && canChat(v, first.from)) chat(first.from);
                else if (!first.table) {
                  open("");
                  show(true);
                }
              }}
            >
              <strong>
                {sender.name}
                {first.private ? " · Özel" : first.table ? " · Masa" : ""}
              </strong>
              <span>{first.text}</span>
            </button>
            <button
              aria-label="Bildirimi kapat"
              onClick={() => setAlerts((a) => a.slice(1))}
            >
              <X size={18} />
            </button>
          </m.div>,
          active && dialog.current ? dialog.current : document.body,
        )}
      <dialog
        ref={dialog}
        className="socialDialog"
        aria-label={peer ? "Özel mesaj" : "Bildirimler"}
        onCancel={close}
      >
        <div className="title">
          <h2>{peer ? "Özel mesaj" : "Bildirimler"}</h2>
          <button aria-label="Kapat" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {peer ? (
          <Chat key={peer.id} v={v} peer={peer} />
        ) : (
          inbox && (
            <>
              <button
                aria-pressed={!muted}
                onClick={() => {
                  localStorage.biMuteAlerts = muted ? "0" : "1";
                  mute(!muted);
                  setAlerts([]);
                }}
              >
                {muted ? <BellOff /> : <Bell />} Anlık bildirimler ·{" "}
                {muted ? "Kapalı" : "Açık"}
              </button>
              {v.requests.map((id) => (
                <article key={id} className="row">
                  <span>
                    {v.people.find((p) => p.id === id)?.name}
                    <small>Arkadaşlık isteği</small>
                  </span>
                  <button onClick={() => send("accept", id)}>Kabul et</button>
                  <button onClick={() => send("remove", id)}>Reddet</button>
                </article>
              ))}
              <Followers v={v} send={send} chat={chat} />
              {!v.quiet &&
                v.people
                  .filter(
                    (p) =>
                      v.friends.includes(p.id) && !v.followers?.includes(p.id),
                  )
                  .map((p) => (
                    <article className="row" key={p.id}>
                      <span>{p.name}</span>
                      <button onClick={() => chat(p.id)}>Özel mesaj</button>
                    </article>
                  ))}
            </>
          )
        )}
      </dialog>
    </>
  );
}
