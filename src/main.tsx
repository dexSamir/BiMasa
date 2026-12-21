import { SocialPanel, Followers, canChat } from "./SocialPanel";
import { JoinInvite, JoinAtlas, roomCode } from "./Invite";
import { ProfileEditor } from "./ProfileEditor";
import { body as messageBody } from "./messages";
import { SoundSettings } from "./Sound";
import { sound, listen } from "./audio";
import {journey} from "./atlas/journey";
import { cues } from "./cues";
import {
  lazy,
  Suspense,
  useState,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { createRoot } from "react-dom/client";
import { defaults, label, specFor, playerRange } from "./modes";
import { ModePicker } from "./ModePicker";
import { socket } from "./connection";
import {
  LazyMotion,
  domAnimation,
  m,
  MotionConfig,
  useReducedMotion,
} from "framer-motion";
import {
  House,
  Gamepad2,
  Users,
  LayoutGrid,
  Bell,
  ChevronDown,
  ChevronRight,
  Clock3,
  Plus,
  Play,
  ArrowLeft,
  Zap,
  Bot,
  Lock,
  Globe,
  Search,
  Star,
  Heart,
  Settings,
  UserRoundPlus,
  MessageCircle,
  ShieldCheck,
} from "lucide-react";
import "@fontsource-variable/manrope/index.css";
import { Hero, Avatar, Art } from "./art";
import { games, bios, type View, type Person, type Table } from "./model";
import "./style.css";
import { DraftScope } from "./TableDraft";
import "./meet.css";
const Stats = lazy(() => import("./Stats"));
import { Moon, Sun, Monitor } from "lucide-react";
function Theme() {
  const [t, set] = useState(
    document.documentElement.dataset.choice || "system",
  );
  const Icon = t === "dark" ? Moon : t === "light" ? Sun : Monitor;
  return (
    <label className="theme">
      <Icon />
      <select
        aria-label="Tema"
        value={t}
        onChange={(e) => {
          const value = e.target.value;
          set(value);
          localStorage.familyTheme = value;
          window.dispatchEvent(new Event("familytheme"));
        }}
      >
        <option value="system">Sistem</option>
        <option value="light">Açık</option>
        <option value="dark">Koyu</option>
      </select>
    </label>
  );
}
const Living = lazy(() => import("./Workspace"));
function live(...args: unknown[]) {
  if (socket.connected) socket.emit("living", ...args);
}
const Arena = lazy(() => import("./Arena"));
const Chat = lazy(() => import("./Chat"));
export function send(cmd: string, ...args: unknown[]) {
  if (socket.connected) socket.emit("action", cmd, ...args);
}
const pages = [
  "Ana sayfa",
  "Etkinlikler",
  "Masalarım",
  "Arkadaşlar",
  "Bildirimler",
  "Profilim",
  "Profili düzenle",
  "Mod seç",
  "Ayarlar",
  "Mesajlar",
];
const icons = [House, Gamepad2, LayoutGrid, Users];
function App() {
  const [view, set] = useState<View>(),
    [offline, down] = useState(false),
    [note, say] = useState(""),
    [page, show] = useState(0),
    [g, select] = useState(0),
    [config, configure] = useState(defaults(0)),
    [dm, openChat] = useState(""),
    [target, who] = useState(""),
    [term, query] = useState(""),
    [favorites, save] = useState<number[]>(() => {
      try {
        const f = JSON.parse(localStorage.family21Fav || "[]");
        return Array.isArray(f)
          ? f.filter((x) => games.map((_, i) => i).includes(x))
          : [];
      } catch {
        return [];
      }
    });
  const reduced = useReducedMotion(),
    focus = useRef<HTMLElement>(null);
  useEffect(() => {
    const remove = listen();
    let previous: View | undefined;
    socket
      .on("view", (v: View) => {
        if (v.protocol !== 31) {
          down(true);
          return;
        }
        if (
          previous?.room?.id !== v.room?.id ||
          previous?.room?.board?.step !== v.room?.board?.step ||
          previous?.room?.board?.revision !== v.room?.board?.revision ||
          previous?.room?.winner !== v.room?.winner
        )
          say("");
        const keys=cues(previous,v), atlas=v.room?.board.atlas;
        const travel=atlas&&keys.includes("atlas-roll")?journey(atlas):undefined;
        keys.forEach((key,i)=>{
          if(key==="atlas-roll")return sound(key);
          if(key==="atlas-cash")return sound(key,(travel?.duration??0)/1000);
          if(key==="atlas-surprise"&&travel)return sound(key,(travel.steps.find(s=>s.stop)?.ms??travel.duration)/1000);
          sound(key,travel&&key.startsWith("atlas-")?travel.duration/1000+i*.12:i*.13);
        });
        previous = v;
        down(false);
        set(v);
      })
      .on("notice", say)
      .on("disconnect", () => {
        previous = undefined;
        down(true);
      })
      .on("connect_error", () => down(true))
      .connect();
    return () => {
      remove();
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, []);
  useEffect(() => {
    if (note) {
      const t = setTimeout(() => say(""), 3200);
      return () => clearTimeout(t);
    }
  }, [note]);
  const room = view?.room;
  useEffect(() => {
    document.title =
      (view?.live?.name ??
        (room
          ? games[room.game].name
          : page === 7
            ? games[g].name
            : pages[page])) + " · BiMasa";
  }, [room?.game, page, g, view?.live?.name]);
  const stage = room
    ? room.winner
      ? "end"
      : room.ready.length === (room.config?.count ?? games[room.game].count)
        ? "game"
        : "wait"
    : (view?.live?.id ?? page);
  useEffect(() => {
    window.scrollTo(0, 0);
    focus.current?.focus({ preventScroll: true });
  }, [stage, target]);
  if (!view)
    return (
      <main role="status">
        {offline ? "Bağlantı bekleniyor…" : "Masa hazırlanıyor…"}
      </main>
    );
  const v = view,
    { me, people, friends, requests, tables, invites, history } = v;
  const mail = v.mail.filter((m) => m.from !== me.id && canChat(v,m.from));
  const person = (id: string) => people.find((p) => p.id === id);
  const pals = people.filter((p) => friends.includes(p.id)),
    online = pals.filter((p) => p.online);
  const other = target ? person(target) : me;
  function go(n: number, id = "") {
    say("");
    show(n);
    who(id);
    query("");
  }
  function choose(i: number) {
    select(i);
    configure(defaults(i));
    go(7);
  }
  function start(mode: Table["mode"]) {
    send("start", g, mode, config);
    go(0);
  }
  function toggle(i: number) {
    const f = favorites.includes(i)
      ? favorites.filter((a) => a !== i)
      : [...favorites, i];
    save(f);
    localStorage.family21Fav = JSON.stringify(f);
  }
  function row(p: Person, actions?: ReactNode) {
    return (
      <article className="row" key={p.id}>
        <button
          className="plain identity"
          onClick={() => go(5, p.id === me.id ? "" : p.id)}
        >
          <Avatar n={p.avatar} />
          <span>
            {p.name}
            <small>
              {p.online ? "Çevrimiçi" : "Çevrimdışı"}
              {p.game != null ? " · " + games[p.game].name : ""}
            </small>
          </span>
        </button>
        {actions}
      </article>
    );
  }
  function relation(p: Person) {
    const id = p.id;
    return canChat(v,id) && !requests.includes(id) ? (
      <button onClick={() => go(9, id)}>
        <MessageCircle />
        Mesaj
      </button>
    ) : requests.includes(id) ? (
      <div className="flex">
        <button onClick={() => send("accept", id)}>Kabul et</button>
        <button onClick={() => send("remove", id)}>Reddet</button>
      </div>
    ) : v.sent.includes(id) ? (
      <button onClick={() => send("remove", id)}>Geri çek</button>
    ) : !p.discoverable ? null : (
      <button onClick={() => send("request", id)}>
        <UserRoundPlus />
        Ekle
      </button>
    );
  }
  function listing(t: Table, invite = false) {
    return (
      <article className="row" key={t.id}>
        <div className={"thumb c" + t.game}>
          <Art g={t.game} />
        </div>
        <span>
          {games[t.game].name}
          {t.game === 4 && " · " + roomCode(t.id)}
          <small>
            {person(t.host)?.name} · {t.seats}/
            {t.config?.count ?? games[t.game].count}
            {t.config && " · " + label(t.config)}
          </small>
        </span>
        <button
          className="primary"
          onClick={() => {
            send("join", t.id);
            go(0);
          }}
        >
          Katıl
        </button>
        {invite && (
          <button onClick={() => send("decline", t.id)}>Reddet</button>
        )}
      </article>
    );
  }
  function empty(label: string, action: string, n: number) {
    return (
      <div className="empty">
        <p>{label}</p>
        <button onClick={() => go(n)}>
          <Plus />
          {action}
        </button>
      </div>
    );
  }
  const cards = () => (
    <div className="cards">
      {games
        .map((_, i) => i)
        .sort(
          (a, b) =>
            Number(favorites.includes(b)) - Number(favorites.includes(a)),
        )
        .map((i) => (
          <div key={i} className={"card c" + i}>
            <button className="cover" onClick={() => choose(i)}>
              <Art g={i} />
              <span className="caption">
                <b>{games[i].name}</b>
                <small>
                  <Users />
                  {playerRange(i)} oyuncu <Clock3 />
                  {games[i].time}
                </small>
                <i>
                  <ChevronRight />
                </i>
              </span>
            </button>
            <button
              aria-label={games[i].name + " favori"}
              aria-pressed={favorites.includes(i)}
              className="heart"
              onClick={() => toggle(i)}
            >
              <Heart fill={favorites.includes(i) ? "#ff806e" : "none"} />
            </button>
          </div>
        ))}
    </div>
  );
  function profile(p: Person) {
    return (
      <>
        <div className={"banner c" + (p.avatar % 3)}>
          <Avatar size={92} n={p.avatar} />
          <span>
            <h1>{p.name}</h1>
            {bios[p.bio]}
            {!target && favorites.length > 0 && (
              <small>
                <Star />
                {favorites.map((i) => games[i].name).join(" · ")}
              </small>
            )}
            <small>{p.online ? "Çevrimiçi" : "Çevrimdışı"}</small>
          </span>
          {target ? (
            relation(p)
          ) : (
            <div className="flex">
              <button onClick={() => go(6)}>Düzenle</button>
              <button aria-label="Ayarlar" onClick={() => go(8)}>
                <Settings />
              </button>
            </div>
          )}
        </div>
        {target ? (
          <section className="panel">
            <h2>Oyuncu seçenekleri</h2>
            {tables.filter((t) => t.host === target).map((t) => listing(t))}
            <div className="flex">
              {(p.discoverable || friends.includes(target) || v.following.includes(target) || v.followers?.includes(target)) &&
                <button onClick={() => send("follow",target)}>
                  {v.following.includes(target) ? "Takibi bırak" : "Takip et"}
                </button>}
              {friends.includes(target) && (
                <button onClick={() => send("remove", target)}>
                  Arkadaşlıktan çıkar
                </button>
              )}
              {["block", "report"].map((cmd, i) => (
                <button
                  key={cmd}
                  onClick={() => {
                    if (
                      confirm(
                        i
                          ? "Yerel bildirim oluşturulsun ve oyuncu engellensin mi?"
                          : "Bu oyuncu engellensin mi?",
                      )
                    ) {
                      send(cmd, target);
                      go(3);
                    }
                  }}
                >
                  {i ? "Bildir ve engelle" : "Engelle"}
                </button>
              ))}
            </div>
          </section>
        ) : (
          <>
            <Suspense fallback="Karne açılıyor…">
              <Stats history={history} />
            </Suspense>{" "}
            <h2>Favorilerimi düzenle</h2>
            {cards()}
          </>
        )}
      </>
    );
  }
  const matches = people.filter(
    (p) =>
      p.id !== me.id &&
      p.name
        .toLocaleLowerCase("tr")
        .includes(term.trim().toLocaleLowerCase("tr")),
  );
  const privacy = (
    <button aria-pressed={!v.hidden} onClick={() => send("hidden")}>
      Keşifte görünürlük · {v.hidden ? "Kapalı" : "Açık"}
    </button>
  );
  const alerts = requests.length + invites.length + (v.followers?.filter(id=>!v.following.includes(id)).length ?? 0);
  const list = [...(v.spaces ?? [])].sort(
    (a, b) =>
      Number(b.invited) - Number(a.invited) ||
      b.present.length - a.present.length,
  );
  const mine = (
    <section className="meetList">
      <div className="title">
        <h2>{page === 0 ? "Masalarım" : "Kayıtlı masalar"}</h2>
        {page === 0 && (
          <button className="link" onClick={() => go(2)}>
            <Plus />
            Masa oluştur
          </button>
        )}
      </div>
      {list.map((s) => (
        <div className="meeting" key={s.id}>
          <div className="faces">
            {s.members.slice(0, 3).map((id) => (
              <Avatar key={id} n={person(id)?.avatar} size={36} />
            ))}
          </div>
          <div>
            <b>{s.name}</b>
            <small>
              {s.invited
                ? s.names[0] + " seni çağırıyor"
                : s.present.length + " burada · " + s.status}
            </small>
            {!s.invited && s.members.length > 1 && (
              <small>{s.names.filter((n) => n !== me.name).join(" · ")}</small>
            )}
            {s.promptText && <p>{s.promptText}</p>}
            {s.when && <small>{new Date(s.when).toLocaleString("tr")}</small>}
          </div>
          <div className="meetActions">
            {s.invited && (
              <button onClick={() => live("ignore", s.id)}>Geç</button>
            )}
            <button
              className={s.invited ? "primary" : ""}
              onClick={() => live("enter", s.id)}
            >
              {s.invited ? "Katıl" : "Masaya dön"}
            </button>
          </div>
        </div>
      ))}
      {!list.length && (
        <p>İlk masanı kurduğunda buradan tekrar buluşabilirsin.</p>
      )}
    </section>
  );
  const body = [
    () => (
      <div className="meetHome">
        <div className="welcome">
          <div>
            <small>Merhaba, {me.name}</small>
            <h1>
              Bugün kiminle <em>buluşalım?</em>
            </h1>
          </div>
          <Hero />
        </div>
        <div className="meetGrid">
          <div>
            {list.length > 0 && mine}
            <section className="seed">
              <small>Birlikte oyna</small>
              <h2>Masanda kimler olsun?</h2>
              <div className="flex">
                <button className="primary" onClick={() => go(2)}>
                  <Users /> Arkadaş masası kur
                </button>
                <button onClick={() => go(1)}>
                  <Gamepad2 /> Oyun seç
                </button>
              </div>
            </section>
            {!list.length && mine}
          </div>
          <section className="meetPals">
            <div className="title">
              <h2>Arkadaşların</h2>
              <button className="link" onClick={() => go(3)}>
                {pals.length ? "Tümü" : "Arkadaş ekle"}
                <ChevronRight />
              </button>
            </div>
            {!pals.length ? (
              <p>
                Arkadaşlık isteğini kabul eden kişileri masaya davet
                edebilirsin.
              </p>
            ) : (
              <>
                <small>Seçtiğin soruyla iki kişilik özel masa aç.</small>
                {[...pals]
                  .sort((a, b) => Number(b.online) - Number(a.online))
                  .map((p) => (
                    <div key={p.id} className="palLine">
                      <button className="plain" onClick={() => go(5, p.id)}>
                        <Avatar n={p.avatar} size={38} />
                        <span>
                          {p.name}
                          <small>{p.online ? "Çevrimiçi" : "Çevrimdışı"}</small>
                        </span>
                      </button>
                      {!v.quiet && (
                        <button onClick={() => live("meet", p.id)}>
                          {list.some(
                            (t) =>
                              t.duo &&
                              (t.members.includes(p.id) || t.partner === p.id),
                          )
                            ? "Buluş"
                            : "Davet et"}
                        </button>
                      )}
                    </div>
                  ))}
              </>
            )}
            {requests.length > 0 && (
              <button onClick={() => go(4)}>
                {requests.length} arkadaşlık isteği
              </button>
            )}
          </section>
        </div>
      </div>
    ),
    () => (
      <>
        <p>
          Bir oyun seç, ardından nasıl oynayacağına karar ver. Kalbe dokunarak
          favorilerini öne al.
        </p>
        {cards()}
      </>
    ),
    () => (
      <>
        <form
          className="panel new30"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            live(
              "create",
              f.get("title"),
              f.get("date") ? Date.parse(String(f.get("date"))) : null,
            );
          }}
        >
          <label>
            Masa adı
            <input
              name="title"
              placeholder="Cuma sohbeti"
              maxLength={36}
              required
            />
          </label>
          <label>
            Buluşma zamanı · isteğe bağlı
            <input type="datetime-local" name="date" />
          </label>
          <button className="primary">
            <Plus />
            Özel masa kur
          </button>
        </form>
        {mine}
        {tables.length > 0 && (
          <section className="panel">
            <div className="title">
              <h2>Açık masalar</h2>
              <button onClick={() => go(1)}>
                <Plus />
                Oyun masası kur
              </button>
            </div>
            {tables.length
              ? tables.map((t) => listing(t))
              : empty(
                  "Bekleyen oyuncu yok. Botla hemen başlayabilirsin.",
                  "Oyun seç",
                  1,
                )}
          </section>
        )}
      </>
    ),
    () => (
      <>
        <div className="flex">
          <label className="search">
            <Search />
            <input
              aria-label="Oyuncu ara"
              placeholder="Oyuncu ara"
              value={term}
              onChange={(e) => query(e.target.value)}
            />
          </label>
          {privacy}
        </div>
        <p>
          Keşfi açarsan diğer yerel oyuncular seni bulabilir. Açık masa kurunca
          adın masa listesinde görünür.
        </p>
        {v.following?.length > 0 && (
          <section className="panel">
            <h2>Takip ettiklerim</h2>
            {matches
              .filter((p) => v.following.includes(p.id))
              .map((p) =>
                row(
                  p,
                  <button onClick={() => send("follow", p.id)}>
                    Takibi bırak
                  </button>,
                ),
              )}
          </section>
        )}
        {requests.length > 0 && (
          <section className="panel">
            <h2>İstekler</h2>
            {requests.map(person).map((p) => p && row(p, relation(p)))}
          </section>
        )}
        <div className="columns">
          {["Arkadaşlarım", "Oyuncu keşfet"].map((s, i) => {
            const group = matches.filter((p) =>
              i
                ? p.discoverable && !friends.includes(p.id) && !requests.includes(p.id)
                : friends.includes(p.id),
            );
            return (
              <section className="panel" key={s}>
                <h2>{s}</h2>
                {group.length ? (
                  group.map((p) => row(p, relation(p)))
                ) : (
                  <p>
                    {term
                      ? "Sonuç bulunamadı."
                      : i
                        ? "Görünür oyuncu yok. Başka bir sekmede keşfi açarak birlikte oynayabilirsin."
                        : "Henüz arkadaş eklemedin."}
                  </p>
                )}
              </section>
            );
          })}
        </div>
      </>
    ),
    () => (
      <section className="panel">
        {invites.map((t) => listing(t, true))}
        {requests.map(person).map((p) => p && row(p, relation(p)))}
        <Followers v={v} send={send} chat={openChat}/>
        {!alerts && <p>Bekleyen davet veya istek yok.</p>}
        <h2>Gelen mesajlar</h2>
        {!v.quiet && mail.length ? (
          mail.map((msg, i) => (
            <article key={i} className="row">
              <span>
                {person(msg.from)?.name}
                <small>{messageBody(msg)}</small>
              </span>
              <button onClick={() => go(9, msg.from)}>Yanıtla</button>
            </article>
          ))
        ) : (
          <p>{v.quiet ? "Mesajlar kapalı." : "Henüz mesaj yok."}</p>
        )}
      </section>
    ),
    () => (other ? profile(other) : <p>Profil artık görünür değil.</p>),
    () => (
      <ProfileEditor
        me={me}
        cancel={() => go(5)}
        save={(name, avatar, bio) => {
          send("edit", name, avatar, bio);
          go(5);
        }}
      />
    ),
    () => (
      <>
        <div className={"banner c" + g}>
          <Art g={g} />
          <div>
            <h1>{games[g].name}</h1>
            {games[g].rule}
            <small>
              {config.count} oyuncu · {games[g].time} ·{" "}
              {online.filter((p) => p.game === g).length} arkadaş açık masada
            </small>
          </div>
        </div>
        <div className="columns">
          <section className="panel">
            <ModePicker game={g} value={config} onChange={configure} />
            {(
              [
                ["quick", "Hızlı eşleş", "Yerel oyuncu ara", Zap],
                ["bot", "Botla pratik", "Tek başına dene", Bot],
                [
                  "private",
                  "Arkadaşla oyna",
                  "Özel masa kur ve davet et",
                  Lock,
                ],
                [
                  "open",
                  "Açık masa kur",
                  "Adın masa listesinde görünür",
                  Globe,
                ],
              ] as const
            )
              .filter(([mode]) => config.linkOnly?mode==="private":mode !== "bot" || (specFor(config).bots&&config.allowBots!==false))
              .map(([mode, title, desc, Icon]) => (
                <button className="mode" key={mode} onClick={() => start(mode)}>
                  <Icon />
                  <span>
                    {config.linkOnly?"Özel masa kur":title}
                    <small>{config.linkOnly?"Sadece bağlantıyla katıl":desc}</small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
          </section>
          <section className="panel">
            <h2>Açık masalar</h2>
            {g === 4 && (
              <JoinAtlas rooms={[...tables, ...invites]} join={(id) => send("join", id)} />
            )}
            {tables.some((t) => t.game === g) ? (
              tables.filter((t) => t.game === g).map((t) => listing(t))
            ) : (
              <p>Bu oyunda açık masa yok.</p>
            )}
          </section>
        </div>
      </>
    ),
    () => (
      <section className="panel stack">
        <SoundSettings />
        <h2>
          <ShieldCheck />
          Gizlilik
        </h2>
        <p>
          Yerel misafir oturumun bu sekmeye bağlı. Sunucu yeniden başlarsa
          profil, arkadaşlar ve geçmiş silinir. Favoriler bu tarayıcıda kalır.
        </p>
        {privacy}
        <button onClick={() => send("quiet")}>
          Sohbet ve mesajlar · {v.quiet ? "Kapalı" : "Açık"}
        </button>
        <h2>Engellenenler</h2>
        {v.blocked.length
          ? v.blocked.map((id, i) => (
              <button key={id} onClick={() => send("unblock", id)}>
                Oyuncu {i + 1} · Engeli kaldır
              </button>
            ))
          : "Kimse engellenmedi."}
      </section>
    ),
    () =>
      other && canChat(v,target) && !v.quiet ? (
        <div className="inboxGrid">
          <section className="panel contacts">
            <div className="title">
              <h2>Sohbetler</h2>
              <button onClick={() => go(3)}>
                Arkadaşlar · {requests.length} istek
              </button>
            </div>
            <input
              aria-label="Sohbet ara"
              placeholder="Arkadaş veya mesaj ara"
              value={term}
              onChange={(e) => query(e.target.value)}
            />
            <div>
              {people.filter(p=>canChat(v,p.id))
                .map((p) => ({
                  p,
                  list: v.mail.filter((m) => m.from === p.id || m.to === p.id),
                }))
                .sort((a, b) => (b.list[0]?.at || 0) - (a.list[0]?.at || 0))
                .filter(({ p, list }) =>
                  [p.name, ...list.map(messageBody)].some((s) =>
                    s
                      .toLocaleLowerCase("tr")
                      .includes(term.toLocaleLowerCase("tr")),
                  ),
                )
                .map(({ p, list }) => (
                  <button
                    key={p.id}
                    aria-pressed={p.id === target}
                    onClick={() => go(9, p.id)}
                  >
                    <Avatar n={p.avatar} size={36} />
                    <span>
                      {p.name}
                      <small>
                        {list.length
                          ? messageBody(list[0])
                          : p.online
                            ? "Çevrimiçi"
                            : "Çevrimdışı"}
                      </small>
                    </span>
                    {list.length > 0 && (
                      <time>
                        {new Date(list[0].at).toLocaleTimeString("tr", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    )}
                  </button>
                ))}
            </div>
          </section>
          <Suspense fallback={<p>Sohbet yükleniyor…</p>}>
            <Chat key={target} v={v} peer={other} />
          </Suspense>
        </div>
      ) : (
        <p>Mesajlar kullanılamıyor.</p>
      ),
  ];
  return (
    <>
      <header className={room || v.live ? "atTable" : ""}>
        <div className="bar">
          <button
            disabled={!!room || !!v.live}
            className="brand plain"
            onClick={() => go(0)}
          >
            <svg aria-hidden viewBox="0 0 40 40">
              <path
                d="M3 16Q3 3 18 3H23Q38 3 38 18T22 34H16L6 39V30Q3 27 3 16"
                fill="#365be6"
              />
              <path
                d="M13 16v2m14 -2v2m-12 6q5 5 10 0"
                fill="none"
                stroke="white"
                strokeWidth="3.4"
                strokeLinecap="round"
              />
            </svg>
            BiMasa
          </button>
          <span
            className="presence"
            aria-label="Yerel ortamda çevrimiçi kişiler"
            title="Yerel ortam · Botlar hariç"
          >
            {offline ? (
              "Bağlantı yok"
            ) : (
              <>
                <i />
                {v.onlineCount} <span>kişi </span>çevrimiçi
              </>
            )}
          </span>
          <SocialPanel v={v} send={send} target={dm} open={openChat}/>
          {!room && !v.live ? (
            <>
              <nav>
                {[0, 2, 3, 1].map((i) => {
                  const Icon = icons[i];
                  return (
                    <button
                      key={i}
                      className={
                        page === i || (page === 7 && i === 1) ? "active" : ""
                      }
                      onClick={() => go(i)}
                    >
                      <Icon />
                      {pages[i]}
                    </button>
                  );
                })}
              </nav>
              <Theme />
              <button
                className="bell plain"
                aria-label={"Bildirimler " + alerts}
                onClick={() => go(4)}
              >
                <Bell />
                {alerts > 0 && <sup>{alerts}</sup>}
              </button>
              <button
                aria-label={"Profilim · " + me.name}
                className="plain identity"
                onClick={() => go(5)}
              >
                <Avatar n={me.avatar} size={40} />
                <strong>{me.name}</strong>
                <ChevronDown />
              </button>
            </>
          ) : (
            <>
              <small style={{ overflowWrap: "anywhere" }}>
                {v.live ? (room ? v.live.name : "Özel masa") : "Yerel masa"}
              </small>
              <Theme />
            </>
          )}
        </div>
      </header>
      <main className={room ? "arenaPage" : ""} ref={focus} tabIndex={-1}>
        <JoinInvite
          busy={!!(room || v.live)}
          join={(id, token) => send("join", id, token)}
        />
        <DraftScope key={v.live && !v.quiet ? v.me.id + v.live.id : "outside"}>
          <m.div
            key={room?.id ?? stage}
            initial={reduced ? false : { opacity: 0.5, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.16 }}
          >
            {room ? (
              <Suspense fallback="Masa açılıyor…">
                <Arena
                  openChat={openChat}
                  v={v}
                  send={send}
                  profile={(id) => {
                    if (v.live) live("back", v.live.id);
                    else send("leave");
                    go(5, id);
                  }}
                />
              </Suspense>
            ) : v.live ? (
              <Suspense fallback="Masa açılıyor…">
                <Living
                  v={v}
                  friend={(id) => {
                    live("back", v.live!.id);
                    go(id ? 5 : 3, id);
                  }}
                />
              </Suspense>
            ) : (
              <>
                {page !== 0 && (
                  <div className="heading">
                    <button
                      aria-label="Geri"
                      onClick={() =>
                        go(
                          [6, 8].includes(page)
                            ? 5
                            : page === 7
                              ? 1
                              : target
                                ? 3
                                : 0,
                        )
                      }
                    >
                      <ArrowLeft />
                    </button>
                    <h1>
                      {page === 1
                        ? "Oyun seç"
                        : page === 5 && target
                          ? "Oyuncu profili"
                          : pages[page]}
                    </h1>
                  </div>
                )}
                {body[page]()}
              </>
            )}
          </m.div>
        </DraftScope>
        <footer>BiMasa · Yerel arkadaş masaları · Misafir oturumu</footer>
      </main>
      {note && (
        <div role="status" className="toast">
          {note}
        </div>
      )}
      {offline && (
        <div className="offline" role="alert">
          Bağlantı kesildi. Yeniden bağlanılıyor…
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <MotionConfig reducedMotion="user">
    <LazyMotion features={domAnimation}>
      <App />
    </LazyMotion>
  </MotionConfig>,
);
