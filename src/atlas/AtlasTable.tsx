import {
  useRef,
  useState,
  useEffect,
  useLayoutEffect,
  type ReactNode,
  type CSSProperties,
} from "react";
import { m, useReducedMotion } from "framer-motion";
import {
  ArrowLeftRight,
  Check,
  Pencil,
  Plus,
  ArrowLeft,
  MoveHorizontal,
  SendHorizontal,
  BookOpen,
  BriefcaseBusiness,
  X,
  Plane,
  TreePalm,
  Zap,
  Droplet,
  LockKeyhole,
  ShieldAlert,
  FlagTriangleRight,
  Gift,
  MessageCircleQuestion,
  ReceiptText,
  Gem,
  House,
  Building2,
} from "lucide-react";
import { Avatar } from "../art";
import { socket } from "../connection";
import type { Props } from "../Arena";
import type { AtlasAction } from "./game";
import {
  type Deal,
  type PendingTrade,
  paired,
  grouped,
  type AtlasView,
  boardFor,
  money,
  groupsFor,
  colors,
  bands,
  rentTable,
  companyRates,
  loan,
  release,
  canBuild,
  canOffer,
  type Stop,
  canSell,
  buildPrice,
  flights,
  minimum,
  tradable,
  canMortgage,
  worth,
} from "./map";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-ext-700.css";
import "./atlas.css";
import { preloadCoins } from "../audio";
import { position, pawnPoint, useJourney } from "./useJourney";
import { AtlasResults } from "./AtlasResults";
function Die({ n, animate }: { n: number; animate: boolean }) {
  return (
    <div
      className={"atlasDie" + (animate ? " tumble" : "")}
      style={{ backgroundPositionY: (n - 1) * 20 + "%" }}
      aria-label={n + " geldi"}
      role="img"
    />
  );
}
function Marker({ stop }: { stop: Stop }) {
  if (stop.kind === "land")
    return <img className="atlasFlag" alt="" src={"/atlas/" + stop.image} />;
  const Icon = {
    airport: Plane,
    rest: TreePalm,
    energy: stop.image === "water" ? Droplet : Zap,
    customs: LockKeyhole,
    inspection: ShieldAlert,
    start: FlagTriangleRight,
    treasure: Gift,
    post: MessageCircleQuestion,
    tax: stop.tax === "income" ? ReceiptText : Gem,
  }[stop.kind];
  return <Icon className="atlasMarker" aria-hidden />;
}
function Sheet({
  title,
  close,
  children,
  anchor,
  property,
}: {
  anchor?: HTMLElement;
  property?: Stop;
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  useLayoutEffect(() => {
    const d = ref.current!;
    function place() {
      d.style.removeProperty("inset");
      d.style.removeProperty("margin");
      if (!property || !anchor || innerWidth < 700) return;
      const box = anchor.getBoundingClientRect(),
        w = d.offsetWidth,
        h = d.offsetHeight;
      const side = anchor.dataset.side;
      const x =
        side === "left"
          ? box.right + 20
          : side === "right"
            ? box.left - w - 20
            : box.left + (box.width - w) / 2;
      const y =
        side === "top"
          ? box.bottom + 20
          : side === "bottom"
            ? box.top - h - 20
            : box.top + (box.height - h) / 2;
      d.style.inset =
        Math.max(12, Math.min(innerHeight - h - 12, y)) +
        "px auto auto " +
        Math.max(12, Math.min(innerWidth - w - 12, x)) +
        "px";
      d.style.margin = "0";
    }
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [anchor, property]);
  return (
    <dialog
      className="atlasSheet"
      data-property={property?.kind}
      style={
        property?.kind === "land"
          ? ({
              "--flag": "url(/atlas/" + property.image + ")",
            } as CSSProperties)
          : undefined
      }
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="atlasLine">
          <strong>
            {property && <Marker stop={property} />}
            {title}
          </strong>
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
type Entry = AtlasView["log"][number];
type People = { names: string[]; avatars?: number[] };
function Person({ names, avatars, seat }: People & { seat: number }) {
  return (
    <span className="atlasPerson">
      <i>
        <Avatar n={avatars?.[seat]} size={22} />
      </i>
      <b>{names[seat]}</b>
    </span>
  );
}

function Offer({
  v,
  i,
  send,
  record: history,
  pending,
  ...people
}: People & {
  v: AtlasView;
  i: number;
  send: Send;
  record?: Entry;
  pending?: PendingTrade;
}) {
  const route = boardFor(v);
  const [draft, set] = useState<Deal>();
  const record = history ?? (!draft ? pending : undefined);
  const from = record?.from ?? i;
  const ready = v.phase !== "auction" && v.phase !== "debt";
  const mayOffer = pending ? ready : canOffer(v, i);
  const d = record?.deal ?? draft;
  if (!d)
    return (
      <div className="atlasPick">
        <p>Takas yapmak istediğin oyuncuyu seç</p>
        {v.order
          .filter((j) => j !== i && !v.players[j].out && !paired(v, i, j))
          .map((j) => (
            <button
              key={j}
              style={{ "--tint": colors[j] } as CSSProperties}
              onClick={() => set({ to: j, give: [], take: [], pay: 0, ask: 0 })}
            >
              <Person {...people} seat={j} />
            </button>
          ))}
      </div>
    );
  const valid =
    d.give.every((k) => tradable(v, from, k)) &&
    d.take.every((k) => tradable(v, d.to, k)) &&
    !v.players[d.to].out;
  const canSend =
    valid &&
    (pending || !paired(v, from, d.to)) &&
    mayOffer &&
    d.take.length + d.give.length > 0 &&
    d.pay <= v.players[from].cash &&
    d.ask <= v.players[d.to].cash;
  return (
    <div className="atlasOffer" data-review={!!record || undefined}>
      <div className="atlasSides">
        {(["give", "take"] as const).map((side, index) => {
          const seat = index === 0 ? from : d.to,
            key = index === 0 ? "pay" : "ask",
            max = record?.balances?.[index] ?? v.players[seat].cash;
          const lots = grouped(
            v,
            record
              ? d[side]
              : route.flatMap((_, k) => (tradable(v, seat, k) ? [k] : [])),
          );
          const change = (x: number) =>
            set({
              ...d,
              pay: 0,
              ask: 0,
              [key]: Math.max(0, Math.min(max, Math.floor(x))),
            });
          return (
            <div key={side} className="atlasGroup">
              <Person {...people} seat={seat} />
              <div className="atlasAmount">
                <input
                  aria-label={people.names[seat] + " nakit"}
                  type="range"
                  disabled={!!record}
                  min={0}
                  max={max}
                  value={d[key]}
                  style={
                    {
                      "--fill": (100 * d[key]) / Math.max(1, max) + "%",
                    } as CSSProperties
                  }
                  onChange={(e) => change(+e.target.value)}
                />
                <div>
                  <small>0</small>
                  {record ? (
                    <b>{money(d[key])}</b>
                  ) : (
                    <label>
                      <input
                        aria-label={people.names[seat] + " tutar"}
                        type="number"
                        min={0}
                        max={max}
                        value={d[key] || ""}
                        placeholder="0"
                        onChange={(e) => change(+e.target.value)}
                      />
                      $
                    </label>
                  )}
                  <small>{max}</small>
                </div>
              </div>
              <div className="atlasChoices">
                {lots.map((k) => {
                  const selected = d[side].includes(k);
                  const content = (
                    <>
                      <Marker stop={route[k]} />
                      <span>
                        {route[k].name}
                        {(record
                          ? record.mortgages?.includes(k)
                          : v.lots[k].pledged) && (
                          <span className="atlasMortgage">
                            İpotekli · Kaldırma {money(release(v, k))}
                          </span>
                        )}
                      </span>
                      <small>{money(route[k].price)}</small>
                    </>
                  );
                  return record ? (
                    <div key={k}>{content}</div>
                  ) : (
                    <label key={k}>
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={() =>
                          set({
                            ...d,
                            [side]: selected
                              ? d[side].filter((n) => n !== k)
                              : [...d[side], k],
                          })
                        }
                      />
                      {content}
                    </label>
                  );
                })}
                {!record && !lots.length && (
                  <small>Takasa uygun mülk yok</small>
                )}
              </div>
            </div>
          );
        })}
        <div className="atlasExchange">
          <MoveHorizontal aria-hidden />
        </div>
      </div>
      {pending && !draft ? (
        <div className="atlasDecision">
          {i === d.to ? (
            <>
              <button
                disabled={!ready}
                onClick={() => send({ type: "accept", id: pending.id })}
              >
                <Check />
                Kabul et
              </button>
              <button onClick={() => send({ type: "reject", id: pending.id })}>
                <X />
                Reddet
              </button>
              <button
                onClick={() =>
                  set({
                    to: from,
                    give: d.take,
                    take: d.give,
                    pay: d.ask,
                    ask: d.pay,
                  })
                }
              >
                <Pencil />
                Karşı teklif
              </button>
              {!ready && (
                <small>İhale veya borç işlemi bitince kabul edebilirsin.</small>
              )}
            </>
          ) : i === from ? (
            <button onClick={() => send({ type: "withdraw", id: pending.id })}>
              Teklifi geri çek
            </button>
          ) : (
            <small>Yanıt bekleniyor</small>
          )}
        </div>
      ) : history ? (
        <small>
          {history.cue === "accept"
            ? "Takas kabul edildi"
            : history.withdrawn
              ? "Teklif geri çekildi"
              : "Takas reddedildi"}
        </small>
      ) : (
        <>
          {!valid && (
            <small role="alert">Mülkler değişti. Oyuncuyu yeniden seç.</small>
          )}
          {!mayOffer && (
            <small>Devam eden işlem bitince teklif gönderebilirsin.</small>
          )}
          <div className="atlasOfferActions">
            <button
              aria-label={pending ? "Teklife dön" : "Oyuncu değiştir"}
              title="Oyuncu değiştir"
              onClick={() => set(undefined)}
            >
              <ArrowLeft />
            </button>
            <button
              className="atlasPrimary"
              disabled={!canSend}
              onClick={() =>
                send({ type: "offer", deal: d, counter: pending?.id })
              }
            >
              <SendHorizontal />
              {pending ? "Karşı teklif gönder" : "Teklif gönder"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
const info: Record<string, string> = {
  treasure: "Kasadan $50, $100 veya $150 al.",
  start: "Geçince $200, zarla tam üzerine gelince $300 kazanırsın.",
  inspection: "Doğrudan hapse git.",
  customs: "Çift atarak ilerle veya $60 ödeyip sıranı bitir.",
  post: "Sürpriz bir yolculuk, gelir veya ceza.",
};
function PropertyRates({
  v,
  k,
  owner,
}: {
  v: AtlasView;
  k: number;
  owner?: string;
}) {
  const s = boardFor(v)[k],
    lot = v.lots[k];
  const { amounts, active, current, doubled, multiplier } = rentTable(v, k);
  const labels =
    s.kind === "land"
      ? ["Binasız", "1 ev", "2 ev", "3 ev", "4 ev", "Otel"]
      : s.kind === "airport"
        ? amounts.map((_, i) => i + 1 + " havalimanı")
        : companyRates.map(
            (rate, i) => i + 1 + " şirket · " + rate + " × zar toplamı",
          );
  return (
    <div className="atlasRates">
      <table>
        <thead>
          <tr>
            <th>{s.kind === "land" ? "Yapı" : "Mülk sayısı"}</th>
            <th>Kira</th>
          </tr>
        </thead>
        <tbody>
          {amounts.map((amount, i) => (
            <tr
              key={i}
              data-current={
                (!!owner && i === active && current > 0) || undefined
              }
            >
              <td>{labels[i]}</td>
              <td>{money(amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {s.kind === "energy" && (
        <small>
          Zar toplamı · {v.dice[0]} + {v.dice[1]} = {v.dice[0] + v.dice[1]}
        </small>
      )}
      {doubled && <small>Tam set · Binasız kira iki katına çıktı.</small>}
      {multiplier > 1 && (
        <small>
          Artan kira · +%{Math.round((multiplier - 1) * 100)} dahil · Üst sınır
          $2000
        </small>
      )}
      <div className="atlasCosts">
        <span>
          Fiyat<b>{money(s.price)}</b>
        </span>
        {s.kind === "land" && (
          <>
            <span>
              <House /> Ev<b>{money(buildPrice(v, k))}</b>
            </span>
            <span>
              <Building2 /> Otel<b>{money(buildPrice(v, k))}</b>
            </span>
          </>
        )}
      </div>
      {owner && (
        <strong>
          {owner} ·{" "}
          {lot.pledged
            ? "İpotekli"
            : current
              ? "Kira " + money(current)
              : "Hapiste · Kira alınmaz"}
        </strong>
      )}
      {s.kind === "airport" && (
        <small>Kendi havalimanların arasında turda bir kez uçabilirsin.</small>
      )}
    </div>
  );
}
function Journal({
  v,
  show,
  ...people
}: People & { v: AtlasView; show: (entry: Entry) => void }) {
  const route = boardFor(v);
  return (
    <div
      className="atlasJournal"
      tabIndex={0}
      role="region"
      aria-label="Oyun geçmişi"
    >
      {v.log.map((x) => {
        const lot = x.lot === undefined ? undefined : route[x.lot];
        return (
          <div key={x.id} title={new Date(x.at).toLocaleTimeString("tr-TR")}>
            <Person {...people} seat={x.seat} />
            {x.deal && x.from !== undefined ? (
              <>
                {x.withdrawn ? (
                  <Person {...people} seat={x.deal.to} />
                ) : (
                  <Person {...people} seat={x.from} />
                )}{" "}
                {x.withdrawn ? "için" : "tarafından gönderilen"}
                <button onClick={() => show(x)}>takas teklifini</button>
                {x.cue === "accept"
                  ? "kabul etti"
                  : x.withdrawn
                    ? "geri çekti"
                    : "reddetti"}
              </>
            ) : (
              <>
                {x.recipient !== undefined && (
                  <>
                    → <Person {...people} seat={x.recipient} />
                  </>
                )}
                {lot && <Marker stop={lot} />}
                <span>{x.text}</span>
              </>
            )}
          </div>
        );
      })}
      <div>Oyun başladı · Tüm ülkeleri gez, $360 kazan</div>
    </div>
  );
}
export default function AtlasTable({ r, i, names, avatars, profiles }: Props) {
  useEffect(() => {
    void preloadCoins();
  }, []);
  const b = r.board,
    reduce = !!useReducedMotion(),
    pawn = useRef<HTMLSpanElement>(null),
    frame = useJourney(b.atlas!, reduce, pawn),
    live = b.atlas!,
    v = frame?.view ?? live,
    route = boardFor(v),
    n = route.length / 4,
    groups = groupsFor(v),
    p = v.players[i],
    mine = !frame && v.actor === i,
    phase = v.phase,
    current = v.players[v.turn],
    place = route[current.at],
    q = v.auction;
  const anchor = useRef<HTMLElement | undefined>(undefined);
  const [zoom, setZoom] = useState(false);
  const [panel, open] = useState<
    number | "trade" | "history" | "assets" | Entry | { pending: number } | null
  >(null);
  const tradePanel =
    panel && typeof panel === "object" && "pending" in panel
      ? panel.pending
      : undefined;
  const pending = live.trades.find((t) => t.id === tradePanel);
  const seen = useRef(0);
  const initialRevision = useRef(b.revision);
  const close = () => {
    anchor.current = undefined;
    open(null);
  };
  useLayoutEffect(() => {
    open((prev) => {
      if (phase === "end") return null;
      if (prev && typeof prev === "object" && "pending" in prev) return prev;
      if (prev === "trade") return prev;
      return mine ? null : prev;
    });
    if (mine) setZoom(false);
  }, [v.turn, phase, v.actor, mine]);
  useLayoutEffect(() => {
    if (frame) return;
    if (tradePanel !== undefined && !pending) open(null);
    const incoming = live.trades.find(
      (t) => t.deal.to === i && t.id > seen.current,
    );
    if (incoming) {
      seen.current = incoming.id;
      if (panel === null || (tradePanel !== undefined && !pending))
        open({ pending: incoming.id });
    }
  }, [live.trades, i, frame, tradePanel, pending, panel]);
  const send: Send = (atlas) => {
    const trade = ["offer", "accept", "reject", "withdraw"].includes(
      atlas.type,
    );
    if ((frame && !trade) || !socket.connected) return;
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
    canTrade = canOffer(live, i);
  const properties = grouped(
    v,
    v.lots.flatMap((l, k) => (l.owner === i ? [k] : [])),
  );
  const k = typeof panel === "number" ? panel : 0,
    s = route[k],
    l = v.lots[k];
  const state = {
    roll: v.rules.board === "coast" ? "Büyük Dünya" : "Klasik",
    buy: "Satın alma",
    manage: "Mülk yönetimi",
    debt: "Borç",

    auction: "Açık artırma",
    end: "Sonuç",
  }[phase];
  return (
    <div
      className="atlas"
      data-stage={frame?.stage}
      data-phase={frame ? "moving" : phase}
      data-roll={v.rollId}
    >
      {v.results && (
        <AtlasResults
          v={v}
          stats={v.results}
          names={names}
          avatars={avatars}
          winner={b.winners[0]}
        />
      )}
      <div className="atlasTop">
        {state} {v.rules.vacation && <small>Tatil · {money(v.pot)}</small>}
      </div>
      <div className="atlasPlayers">
        {v.order.map((j) => {
          const x = v.players[j];
          return (
            <div
              key={j}
              data-active={(v.actor === j && phase !== "end") || undefined}
              style={{ "--pawn": colors[j] } as CSSProperties}
            >
              {x.sleeping && <strong aria-label="Tatilde">Zz</strong>}
              {profiles?.[j] ?? <>
                <Avatar n={avatars?.[j]} size={34} />
                <b>{j === i ? "Sen" : names[j]}</b>
              </>}
              <div className="atlasBalance">
                <span data-out={x.out || undefined}>
                  {x.out ? "Elendi" : money(x.cash)}
                </span>
                {initialRevision.current !== b.revision &&
                  v.changes.map(
                    ({ seat, amount }, index) =>
                      seat === j && (
                        <m.em
                          key={b.revision + "-" + index}
                          initial={reduce ? false : { y: 4, opacity: 0 }}
                          animate={{ y: 0, opacity: 1 }}
                          data-income={amount > 0}
                        >
                          {amount > 0 ? "+" : ""}
                          {money(amount)}
                        </m.em>
                      ),
                  )}
              </div>
            </div>
          );
        })}
      </div>
      <button
        className="atlasZoom"
        aria-pressed={zoom}
        onClick={() => setZoom(!zoom)}
      >
        {zoom ? "Tahtayı küçült" : "Tahtayı büyüt"}
      </button>
      <div className="atlasViewport" data-zoom={zoom || undefined}>
        <div
          className="atlasMap"
          data-large={n > 10 || undefined}
          style={{ "--inner": n - 1 } as CSSProperties}
        >
          {route.map((a, j) => {
            const [col, row] = position(j, n),
              h = v.lots[j],
              owner = colors[h.owner];
            return (
              <button
                key={j}
                className="atlasStop"
                style={
                  {
                    gridArea: row + 1 + " / " + (col + 1),
                    "--owner": owner,

                    "--photo":
                      a.kind === "land" ? `url(/atlas/${a.image})` : undefined,
                  } as CSSProperties
                }
                aria-label={a.name + (owner ? " · " + names[h.owner] : "")}
                aria-description={
                  owner
                    ? h.pledged
                      ? "İpotek"
                      : h.level === 5
                        ? "Otel"
                        : h.level + " ev"
                    : undefined
                }
                data-kind={a.kind}
                data-marker={a.kind === "land" ? undefined : a.image}
                data-long={
                  (a.kind === "land" && a.name.length >= 10) || undefined
                }
                data-side={
                  j % n === 0
                    ? "corner"
                    : ["top", "right", "bottom", "left"][Math.floor(j / n)]
                }
                data-owned={!!owner || undefined}
                onClick={(e) => {
                  anchor.current = e.currentTarget;
                  open(j);
                }}
              >
                <div className="atlasFace">
                  <Marker stop={a} />
                  <b>{a.kind === "airport" ? a.name.split(" ")[0] : a.name}</b>
                  <m.small
                    key={h.owner}
                    initial={reduce ? false : { scale: 0.9 }}
                    animate={{ scale: 1 }}
                  >
                    {owner ? (
                      h.pledged ? (
                        "İpotek"
                      ) : h.level === 5 ? (
                        <Building2 aria-label="Otel" />
                      ) : h.level ? (
                        <>
                          {h.level > 1 && h.level}
                          <House aria-label="Ev" />
                        </>
                      ) : null
                    ) : a.kind === "tax" ? (
                      a.tax === "income" ? (
                        "%10"
                      ) : (
                        "$75"
                      )
                    ) : a.price ? (
                      money(a.price)
                    ) : a.kind === "rest" && v.rules.vacation ? (
                      money(v.pot)
                    ) : (
                      ""
                    )}
                  </m.small>
                </div>
              </button>
            );
          })}
          {v.players.map((x, j) => {
            return (
              !x.out && (
                <span
                  data-at={x.at}
                  data-seat={j}
                  className="atlasPawn"
                  key={j}
                  ref={j === b.atlas!.roller ? pawn : undefined}
                  style={pawnPoint(v, j, x.at, true)}
                >
                  <Avatar n={avatars?.[j]} size={22} />
                  {x.sleeping && <strong className="atlasSleep" aria-label="Tatilde">Zz</strong>}
                </span>
              )
            );
          })}
          <div className="atlasHub">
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

            <div className="atlasDice" key={v.rollId}>
              {v.dice.map((n, j) => (
                <Die n={n} key={j} animate={!!frame && !reduce} />
              ))}
            </div>
            <strong>
              {frame
                ? frame.stage === "cast"
                  ? "Zar atılıyor…"
                  : frame.stage === "result"
                    ? v.dice.join(" + ") + " = " + (v.dice[0] + v.dice[1])
                    : frame.stage === "stop"
                      ? place.name +
                        " → " +
                        route[b.atlas!.players[v.roller].at].name
                      : v.dice.join(" + ") + " = " + (v.dice[0] + v.dice[1])
                : q
                  ? "İhale · " + place.name + " · " + money(q.price)
                  : place.name +
                    (phase === "buy" ? " · " + money(place.price) : "")}
            </strong>
            <div className="atlasNews">
              {q
                ? q.leader < 0
                  ? "İlk teklif $10"
                  : "Lider · " + names[q.leader]
                : current.held && phase === "roll"
                  ? "Hapis · Çift at veya $60 öde"
                  : null}
            </div>
            {mine && (
              <div className="atlasActions">
                {phase === "roll" && (
                  <>
                    {!!p.held && (
                      <button
                        disabled={p.cash < 60}
                        onClick={() => send({ type: "release" })}
                      >
                        Çık · $60 (sıra biter)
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
                      onClick={() => send({ type: v.bonus ? "roll" : "end" })}
                    >
                      {v.bonus ? "Tekrar zar at" : "Sırayı bitir"}
                    </button>
                  </>
                )}
                {phase === "debt" && (
                  <>
                    <button onClick={() => open("assets")}>
                      Borcu kapat · {money(-p.cash)}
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
                        {money(amount)}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
            <div className="atlasHistorySpace">
              <Journal v={v} avatars={avatars} names={names} show={open} />
            </div>
          </div>
        </div>
      </div>
      <section className="atlasTrades">
        <div className="atlasTradeHead">
          Takaslar
          <button
            aria-label="Takas"
            disabled={!canTrade}
            onClick={() => open("trade")}
          >
            <Plus />
            Oluştur
          </button>
        </div>
        {live.trades.map((t) => (
          <button
            className="atlasPending"
            key={t.id}
            data-incoming={t.deal.to === i || undefined}
            onClick={() => open({ pending: t.id })}
          >
            <Person names={names} avatars={avatars} seat={t.from} />
            <MoveHorizontal />
            <Person names={names} avatars={avatars} seat={t.deal.to} />
          </button>
        ))}
      </section>
      <div className="atlasTools">
        <button onClick={() => open("assets")}>
          <BriefcaseBusiness /> Mülkler · {properties.length}
        </button>
        <button onClick={() => open("history")}>
          <BookOpen /> Günlük
        </button>
      </div>
      <div className="atlasOwned">
        {properties.map((j) => (
          <button key={j} onClick={() => open(j)}>
            <Marker stop={route[j]} />
            {route[j].name}
          </button>
        ))}
      </div>
      <div className="atlasPassport">
        {mine && (phase === "roll" || phase === "manage") && (
          <button
            className="atlasQuit"
            onClick={() => {
              if (
                confirm(
                  "Mülklerin bankaya dönecek. Oyundan çekilmek istiyor musun?",
                )
              )
                send({ type: "bankrupt" });
            }}
          >
            Çekil
          </button>
        )}
        <button
          className="passportInfo"
          title="Ziyaret ettiğin farklı ülkeler"
          onClick={() => open("assets")}
        >
          Pasaport {p.stamps.length}/{groups.length}
        </button>
        {groups.map((g, j) => (
          <span
            key={g}
            title={g}
            style={{ background: p.stamps.includes(j) ? bands[j] : undefined }}
          />
        ))}
      </div>
      {panel !== null && (tradePanel === undefined || pending) && (
        <Sheet
          anchor={anchor.current}
          property={typeof panel === "number" && s.price ? s : undefined}
          title={
            pending
              ? "Takas teklifi"
              : typeof panel === "object"
                ? "Takas ayrıntıları"
                : panel === "history"
                  ? "Oyun geçmişi"
                  : panel === "trade"
                    ? "Takas öner"
                    : panel === "assets"
                      ? "Mülklerim"
                      : s.name
          }
          close={close}
        >
          {typeof panel === "object" || panel === "trade" ? (
            <Offer
              key={pending?.id ?? "new"}
              pending={pending}
              i={i}
              v={live}
              names={names}
              avatars={avatars}
              send={send}
              record={
                typeof panel === "object" && "cue" in panel ? panel : undefined
              }
            />
          ) : panel === "history" ? (
            <Journal v={v} avatars={avatars} names={names} show={open} />
          ) : panel === "assets" ? (
            <>
              <strong>
                {money(p.cash)} · {money(worth(v, i))} toplam servet
              </strong>
              {properties.length
                ? properties.map((j) => (
                    <button key={j} onClick={() => open(j)}>
                      {route[j].name} ·{" "}
                      {v.lots[j].pledged ? "İpotek" : money(route[j].price)}
                    </button>
                  ))
                : "Henüz mülkün yok."}
              <div>
                Pasaport ·{" "}
                {p.stamps.map((j) => groups[j]).join(", ") || "Henüz damga yok"}
              </div>
              <small>
                Bir ülkenin şehrine ilk kez geldiğinde damga alırsın. Satın alma
                gerekmez. Tüm ülkeleri gezince $360 kazanırsın ve damgalar
                sıfırlanır.
              </small>

            </>
          ) : (
            <>
              {!s.price && (
                <div>
                  {s.kind === "rest"
                    ? v.rules.vacation
                      ? "Bir tur dinlenirsin. Tatil kasası · " + money(v.pot)
                      : "Bir tur dinlenirsin."
                    : s.kind === "tax"
                      ? s.tax === "income"
                        ? "Nakit bakiyenin %10’unu öde."
                        : "$75 öde."
                      : v.rules.vacation && s.kind === "treasure"
                        ? "Hazine ödülü tatil kasasına eklenir."
                        : v.rules.vacation && s.kind === "post"
                          ? "Sürpriz ödülleri ve ödediğin kart cezaları tatil kasasına eklenir."
                          : info[s.kind]}
                </div>
              )}
              {s.price > 0 && (
                <>
                  <PropertyRates v={v} k={k} owner={names[l.owner]} />
                  {canManage && l.owner === i && (
                    <div className="atlasLotActions">
                      {phase !== "buy" && canBuild(v, k) && (
                        <button
                          disabled={p.cash < buildPrice(v, k)}
                          onClick={() => send({ type: "build", k })}
                        >
                          {l.level === 4 ? "Otel" : "Ev"} kur ·{" "}
                          {money(buildPrice(v, k))}
                        </button>
                      )}
                      {canSell(v, k) && (
                        <button onClick={() => send({ type: "sell", k })}>
                          Bina sat · +{money(buildPrice(v, k) / 2)}
                        </button>
                      )}
                      {canMortgage(v, i, k) && (
                        <button onClick={() => send({ type: "mortgage", k })}>
                          İpotek et · +{money(loan(v, k))}
                        </button>
                      )}
                      {phase !== "buy" && l.pledged && (
                        <button
                          disabled={p.cash < release(v, k)}
                          onClick={() => send({ type: "redeem", k })}
                        >
                          İpoteği kaldır · {money(release(v, k))}
                        </button>
                      )}
                      {flights(v).includes(k) && (
                        <button onClick={() => send({ type: "fly", k })}>
                          Buraya uç
                        </button>
                      )}
                    </div>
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
