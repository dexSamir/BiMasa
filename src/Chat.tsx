import { TableDraft } from "./TableDraft";
import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { m } from "framer-motion";
import {
  Smile,
  Palette,
  Send,
  Reply,
  Check,
  ChevronDown,
  X,
  MessageCircle,
  MessagesSquare,
  ArrowDown,
} from "lucide-react";
import { socket } from "./connection";
import { Avatar } from "./art";
import {
  phrases,
  chatAllowed,
  mafiaMuted,
  type Message,
  type Person,
  type View,
} from "./model";
import {
  cleanText,
  limit,
  body,
  emoji,
  keywords,
  categories,
  type Payload,
} from "./messages";
import "./chat.css";

const themes = [
  "BiMasa",
  "Okyanus",
  "Lavanta",
  "Orman",
  "Kum",
  "Gece",
  "Şeftali",
  "Gri",
];
const colors = [
  "#3856ca",
  "#05618c",
  "#7644b1",
  "#19684f",
  "#86592d",
  "#242452",
  "#a84232",
  "#424951",
];
const patterns = ["Düz", "Nokta", "Geometri", "Geçiş", "BiMasa"];
function contrastInk(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const channel = parseInt(hex.slice(i, i + 2), 16) / 255;
    return channel <= 0.04045
      ? channel / 12.92
      : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722 > 0.179 ? "#000" : "#fff";
}
function load(key: string) {
  try {
    return JSON.parse(localStorage.getItem(key) || "null");
  } catch {
    return null;
  }
}
function save(key: string, data: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {}
}
function EmojiPicker({
  pick,
  guest,
}: {
  guest: string;
  pick: (s: string) => void;
}) {
  const [q, search] = useState(""),
    [tab, change] = useState("Tümü");
  const freq = load("bmEmoji:" + guest) || {};
  const recent = Object.keys(freq).filter((e) => emoji.includes(e));
  const list = q
    ? emoji.filter((e, i) =>
        (keywords[i] + e).includes(q.toLocaleLowerCase("tr")),
      )
    : tab === "Son"
      ? recent.sort((a, b) => freq[b].at - freq[a].at)
      : tab === "Sık"
        ? recent.sort((a, b) => freq[b].n - freq[a].n)
        : categories.find((c) => c[0] === tab)?.[1].split(" ") || emoji;
  function nav(e: KeyboardEvent<HTMLDivElement>) {
    const keys = [...e.currentTarget.querySelectorAll("button")],
      i = keys.indexOf(e.target as HTMLButtonElement);
    const d: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: 6,
      ArrowUp: -6,
    };
    if (d[e.key]) {
      e.preventDefault();
      keys[i + d[e.key]]?.focus();
    }
  }
  return (
    <>
      <input
        type="search"
        aria-label="Emoji ara"
        placeholder="Emoji ara"
        value={q}
        onFocus={(e) => e.target.scrollIntoView({ block: "nearest" })}
        onChange={(e) => search(e.target.value)}
      />
      <div className="tabs">
        {["Tümü", "Son", "Sık", ...categories.map((c) => c[0])].map((t) => (
          <button
            key={t}
            aria-pressed={!q && tab === t}
            onClick={() => {
              change(t);
              search("");
            }}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="icons" onKeyDown={nav}>
        {list.map((e) => (
          <button
            key={e}
            title={keywords[emoji.indexOf(e)]}
            onClick={() => pick(e)}
          >
            {e}
          </button>
        ))}
      </div>
      {!list.length && <p>Emoji bulunamadı.</p>}
    </>
  );
}
function remember(e: string, guest: string) {
  const f = load("bmEmoji:" + guest) || {};
  f[e] = { n: (f[e]?.n || 0) + 1, at: Date.now() };
  save("bmEmoji:" + guest, f);
}
const mobile = matchMedia("(max-width:930px)");
function Quote({
  msg,
  name,
  go,
}: {
  msg?: Message;
  name: string;
  go?: () => void;
}) {
  return (
    <button className="quote" disabled={!msg || !go} onClick={go}>
      <b>{name}</b>
      {msg ? body(msg) : "Mesaj artık yok"}
    </button>
  );
}
export default function Chat({ v, peer }: { v: View; peer?: Person }) {
  const me = v.me.id,
    r = peer ? undefined : v.room,
    live = peer ? undefined : v.live,
    scope = live ? { room: live.id } : r ? { room: r.id } : { to: peer?.id };
  const msgs = live
    ? live.messages
    : r
      ? r.messages
      : v.mail
          .filter((m) => m.to === peer?.id || m.from === peer?.id)
          .reverse();
  const person = (id: string) => v.people.find((p) => p.id === id) ?? live?.authors?.[id];
  const name = (id?: string) =>
    id === me ? "Sen" : (id && person(id)?.name) || "";
  const key = "bmChat:" + me,
    [theme, apply] = useState<[number, number, string?]>(
      () => load(key) || [0, 1],
    ),
    [draft, preview] = useState(theme);
  const scopeDraft = useContext(TableDraft);
  const saved = live && !v.quiet ? scopeDraft : null;
  const [panel, show] = useState(""),
    [reply, answer] = useState(""),
    [active, select] = useState(""),
    [value, setValue] = useState(() => saved?.current ?? ""),
    [busy, sending] = useState(false),
    [error, warn] = useState("");
  function write(next: string) {
    if (saved) saved.current = next;
    setValue(next);
  }
  const [small, resize] = useState(mobile.matches),
    [open, toggle] = useState(false),
    [offline, down] = useState(!socket.connected);
  const [unread, mark] = useState<string[]>([]),
    [away, scrolling] = useState(false);
  const scrollTop = useRef(0);
  const [flash, highlight] = useState("");
  const history = useRef<HTMLDivElement>(null),
    sheet = useRef<HTMLDialogElement>(null),
    editor = useRef<HTMLInputElement>(null);
  const timer = useRef(0),
    start = useRef([0, 0]),
    last = msgs.at(-1),
    prev = useRef(last?.id);
  const hidden = !!r && small && !open;
  const muted = r && mafiaMuted(r.board.mafia, r.players.indexOf(me), !!live);
  const blocked = r && !chatAllowed(r, v.quiet);
  const [t, p, custom] = panel === "theme" ? draft : theme;
  const choice = live?.prompt?.mine;
  const startText =
    choice !== undefined && live?.prompt
      ? live.prompt.card.choices?.[choice]
      : undefined;
  const title =
    peer?.name || (r?.winner ? "Oyun sonrası sohbet" : "Masa sohbeti");
  useEffect(() => {
    const size = () => resize(mobile.matches),
      off = () => down(true),
      on = () => down(false);
    mobile.addEventListener("change", size);
    socket.on("disconnect", off).on("connect", on);
    return () => {
      mobile.removeEventListener("change", size);
      socket.off("disconnect", off).off("connect", on);
      clearTimeout(timer.current);
    };
  }, []);
  useLayoutEffect(() => {
    const d = sheet.current;
    if (!d || !open || !small) return;
    d.showModal();
    if (history.current) history.current.scrollTop = scrollTop.current;
    const vv = visualViewport,
      fit = () => {
        d.style.height = (vv?.height || innerHeight) + "px";
        d.style.top = (vv?.offsetTop || 0) + "px";
      };
    fit();
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
      d.close();
    };
  }, [open, small]);
  function latest() {
    const el = history.current;
    if (el) el.scrollTop = el.scrollHeight;
    scrolling(false);
    mark([]);
  }
  useLayoutEffect(() => {
    const fresh = last?.id !== prev.current;
    prev.current = last?.id;
    if (fresh && last && last.from !== me && (hidden || away))
      mark((u) =>
        [...u, last.id]
          .filter((id) => msgs.some((m) => m.id === id))
          .slice(-80),
      );
    else if (!hidden && (!away || (fresh && last?.from === me))) {
      const el = history.current;
      if (el) el.scrollTop = el.scrollHeight;
      if (fresh && last?.from === me) latest();
    }
  }, [last?.id, hidden, panel, reply]);
  useEffect(() => {
    if (!hidden && !away && unread.length) {
      const id = setTimeout(() => mark([]), 2600);
      return () => clearTimeout(id);
    }
  }, [hidden, away, unread.length]);
  function close() {
    show("");
    select("");
    editor.current?.focus({ preventScroll: true });
  }
  function respond(id: string) {
    answer(id);
    close();
  }
  function focusMessage(id: string) {
    const el = history.current?.querySelector<HTMLElement>(
      '[data-mid="' + id + '"]',
    );
    el?.scrollIntoView({ block: "center" });
    highlight(id);
    setTimeout(() => highlight(""), 1400);
  }
  async function transmit(data: Payload) {
    if (busy || !socket.connected) return;
    sending(true);
    warn("");
    try {
      const ok = await socket
        .timeout(4200)
        .emitWithAck("message23", { ...scope, ...data });
      if (!ok) {
        warn("İletilemedi. Biraz bekle veya mesajı kontrol et.");
        return;
      }
      if (data.icon) remember(data.icon, me);
      else if (data.text)
        for (const e of emoji) if (data.text.includes(e)) remember(e, me);
      if (!data.react) {
        answer("");
        write("");
        latest();
      }
      close();
    } catch {
      warn("Bağlantı kesildi. Gönderimi kontrol et.");
    } finally {
      sending(false);
    }
  }
  function react(msg: Message, e: string) {
    if (busy) return;
    hoverOn("");
    void transmit({
      react: msg.id,
      icon: msg.reactions[me] === e ? undefined : e,
    });
  }
  useEffect(() => {
    if (panel === "emoji" || panel === "more")
      history.current?.parentElement
        ?.querySelector("input")
        ?.focus({ preventScroll: true });
  }, [panel]);
  const current = msgs.find((x) => x.id === active),
    quoted = msgs.find((x) => x.id === reply);
  const text = cleanText(value);
  function send() {
    if (text && !blocked)
      void transmit({
        ...(text && phrases.includes(text)
          ? { index: phrases.indexOf(text) }
          : text && emoji.includes(text)
            ? { icon: text }
            : { text }),
        reply: reply || undefined,
      });
  }
  const [hover, hoverOn] = useState("");
  const popupRef = useRef<HTMLDivElement>(null);
  const anchorId = panel === "react" ? active : panel ? "" : hover;
  useLayoutEffect(() => {
    const box = popupRef.current,
      list = history.current;
    const bubble = list?.querySelector<HTMLElement>(
      '[data-mid="' + anchorId + '"] .bubble',
    );
    if (!anchorId || !box || !list || !bubble) return;
    const dismiss = () => {
      hoverOn("");
      if (panel === "react") {
        select("");
        show("");
      }
    };
    const outside = (e: PointerEvent) => {
      if (
        !box.contains(e.target as Node) &&
        !bubble.parentElement?.contains(e.target as Node)
      )
        dismiss();
    };
    const esc = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        dismiss();
      }
    };
    box.showPopover();
    const vv = visualViewport;
    const fit = () => {
      const b = bubble.getBoundingClientRect(),
        h = list.getBoundingClientRect();
      const top = Math.max(h.top, vv?.offsetTop ?? 0),
        bottom = Math.min(
          h.bottom,
          (vv?.offsetTop ?? 0) + (vv?.height ?? innerHeight),
        );
      if (b.bottom < top || b.top > bottom) {
        dismiss();
        return;
      }
      const left = Math.max(h.left, vv?.offsetLeft ?? 0) + 3,
        right =
          Math.min(h.right, (vv?.offsetLeft ?? 0) + (vv?.width ?? innerWidth)) -
          3;
      box.style.maxWidth = Math.max(1, right - left) + "px";
      box.style.maxHeight = Math.max(1, bottom - top) + "px";
      const w = box.offsetWidth,
        y = box.offsetHeight;
      box.style.left =
        Math.max(left, Math.min(right - w, b.left + (b.width - w) / 2)) + "px";
      box.style.top =
        Math.max(
          top,
          Math.min(bottom - y, b.top - y >= top ? b.top - y : b.bottom),
        ) + "px";
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(bubble);
    ro.observe(list);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", esc, true);
    window.addEventListener("scroll", fit, true);
    window.addEventListener("resize", fit);
    vv?.addEventListener("resize", fit);
    vv?.addEventListener("scroll", fit);
    return () => {
      ro.disconnect();
      box.hidePopover();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", esc, true);
      window.removeEventListener("scroll", fit, true);
      window.removeEventListener("resize", fit);
      vv?.removeEventListener("resize", fit);
      vv?.removeEventListener("scroll", fit);
    };
  }, [anchorId, panel, hidden, last?.id]);
  function menu(id: string) {
    hoverOn("");
    select(id);
    show("react");
  }
  function popup(value: string) {
    select("");
    show(panel === value ? "" : value);
    preview(theme);
  }
  const content = (
    <section
      className="talk"
      aria-label={title}
      data-pattern={p}
      style={
        {
          "--tone": custom || colors[t],
          "--customInk": contrastInk(custom || colors[t]),
        } as CSSProperties
      }
      onKeyDown={(e) => {
        if (e.key === "Escape" && (panel || reply)) {
          e.preventDefault();
          if (panel) close();
          else answer("");
        }
      }}
    >
      <div className="talkHead">
        {peer ? (
          <Avatar n={peer.avatar} size={36} />
        ) : (
          <span>
            <MessagesSquare size={19} />
          </span>
        )}
        <div>
          <h2>{title}</h2>
          <small>
            {offline
              ? "Bağlantı bekleniyor…"
              : live
                ? live.present.length + " kişi burada"
                : r
                  ? r.players.length +
                    " katılımcı · " +
                    r.players.filter((id) => id.startsWith("bot")).length +
                    " bot"
                  : peer?.online
                    ? "Çevrimiçi"
                    : "Çevrimdışı"}
          </small>
        </div>
        {small && r && (
          <button aria-label="Sohbeti kapat" onClick={() => toggle(false)}>
            <X />
          </button>
        )}
      </div>
      {muted && !blocked ? (
        <p>
          {r?.board.mafia?.phase === "night"
            ? "Gece boyunca masa sessiz."
            : "Elendin. Oyun sonunda sohbete katılabilirsin."}
        </p>
      ) : blocked ? (
        <p>
          {v.quiet ? "Sohbet kapalı." : "Antrenman sırasında sohbet kapalı."}
        </p>
      ) : (
        <>
          <div
            className="history"
            role="log"
            tabIndex={0}
            aria-label="Mesaj geçmişi"
            ref={history}
            onScroll={(e) => {
              const el = e.currentTarget;
              scrollTop.current = el.scrollTop;
              scrolling(el.scrollHeight - el.scrollTop - el.clientHeight > 45);
            }}
          >
            {!msgs.length && (
              <div className="startTalk">
                <MessageCircle />
                {live?.promptText && !r ? (
                  <>
                    <b>{live.promptText}</b>
                    {startText && !value ? (
                      <button
                        className="startAnswer"
                        onClick={() => {
                          write(startText + " seçtim, çünkü ");
                          editor.current?.focus();
                        }}
                      >
                        Seçimini anlat
                      </button>
                    ) : (
                      <span>İlk fikrini paylaşmak ister misin?</span>
                    )}
                  </>
                ) : (
                  <>
                    <b>Bir selamla başla.</b>Mesaj yaz veya bir emoji seç.
                  </>
                )}
              </div>
            )}
            {msgs.map((msg, j) => {
              const a = msgs[j - 1],
                mine = msg.from === me,
                date = new Date(msg.at),
                day = date.toLocaleDateString("tr"),
                newDay = !a || new Date(a.at).toLocaleDateString("tr") !== day;
              const first =
                  newDay || a.from !== msg.from || msg.at - a.at > 180000,
                quote = msgs.find((x) => x.id === msg.reply);
              return (
                <div key={msg.id}>
                  {newDay && <div className="dateTag">{day}</div>}
                  {msg.id === unread[0] && (
                    <div className="dateTag">Yeni mesajlar</div>
                  )}
                  <m.div
                    data-mid={msg.id}
                    onPointerEnter={(e) => {
                      if (e.pointerType === "mouse" && !panel) hoverOn(msg.id);
                    }}
                    onPointerLeave={() => hoverOn("")}
                    className={
                      "lineMsg " +
                      (mine ? "own " : "") +
                      (flash === msg.id ? "flash" : "")
                    }
                    initial={{ y: 7 }}
                    animate={{ y: 0 }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      menu(msg.id);
                    }}
                    onTouchStart={(e) => {
                      const f = e.touches[0];
                      start.current = [f.clientX, f.clientY];
                      clearTimeout(timer.current);
                      timer.current = window.setTimeout(
                        () => menu(msg.id),
                        520,
                      );
                    }}
                    onTouchMove={(e) => {
                      const f = e.touches[0];
                      if (
                        Math.hypot(
                          f.clientX - start.current[0],
                          f.clientY - start.current[1],
                        ) > 9
                      )
                        clearTimeout(timer.current);
                    }}
                    onTouchCancel={() => clearTimeout(timer.current)}
                    onTouchEnd={(e) => {
                      clearTimeout(timer.current);
                      const f = e.changedTouches[0];
                      if (
                        Math.abs(f.clientX - start.current[0]) > 55 &&
                        Math.abs(f.clientY - start.current[1]) < 30
                      )
                        respond(msg.id);
                    }}
                  >
                    {!mine && (
                      <span>
                        {first && (
                          <Avatar n={person(msg.from)?.avatar ?? 0} size={26} />
                        )}
                      </span>
                    )}
                    <div className="bubble">
                      {first && <b>{name(msg.from)}</b>}
                      {msg.reply && (
                        <Quote
                          msg={quote}
                          name={name(quote?.from)}
                          go={() => focusMessage(msg.reply!)}
                        />
                      )}
                      <span>{body(msg)}</span>
                      <time dateTime={date.toISOString()}>
                        {date.toLocaleTimeString("tr", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                        {mine && <Check size={14} aria-label="Gönderildi" />}
                      </time>
                      <div className="counts">
                        {[...new Set(Object.values(msg.reactions))].map((e) => {
                          const people = Object.keys(msg.reactions)
                            .filter((id) => msg.reactions[id] === e)
                            .map(name)
                            .filter(Boolean)
                            .join(", ");
                          return (
                            <m.button
                              key={e}
                              initial={{ scale: 0.7 }}
                              animate={{ scale: 1 }}
                              title={people}
                              aria-pressed={msg.reactions[me] === e}
                              onClick={() => react(msg, e)}
                            >
                              {e}{" "}
                              {
                                Object.values(msg.reactions).filter(
                                  (x) => x === e,
                                ).length
                              }
                            </m.button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="ops">
                      <button
                        aria-label="Yanıtla"
                        onClick={() => respond(msg.id)}
                      >
                        <Reply size={16} />
                      </button>
                      <button
                        aria-label="Tepki ver"
                        onClick={() => menu(msg.id)}
                      >
                        <Smile size={16} />
                      </button>
                      {anchorId === msg.id && (
                        <div
                          popover="manual"
                          ref={popupRef}
                          className="reactionBar"
                        >
                          {emoji.slice(0, 6).map((e) => (
                            <button key={e} onClick={() => react(msg, e)}>
                              {e}
                            </button>
                          ))}
                          {panel === "react" && (
                            <>
                              <button onClick={() => respond(msg.id)}>
                                Yanıtla
                              </button>
                              <button onClick={() => show("more")}>
                                Diğer
                              </button>
                              {Object.entries(msg.reactions).map(
                                ([id, icon]) => (
                                  <small key={id}>
                                    {name(id)} {icon}
                                  </small>
                                ),
                              )}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </m.div>
                </div>
              );
            })}
          </div>
          {(away || unread.length > 0) && (
            <button className="latest" onClick={latest}>
              <ArrowDown size={16} />
              {unread.length || "Son mesaj"}
            </button>
          )}
          <div className="dock">
            {panel && panel !== "react" && (
              <div className={"pop " + panel + "Panel"}>
                <div className="popTop">
                  {
                    (
                      {
                        theme: "Sohbet görünümü",
                        react: "Mesaj işlemleri",
                        emoji: "Emojiler",
                        more: "Diğer tepkiler",
                        words: "Hazır mesajlar",
                      } as Record<string, string>
                    )[panel]
                  }
                  <button aria-label="Menüyü kapat" onClick={close}>
                    <X size={17} />
                  </button>
                </div>
                {panel === "theme" && (
                  <>
                    <div className="sampleChat history" aria-hidden="true">
                      <span>Bir el daha?</span>
                      <span>Hazırım! 👋</span>
                    </div>
                    <div className="swatches">
                      {themes.map((a, k) => (
                        <button
                          key={a}
                          aria-pressed={!draft[2] && draft[0] === k}
                          onClick={() => preview([k, draft[1]])}
                        >
                          <i
                            style={{ "--sample": colors[k] } as CSSProperties}
                          />
                          {a}
                        </button>
                      ))}
                    </div>
                    <div className="tabs">
                      <label className="customTone">
                        Özel renk{" "}
                        <input
                          type="color"
                          value={custom || colors[t]}
                          onChange={(e) => preview([t, p, e.target.value])}
                        />
                      </label>
                      {patterns.map((a, k) => (
                        <button
                          key={a}
                          aria-pressed={draft[1] === k}
                          onClick={() => preview([draft[0], k, custom])}
                        >
                          {a}
                        </button>
                      ))}
                    </div>
                    <div className="tabs themeActions">
                      <button onClick={() => preview([0, 1])}>Sıfırla</button>
                      <button onClick={close}>Vazgeç</button>
                      <button
                        className="deliver"
                        onClick={() => {
                          apply(draft);
                          save(key, draft);
                          close();
                        }}
                      >
                        Uygula
                      </button>
                    </div>
                  </>
                )}
                {panel === "words" && (
                  <div className="words">
                    {phrases.map((a, k) => (
                      <button
                        key={a}
                        onClick={() => {
                          write(phrases[k]);
                          close();
                        }}
                      >
                        {a}
                      </button>
                    ))}
                  </div>
                )}
                {(panel === "emoji" || panel === "more") && (
                  <EmojiPicker
                    guest={me}
                    pick={(e) => {
                      if (panel === "more") {
                        if (current) react(current, e);
                      } else {
                        if ([...value, ...e].length <= limit) write(value + e);
                        close();
                      }
                    }}
                  />
                )}
              </div>
            )}
            {error && <small role="alert">{error}</small>}
            {reply && (
              <div className="replyBar">
                <Quote msg={quoted} name={name(quoted?.from)} />
                <button aria-label="Yanıttan vazgeç" onClick={() => answer("")}>
                  <X size={17} />
                </button>
              </div>
            )}
            <div className="compose">
              <button aria-label="Emoji" onClick={() => popup("emoji")}>
                <Smile />
              </button>
              <button aria-label="Sohbet teması" onClick={() => popup("theme")}>
                <Palette />
              </button>
              <div>
                <input
                  ref={editor}
                  aria-label="Mesaj yaz"
                  placeholder="Mesaj yaz"
                  title="En fazla 240 karakter"
                  autoComplete="off"
                  value={value}
                  readOnly={busy}
                  onChange={(e) =>
                    write([...e.target.value].slice(0, limit).join(""))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      send();
                    }
                  }}
                />
                {value.length > 200 && (
                  <small>{limit - [...value].length}</small>
                )}
                <button
                  aria-label="Hazır mesaj seç"
                  onClick={() => popup("words")}
                >
                  <ChevronDown />
                </button>
              </div>
              <button
                className="deliver"
                aria-label="Gönder"
                disabled={!text || busy || offline || (!!reply && !quoted)}
                onClick={send}
              >
                {busy ? "…" : <Send size={18} />}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
  return small && r ? (
    <>
      <button
        className="chatOpen"
        aria-label={"Sohbeti aç " + unread.length}
        onClick={() => toggle(true)}
      >
        <MessageCircle />
        {r.game === 1 && r.winner && "Sohbeti aç"}
        {unread.length || null}
      </button>
      <dialog
        aria-label={title}
        className="talkSheet"
        ref={sheet}
        onCancel={() => toggle(false)}
      >
        {open && content}
      </dialog>
    </>
  ) : (
    content
  );
}
