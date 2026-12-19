import {
  useRef,
  useState,
  useEffect,
  type ReactNode,
  type CSSProperties,
} from "react";
import { m, useReducedMotion } from "framer-motion";
import {
  ArrowLeftRight,
  BookOpen,
  BriefcaseBusiness,
  X,
  Plane,
} from "lucide-react";
import { socket } from "../connection";
import type { Props } from "../Arena";
import type { AtlasAction } from "./game";
import {
  type Deal,
  type AtlasView,
  route,
  colors,
  bands,
  groups,
  rent,
  loan,
  release,
  canBuild,
  canSell,
  buildPrice,
  flights,
  minimum,
  tradable,
  worth,
} from "./map";
import "./atlas.css";
const faces = ["4", "08", "048", "0268", "02468", "023568"];
const rotations = [
  "",
  "rotateY(90deg)",
  "rotateX(90deg)",
  "rotateX(-90deg)",
  "rotateY(-90deg)",
  "rotateY(180deg)",
];
function Die({ n, animate }: { n: number; animate: boolean }) {
  return (
    <div className="atlasDie" aria-label={n + " geldi"}>
      <div className={animate ? "tumble" : ""}>
        {rotations.map((rotation, j) => (
          <span
            key={j}
            style={{
              transform: rotation + " translateZ(calc(var(--die) / 2))",
            }}
          >
            {Array.from(
              faces[
                [
                  n,
                  (n % 3) + 1,
                  ((n + 1) % 3) + 1,
                  6 - ((n + 1) % 3),
                  6 - (n % 3),
                  7 - n,
                ][j] - 1
              ],
              Number,
            ).map((d) => (
              <i
                key={d}
                style={{
                  gridArea: 1 + Math.floor(d / 3) + " / " + (1 + (d % 3)),
                }}
              />
            ))}
          </span>
        ))}
      </div>
    </div>
  );
}
function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      className="atlasSheet"
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="atlasLine">
          <strong>{title}</strong>
          <button aria-label="Kapat" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
type Send = (action: AtlasAction) => void;
function Offer({
  v,
  names,
  send,
}: {
  v: AtlasView;
  names: string[];
  send: Send;
}) {
  const options = v.players.flatMap((p, j) =>
    !p.out && j !== v.turn ? [j] : [],
  );
  const initial = { give: [], take: [], pay: 0, ask: 0, to: options[0] };
  const [d, set] = useState<Deal>(initial);
  return (
    <>
      <label>
        Oyuncu{" "}
        <select
          value={d.to}
          onChange={(e) => set({ ...initial, to: +e.target.value })}
        >
          {options.map((j) => (
            <option key={j} value={j}>
              {names[j]}
            </option>
          ))}
        </select>
      </label>
      {(["give", "take"] as const).map((side) => {
        const mine = side === "give",
          j = mine ? v.turn : d.to,
          key = mine ? "pay" : "ask",
          lots = route.flatMap((_, k) => (tradable(v, j, k) ? [k] : []));
        return (
          <div key={side} className="atlasGroup">
            <strong>{mine ? "Verdiğin" : "İstediğin"}</strong>
            {lots.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={d[side].includes(k)}
                  onChange={(e) =>
                    set({
                      ...d,
                      [side]: e.target.checked
                        ? [...d[side], k]
                        : d[side].filter((n) => n !== k),
                    })
                  }
                />{" "}
                {route[k].icon} {route[k].name} · {route[k].price}
              </label>
            ))}
            {!lots.length && <small>Takasa uygun mülk yok.</small>}
            <label>
              Kredi (en çok {v.players[j].cash}){" "}
              <input
                type="number"
                min={0}
                max={v.players[j].cash}
                value={d[key] || ""}
                placeholder="0"
                onChange={(e) =>
                  set({
                    ...d,
                    pay: 0,
                    ask: 0,
                    [key]: Math.max(0, Math.floor(+e.target.value)),
                  })
                }
              />
            </label>
          </div>
        );
      })}
      <button
        className="atlasPrimary"
        disabled={
          !(d.take.length + d.give.length) ||
          d.pay > v.players[v.turn].cash ||
          d.ask > v.players[d.to].cash
        }
        onClick={() => send({ type: "offer", deal: d })}
      >
        Teklif gönder
      </button>
    </>
  );
}
const position = (k: number) =>
  k < 8 ? [0, 8 - k] : k < 16 ? [k - 8, 0] : k < 24 ? [8, k - 16] : [32 - k, 8];
const describe = (ks: number[], cash: number) =>
  [...ks.map((k) => route[k].name), cash ? cash + " kredi" : ""]
    .filter(Boolean)
    .join(", ") || "—";
const info: Record<string, string> = {
  start: "Her geçişte 210 kredi.",
  rest: "Festivalden 90 kredi kazan.",
  inspection: "Doğrudan gümrüğe git.",
  customs:
    "Denetimden geldiysen çift at, iki atış bekle veya kart ya da 60 kredi ile çık.",
  post: "Sürpriz bir yolculuk, geçiş kartı, gelir veya masraf.",
  energy: "Kira zar toplamının 5 katı. İki santralde 12 katı.",
  airport:
    "1, 2 veya 3 havalimanı için kira 42, 98 veya 195 kredi. Kendi havalimanların arasında turda bir kez uçabilirsin.",
};
export default function AtlasTable({ r, i, names }: Props) {
  const b = r.board,
    v = b.atlas!,
    p = v.players[i],
    mine = v.actor === i,
    phase = v.phase,
    current = v.players[v.turn],
    place = route[current.at],
    q = v.auction,
    d = v.offer;
  const [panel, open] = useState<
    number | "trade" | "history" | "assets" | null
  >(null);
  const reduce = useReducedMotion(),
    first = useRef(v.rollId);
  useEffect(() => {
    first.current = v.rollId;
  }, [v.rollId]);
  const close = () => open(null);
  useEffect(() => {
    close();
  }, [v.turn, phase, v.actor]);
  const send: Send = (atlas) => {
    if (!socket.connected) return;
    socket.emit(
      "action",
      "move",
      { kind: "atlas", atlas, step: b.step, revision: b.revision },
      r.id,
      r.round,
    );
    close();
  };
  const canManage = mine && ["roll", "buy", "manage", "debt"].includes(phase),
    canTrade = mine && phase === "manage" && !v.traded;
  const properties = v.lots.flatMap((l, k) => (l.owner === i ? [k] : []));
  const k = typeof panel === "number" ? panel : 0,
    s = route[k],
    l = v.lots[k];
  const state = {
    roll: "Zar at",
    buy: "Satın alma",
    manage: "Mülk yönetimi",
    debt: "Borç",
    trade: "Takas",
    auction: "Açık artırma",
    end: "Sonuç",
  }[phase];
  return (
    <div className="atlas" data-phase={phase}>
      <div className="atlasTop">
        Tur {v.round} / {v.limit} <span>·</span> {state}
      </div>
      <div className="atlasPlayers">
        {v.players.map((x, j) => (
          <div
            key={j}
            data-active={(v.actor === j && phase !== "end") || undefined}
            style={{ "--pawn": colors[j] } as CSSProperties}
          >
            <b>{j === i ? "Sen" : names[j]}</b>
            <span>{x.out ? "İflas" : x.cash + " kr"}</span>
            <small>{worth(v, j)} toplam</small>
          </div>
        ))}
      </div>
      <div className="atlasMap">
        {route.map((a, j) => {
          const [col, row] = position(j),
            h = v.lots[j],
            owner = colors[h.owner];
          return (
            <button
              key={j}
              className="atlasStop"
              style={
                {
                  gridArea: row + 1 + " / " + (col + 1),
                  "--band": bands[a.group] ?? "transparent",
                  "--owner": owner,
                } as CSSProperties
              }
              aria-label={a.name + (owner ? " · " + names[h.owner] : "")}
              data-here={current.at === j || undefined}
              data-owned={!!owner || undefined}
              onClick={() => open(j)}
            >
              <span>{a.icon}</span>
              <b>{a.name}</b>
              <small>
                {h.pledged
                  ? "İpotek"
                  : h.level === 4
                    ? "Otel"
                    : h.level
                      ? h.level + " ev"
                      : a.price || ""}
              </small>
            </button>
          );
        })}
        {v.players.map((x, j) => {
          const [col, row] = position(x.at);
          return (
            !x.out && (
              <m.span
                className="atlasPawn"
                key={j}
                initial={false}
                animate={{
                  left: ((col + 0.18 + (j % 3) * 0.28) * 100) / 9 + "%",
                  top:
                    ((row + 0.17 + Math.floor(j / 3) * 0.31) * 100) / 9 + "%",
                }}
                transition={{ duration: reduce ? 0 : 0.45 }}
                style={{ background: colors[j] }}
              >
                {j + 1}
              </m.span>
            )
          );
        })}
        <div className="atlasHub">
          <svg
            className="atlasGlobe"
            viewBox="0 0 300 300"
            fill="none"
            stroke="currentColor"
            aria-hidden
          >
            <circle cx="150" cy="150" r="137" />
            {[45, 94, 123].map((n) => (
              <ellipse key={n} cx="150" cy="150" rx={n} ry="137" />
            ))}
            {[-100, -55, 0, 55, 100].map((n) => (
              <path
                key={n}
                d={`M${150 - Math.sqrt(137 ** 2 - n * n)} ${150 + n}q${Math.sqrt(137 ** 2 - n * n)} ${n * 0.45} ${2 * Math.sqrt(137 ** 2 - n * n)} 0`}
              />
            ))}
          </svg>
          <div
            className="atlasWho"
            aria-live="polite"
            style={{ color: colors[v.actor] }}
          >
            {phase === "end"
              ? "Tur tamamlandı"
              : mine
                ? "Sıra sende"
                : names[v.actor]}
          </div>
          {phase !== "trade" && (
            <div className="atlasDice" key={v.rollId}>
              {v.dice.map((n, j) => (
                <Die n={n} key={j} animate={first.current !== v.rollId} />
              ))}
            </div>
          )}
          <strong>
            {q
              ? "İhale · " + place.name + " · " + q.price
              : phase === "trade"
                ? "Takas teklifi"
                : place.icon +
                  " " +
                  place.name +
                  (phase === "buy" ? " · " + place.price + " kr" : "")}
          </strong>
          {d ? (
            <div className="atlasDeal">
              {" "}
              {names[v.turn]} veriyor · {describe(d.give, d.pay)}
              <br />
              {names[d.to]} veriyor · {describe(d.take, d.ask)}
            </div>
          ) : (
            <div className="atlasNews">
              {q
                ? q.leader < 0
                  ? "İlk teklif 10 kredi"
                  : "Lider · " + names[q.leader]
                : current.held && phase === "roll"
                  ? "Gümrük · " + current.held + " deneme"
                  : v.log[0]
                    ? names[v.log[0].seat] + " · " + v.log[0].text
                    : "Altı bölgeyi gez, 360 kredi kazan"}
            </div>
          )}
          {mine && (
            <div className="atlasActions">
              {phase === "roll" && (
                <>
                  {!!p.held && (
                    <button
                      disabled={!p.passes && p.cash < 60}
                      onClick={() => send({ type: "release" })}
                    >
                      {p.passes ? "Kart kullan" : "Çık · 60"}
                    </button>
                  )}
                  <button
                    className="atlasPrimary"
                    onClick={() => send({ type: "roll" })}
                  >
                    Zar at
                  </button>
                </>
              )}
              {phase === "buy" && (
                <>
                  <button onClick={() => send({ type: "skip" })}>
                    {r.config?.auctions ? "İhaleye aç" : "Pas"}
                  </button>
                  <button
                    className="atlasPrimary"
                    disabled={p.cash < place.price}
                    onClick={() => send({ type: "buy" })}
                  >
                    Satın al
                  </button>
                </>
              )}
              {phase === "manage" && (
                <>
                  <button
                    className="atlasPrimary"
                    onClick={() => send({ type: "end" })}
                  >
                    {v.bonus ? "Tekrar atışa geç" : "Sırayı bitir"}
                  </button>
                </>
              )}
              {phase === "debt" && (
                <>
                  <button onClick={() => open("assets")}>
                    Borcu kapat · {-p.cash}
                  </button>
                  <button
                    onClick={() => {
                      if (confirm("İflas ederek oyundan çekilsin mi?"))
                        send({ type: "bankrupt" });
                    }}
                  >
                    İflas
                  </button>
                </>
              )}
              {q && (
                <>
                  <button onClick={() => send({ type: "pass" })}>Pas</button>
                  {[minimum(q), q.price + 50].map((amount) => (
                    <button
                      key={amount}
                      disabled={p.cash < amount}
                      className="atlasPrimary"
                      onClick={() => send({ type: "bid", amount })}
                    >
                      {amount} kr
                    </button>
                  ))}
                </>
              )}
              {d && (
                <>
                  <button onClick={() => send({ type: "reject" })}>
                    Reddet
                  </button>
                  <button
                    className="atlasPrimary"
                    onClick={() => send({ type: "accept" })}
                  >
                    Kabul et
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <div className="atlasTools">
        <button onClick={() => open("assets")}>
          <BriefcaseBusiness /> Mülkler · {properties.length}
        </button>
        <button
          disabled={!canTrade}
          title="Zar attıktan sonra turda bir kez"
          onClick={() => open("trade")}
        >
          <ArrowLeftRight /> Takas
        </button>
        <button onClick={() => open("history")}>
          <BookOpen /> Günlük
        </button>
      </div>
      <div className="atlasPassport">
        <Plane size={16} /> Pasaport {p.stamps.length}/6{" "}
        {groups.map((g, j) => (
          <span
            key={g}
            title={g}
            style={{ background: p.stamps.includes(j) ? bands[j] : undefined }}
          />
        ))}
      </div>
      {panel !== null && (
        <Sheet
          title={
            panel === "history"
              ? "Seyir günlüğü"
              : panel === "trade"
                ? "Takas öner"
                : panel === "assets"
                  ? "Mülklerim"
                  : s.icon + " " + s.name
          }
          close={close}
        >
          {panel === "trade" ? (
            <Offer v={v} names={names} send={send} />
          ) : panel === "history" ? (
            v.log.length ? (
              v.log.map((x, j) => (
                <div key={j}>
                  <b style={{ color: colors[x.seat] }}>{names[x.seat]}</b> ·{" "}
                  {x.text}
                </div>
              ))
            ) : (
              "Henüz hareket yok."
            )
          ) : panel === "assets" ? (
            <>
              <strong>
                {p.cash} kredi · {worth(v, i)} toplam servet
              </strong>
              {properties.length
                ? properties.map((j) => (
                    <button key={j} onClick={() => open(j)}>
                      {route[j].icon} {route[j].name} ·{" "}
                      {v.lots[j].pledged ? "İpotek" : route[j].price}
                    </button>
                  ))
                : "Henüz mülkün yok."}
              <div>
                Pasaport ·{" "}
                {p.stamps.map((j) => groups[j]).join(", ") || "Henüz damga yok"}
              </div>
              <div>Gümrük kartı · {p.passes}</div>
            </>
          ) : (
            <>
              <div>
                {s.kind === "land"
                  ? groups[s.group] +
                    " · Üç ülkeyi topla ve eşit şekilde geliştir. Bina bedeli " +
                    buildPrice(k) +
                    "."
                  : s.kind === "tax"
                    ? k === 19
                      ? "125 kredi vergi."
                      : "40 kredi ve bina başına 18 kredi."
                    : info[s.kind]}
              </div>
              {s.price > 0 && (
                <>
                  <div>Değer · {s.price} kr</div>
                  <div>
                    {l.owner === -1
                      ? "Sahipsiz"
                      : names[l.owner] +
                        " · " +
                        (l.pledged
                          ? "İpotekli"
                          : "Kira " + rent(v, k) + " kr") +
                        (l.level === 4
                          ? " · Otel"
                          : l.level
                            ? " · " + l.level + " ev"
                            : "")}
                  </div>
                  {canManage && l.owner === i && (
                    <>
                      {phase !== "buy" && canBuild(v, k) && (
                        <button
                          disabled={p.cash < buildPrice(k)}
                          onClick={() => send({ type: "build", k })}
                        >
                          {l.level === 3 ? "Otel" : "Ev"} kur · {buildPrice(k)}
                        </button>
                      )}
                      {canSell(v, k) && (
                        <button onClick={() => send({ type: "sell", k })}>
                          Bina sat · +{buildPrice(k) / 2}
                        </button>
                      )}
                      {tradable(v, i, k) && (
                        <button onClick={() => send({ type: "mortgage", k })}>
                          İpotek et · +{loan(k)}
                        </button>
                      )}
                      {phase !== "buy" && l.pledged && (
                        <button
                          disabled={p.cash < release(k)}
                          onClick={() => send({ type: "redeem", k })}
                        >
                          İpoteği kaldır · {release(k)}
                        </button>
                      )}
                      {flights(v).includes(k) && (
                        <button onClick={() => send({ type: "fly", k })}>
                          Buraya uç
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
        </Sheet>
      )}
    </div>
  );
}
