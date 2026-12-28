import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  DndContext,
  PointerSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { ArrowRight, ChevronDown } from "lucide-react";
import type { Card, CardAction, Color, RenkView } from "./original/shared";
import { m as motion, useReducedMotion } from "framer-motion";
import { UnoFace } from "./original/OpponentHand";

import { socket } from "./connection";
import type { Props } from "./Arena";
import "./uno25.css";
const copy: Record<string, string> = {
  teamHand: "Takım arkadaşının kartları",
  red: "Kırmızı",
  green: "Yeşil",
  blue: "Mavi",
  yellow: "Sarı",
  skipTurn: "Atla",
  reverse: "Yön değiştir",
  draw2: "İki çek",
  wild: "Joker",
  wild4: "Dört çek",
  clockwise: "Saat yönü",
  counterclockwise: "Saat yönünün tersi",
  drawCard: "Kart çek",
  deck: "Deste",
  discardPile: "Atılanlar",
  challengeWon: "İtiraz kabul edildi · +4 oynayan dört kart çeker",
  challengeLost: "İtiraz reddedildi · Altı kart çek",
  penaltyTotal: "Ceza",
  penaltyRespond: "Yanıt bekleniyor",
  penaltyDraw: "Kart çek",
  challenge: "İtiraz et",
  chooseColor: "Renk seç",
  pass: "Pas geç",
  playCard: "Oyna",
  yourHand: "Elin",
  compactHand: "Daralt",
  expandHand: "Genişlet",
  moveTile: "Kartı seçip Oyna düğmesine bas",
  cardMoved: "Kart taşındı",
  cardMoveCanceled: "Taşıma iptal edildi",
  round_over: "El bitti",
  action_sending: "Gönderiliyor",
  not_your_turn: "Sıra sende değil",
  penalty_pending: "Önce cezayı yanıtla",
  color_required: "Önce renk seç",
  onlyDrawnCard: "Yalnız çektiğin kartı oynayabilirsin",
  invalid_card: "Aynı renk, sayı veya eylemi seç",
};
function t(key: string, options?: { name?: string; count?: number }) {
  return (
    (copy[key] ?? key) +
    (options?.name ? " · " + options.name : "") +
    (options?.count ? " · " + options.count : "")
  );
}
function Dialog({
  title,
  onClose,
  children,
  className,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      className={className}
    >
      <h2>{title}</h2>
      {children}
      <button onClick={onClose}>İptal</button>
    </dialog>
  );
}
export default function Cards({ r, names, i, seats }: Props) {
  const [busy, set] = useState(false);
  const b = r.board,
    board = b.uno!;
  async function action(card: CardAction) {
    if (busy || !socket.connected) return false;
    set(true);
    try {
      return Boolean(
        await socket
          .timeout(4000)
          .emitWithAck(
            "action",
            "move",
            { kind: "card", card, step: b.step, revision: b.revision },
            r.id,
            r.round,
          ),
      );
    } catch {
      return false;
    } finally {
      set(false);
    }
  }
  useCardMotion(r, i);
  if (r.winner)
    return <p>{names.map((n, k) => n + " · " + b.scores[k]).join(" / ")}</p>;
  return (
    <div className="uno-game" data-turn={b.turn} data-version={b.revision}>
      <h2 aria-live="polite">
        {board.round}. el
      </h2>
      <RenkBoard
        board={board}
        room={{
          players: names.map((nickname, k) => ({ nickname, id: String(k) })),
        }}
        player={String(i)}
        action={action}
        busy={busy}
        seats={seats}
        effect={
          b.cardEvent?.missed != null ? names[b.cardEvent.missed] + " · UNO denmedi · +2" : b.cardEvent?.declared
            ? names[b.cardEvent.actor] + " · UNO!"
            : b.last === "play" && board.top.kind !== "number"
              ? names[b.cardEvent?.actor ?? 0] +
                " · " +
                t(board.top.kind === "skip" ? "skipTurn" : board.top.kind)
              : null
        }
        reconnecting={false}
      />
    </div>
  );
}
const colors: Color[] = ["red", "yellow", "green", "blue"];
function DragPiece({
  id,
  className,
  disabled,
  label,
  selected,
  onClick,
  children,
  title,
}: {
  id: string;
  className: string;
  disabled: boolean;
  label: string;
  selected?: boolean;
  onClick: () => void;
  children: ReactNode;
  title?: string;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id, disabled });
  const { setNodeRef: targetRef } = useDroppable({ id: "piece:" + id });
  const style: CSSProperties | undefined = transform
    ? {
        translate: `${Math.round(transform.x)}px ${Math.round(transform.y)}px`,
        zIndex: 4,
      }
    : undefined;
  return (
    <span className="piece-target" ref={targetRef}>
      <button
        type="button"
        ref={setNodeRef}
        data-piece-id={id}
        style={style}
        className={`${className} ${isDragging ? "dragging" : ""}`}
        {...attributes}
        {...listeners}
        aria-roledescription={undefined}
        aria-describedby={undefined}
        aria-disabled={undefined}
        aria-label={label}
        aria-pressed={selected}
        title={title ?? label}
        onClick={onClick}
      >
        {children}
      </button>
    </span>
  );
}

function DropZone({
  id,
  className = "",
  children,
}: {
  id: string;
  className?: string;
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      className={`${className} ${isOver ? "drop-over" : ""}`}
    >
      {children}
    </div>
  );
}

export function RenkBoard({
  board,
  room,
  player,
  action,
  busy,
  seats,
  effect,
  reconnecting,
}: {
  board: RenkView;
  room: { players: { id: string; nickname: string }[] };
  player: string;
  action: (value: CardAction, presented?: boolean) => Promise<boolean>;
  busy: boolean;
  seats: ReactNode;
  effect: ReactNode;
  reconnecting: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState<string | null>(null);
  const [wildChoice, setWild] = useState<{
    card: Card;
    version: number;
  } | null>(null);
  const wild = wildChoice?.version === board.version ? wildChoice.card : null;
  const [expanded, setExpanded] = useState(false);
  const [submitted, setSubmitted] = useState<{
    card: Card;
    version: number;
  } | null>(null);
  const pending =
    submitted?.version === board.version
      ? submitted.card
      : wild && wild.id !== board.top.id
        ? wild
        : null;
  const pendingNode = useRef<HTMLDivElement>(null);
  const handNode = useRef<HTMLDivElement>(null);
  const flightFrom = useRef<DOMRect | null>(null);
  const incomingFlight = useRef<{ id: string; animation: Animation } | null>(
    null,
  );
  const rollback = useRef<{ id: string; from: DOMRect } | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 5 },
    }),
  );
  const surface = useRef<HTMLDivElement>(null);
  const currentSelected = board.hand.find((card) => card.id === selected);
  const canPlay =
    currentSelected && board.playable.includes(currentSelected.id);
  const notice = board.declarationUntil !== undefined;
  const moveBusy = busy || notice;
  const [declared, setDeclare] = useState(-1);
  const turn = board.turn === player;
  const bluff =
    board.legal.includes("draw") &&
    board.hand.some((c) => c.color === board.color)
      ? board.hand.find((c) => c.kind === "wild4")
      : undefined;

  const opening = board.legal.includes("chooseColor");
  const whyUnavailable = board.swapPending
    ? "swap_pending"
    : board.roundResult
      ? "round_over"
      : busy
        ? "action_sending"
        : !turn
          ? "not_your_turn"
          : notice
            ? "declaration_window"
            : board.penalty
              ? "penalty_pending"
              : opening
                ? "color_required"
                : board.drawn
                  ? "onlyDrawnCard"
                  : "invalid_card";
  function describe(card: Card) {
    const penalty =
      card.kind === "draw2" ? " +2" : card.kind === "wild4" ? " +4" : "";
    return `${card.color ? t(card.color) + " · " : ""}${card.kind === "number" ? card.number : t(card.kind === "skip" ? "skipTurn" : card.kind)}${penalty}`;
  }
  function handPiece(id: string) {
    return handNode.current?.querySelector<HTMLElement>(
      `[data-piece-id="${CSS.escape(id)}"]`,
    );
  }

  useLayoutEffect(() => () => incomingFlight.current?.animation.cancel(), []);
  useLayoutEffect(() => {
    const flight = incomingFlight.current;
    if (
      flight &&
      (rollback.current || flight.id !== (pending ?? board.top).id)
    ) {
      flight.animation.cancel();
      incomingFlight.current = null;
    }
    const from = flightFrom.current;
    flightFrom.current = null;
    const restored = rollback.current;
    rollback.current = null;
    const node = pending
      ? pendingNode.current
      : restored && handPiece(restored.id);
    const origin = pending ? from : restored?.from;
    if (
      !node ||
      !origin ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const destination = node.getBoundingClientRect();
    const animation = node.animate(
      [
        {
          transform: `translate3d(${origin.x - destination.x}px, ${origin.y - destination.y}px, 0)`,
        },
        { transform: "none" },
      ],
      { duration: pending ? 145 : 180, easing: "cubic-bezier(.2,.7,.3,1)" },
    );
    if (pending) incomingFlight.current = { id: pending.id, animation };
  }, [pending, board.top]);

  function returnCard(id: string) {
    const from = pendingNode.current?.getBoundingClientRect();
    if (from) rollback.current = { id, from };
  }

  function submitPlay(card: Card, color?: Color) {
    setSubmitted({ card, version: board.version });
    void action(
      {
        type: "play",
        id: card.id,
        color,
        declare: declared === board.version,
        bluff: bluff?.id === card.id,
      },
      true,
    ).then((ok) => {
      if (!ok) {
        returnCard(card.id);
        setSubmitted((current) =>
          current?.card.id === card.id && current.version === board.version
            ? null
            : current,
        );
      }
    });
  }

  function playCard(card: Card, dropped = false) {
    if (moveBusy || !board.playable.includes(card.id)) return;
    if (!dropped)
      flightFrom.current = handPiece(card.id)?.getBoundingClientRect() ?? null;
    if (!card.color) {
      setWild({ card, version: board.version });
      return;
    }
    submitPlay(card);
  }
  // A fast touch can end before the library renders the last collision.
  const releasedOnPile = useRef(false);
  function onDragEnd({ active, over }: DragEndEvent) {
    if (over?.id !== "discard" && !releasedOnPile.current) return;
    const card = board.hand.find((item) => item.id === active.id);
    if (card) playCard(card, true);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={(args) => {
        const hits = pointerWithin(args);
        return hits.some(hit => hit.id === "discard") ? hits : rectIntersection(args);
      }}
      onDragEnd={onDragEnd}
      accessibility={{
        screenReaderInstructions: { draggable: t("moveTile") },
        announcements: {
          onDragStart: () => "",
          onDragOver: () => "",
          onDragEnd: () => t("cardMoved"),
          onDragCancel: () => t("cardMoveCanceled"),
        },
      }}
    >
      <div
        className="gameplay-board-grid"
        onPointerDownCapture={() => { releasedOnPile.current = false; }}
        onPointerUpCapture={(event) => {
          if (event.pointerType !== "touch" || !event.isPrimary) return;
          const pile = surface.current?.querySelector(".target-pile")?.getBoundingClientRect();
          releasedOnPile.current = !!pile && event.clientX >= pile.left &&
            event.clientX <= pile.right && event.clientY >= pile.top && event.clientY <= pile.bottom;
        }}
      >
        <div
          ref={surface}
          className="felt table-surface tabletop-felt renk-table"
          data-team-play={Boolean(board.teammate) || undefined}
          data-selecting-swap={board.legal.includes("chooseSwap") || undefined}
        >
          {seats}
          <motion.div
            className="table-direction renk-flow"
            role="img"
            aria-label={t(
              board.direction === 1 ? "clockwise" : "counterclockwise",
            )}
            key={`direction:${board.direction}`}
            initial={reducedMotion ? false : { opacity: 0.4, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <svg
              viewBox="0 0 300 190"
              aria-hidden="true"
              style={{ scale: board.direction === 1 ? "1 1" : "-1 1" }}
            >
              <path
                d="M55 58 C95 8 219 8 256 65 M245 133 C200 183 82 183 44 125"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                d="M232 62 L254 70 L256 47 M65 128 L43 120 L41 143"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                strokeLinejoin="round"
              />
            </svg>
            <span>
              {t(board.direction === 1 ? "clockwise" : "counterclockwise")}
            </span>
          </motion.div>
          {board.teammate && (
            <section className="uno-teammate" aria-label={t("teamHand")}>
              <strong>
                {t("teamHand")} ·{" "}
                {
                  room.players.find(
                    (seat) => seat.id === board.teammate?.player,
                  )?.nickname
                }
              </strong>
              <div
                className="uno-teammate-cards"
                tabIndex={0}
                role="group"
                aria-label={t("teamHand")}
              >
                {board.teammate.hand.map((card) => (
                  <motion.div
                    layout={!reducedMotion}
                    key={card.id}
                    className={`renk-card card-${card.color ?? "wild"}`}
                    role="img"
                    aria-label={describe(card)}
                  >
                    <UnoFace card={card} />
                  </motion.div>
                ))}
              </div>
            </section>
          )}
          {board.swapPending && board.legal.includes("chooseSwap") && (
            <p className="uno-seat-instruction" role="status">
              {t("sevenZeroDirect")}
            </p>
          )}
          <div className="table-center">
            <div className="table-pile">
              <button
                className="stock-card uno-back"
                onClick={() => action({ type: "draw" })}
                disabled={moveBusy || !board.legal.includes("draw")}
                title={t("drawCard")}
                aria-label={`${t("drawCard")} · ${board.stock}`}
              >
                <span aria-hidden="true">{board.stock}</span>
              </button>
              <small>
                {t(board.legal.includes("draw") ? "drawCard" : "deck")}
              </small>
            </div>
            <DropZone id="discard" className="table-pile target-pile">
              <div
                ref={pendingNode}
                className={`renk-card card-${(pending ?? board.top).color ?? "wild"}${pending ? " pending-discard" : ""}`}
                aria-label={describe(pending ?? board.top)}
                data-discard-id={pending ? undefined : board.top.id}
                data-pending-piece={pending?.id}
                role="img"
              >
                <UnoFace card={pending ?? board.top} />
              </div>
              <small>{t("discardPile")}</small>
            </DropZone>
          </div>
          {board.color && (
            <span className={`active-color color-${board.color}`}>
              {t(board.color)}
            </span>
          )}
          <div className="uno-effect-space">
            <div className="uno-effects" aria-live="polite">
              {effect}
            </div>
            {!effect && board.lastChallenge && (
              <p className="table-feedback" role="status">
                {t(
                  board.lastChallenge.succeeded
                    ? "challengeWon"
                    : "challengeLost",
                  {
                    name:
                      room.players.find(
                        ({ id }) => id === board.lastChallenge?.by,
                      )?.nickname ?? "",
                  },
                )}
              </p>
            )}
          </div>
        </div>

        <div className="gameplay-dock">
          {board.challengeProof && (
            <details>
              <summary>İtiraz · Oynandığı anda elde kalan kartlar</summary>
              {board.challengeProof.map(describe).join(" / ") || "El boş"}
            </details>
          )}
          {board.penalty && (
            <motion.div
              className="renk-penalty"
              role="status"
              key={`penalty-${board.penaltyCount}`}
              initial={{ opacity: 0.6, scale: reducedMotion ? 1 : 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: reducedMotion ? 0 : 0.16 }}
            >
              <strong>
                {t("penaltyTotal", { count: board.penaltyCount ?? 4 })}
              </strong>
              <small>
                {t("penaltyRespond", {
                  name: room.players.find((seat) => seat.id === board.turn)
                    ?.nickname,
                })}
              </small>
              {turn && board.playable.length > 0 && (
                <span>{t("penaltyStack")}</span>
              )}
            </motion.div>
          )}
          {notice && board.vulnerable !== player && (
            <p className="game-receipt" role="status">
              {t("declarationNotice")}
            </p>
          )}
          {turn && board.hand.length === 2 && (
            <small role="status">
              {declared === board.version
                ? "Kartını oynayınca UNO ilan edilecek"
                : "Tek karta düşmeden UNO! düğmesine bas."}
            </small>
          )}
          {board.legal.includes("declare") && (
            <strong role="alert">UNO de! Sonraki hamlede +2 kart alırsın.</strong>
          )}
          {board.hand.length === 1 && board.vulnerable !== player && (
            <small>Tek kart · İlan penceresi kapalı</small>
          )}
          <div className="play-controls uno-controls flex">
            {turn && board.hand.length === 2 && (
              <button
                className="primary"
                aria-pressed={declared === board.version}
                onClick={() =>
                  setDeclare(declared === board.version ? -1 : board.version)
                }
              >
                UNO!
              </button>
            )}
            {board.legal.includes("declare") && (
              <button
                className="primary"
                onClick={() => action({ type: "declare" })}
              >
                UNO!
              </button>
            )}
            {board.legal.includes("catch") && (
              <button onClick={() => action({ type: "catch" })}>
                Yakala · +2
              </button>
            )}
            {bluff && (
              <button
                onClick={() => setWild({ card: bluff, version: board.version })}
              >
                +4 blöfü · itirazda 4 çekersin
              </button>
            )}
            {board.legal.includes("draw") && (
              <button
                type="button"
                className="button secondary thumb-action"
                disabled={moveBusy}
                onClick={() => action({ type: "draw" })}
              >
                {t("drawCard")}
              </button>
            )}
            {board.legal.includes("pass") && (
              <button
                className="button secondary"
                disabled={moveBusy}
                onClick={() => action({ type: "pass" })}
              >
                <ArrowRight size={17} />
                {t("pass")}
              </button>
            )}
            {board.legal.includes("accept") && (
              <button
                className="button primary"
                disabled={moveBusy}
                onClick={() => action({ type: "accept" })}
              >
                {board.penaltyCount
                  ? t("penaltyDraw", { count: board.penaltyCount })
                  : t("acceptPenalty")}
              </button>
            )}
            {board.legal.includes("challenge") && (
              <button
                className="button secondary"
                disabled={moveBusy}
                onClick={() => action({ type: "challenge" })}
              >
                {t("challenge")}
              </button>
            )}
            {opening && (
              <button
                className="button primary"
                disabled={moveBusy}
                onClick={() =>
                  setWild({ card: board.top, version: board.version })
                }
              >
                {t("chooseColor")}
              </button>
            )}
            {canPlay && (
              <button
                className="button primary"
                disabled={moveBusy}
                onClick={() => playCard(currentSelected)}
              >
                {t("playCard")}
              </button>
            )}
          </div>

          <div className="hand-heading">
            <h3>
              {t("yourHand")}{" "}
              <span className="piece-total">{board.hand.length}</span>
            </h3>
            <div className="uno-hand-actions">
              <button
                className="quiet-button"
                aria-pressed={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                <ChevronDown size={16} />
                {t(expanded ? "compactHand" : "expandHand")}
              </button>
            </div>
          </div>
          <div
            ref={handNode}
            role="group"
            tabIndex={0}
            className={`card-hand ${expanded ? "expanded" : "fan"}`}
            aria-label={t("yourHand")}
          >
            {board.hand.map((card, index) => {
              const parked = pending?.id === card.id;
              const playable =
                turn &&
                !moveBusy &&
                !parked &&
                board.playable.includes(card.id);
              return (
                <DragPiece
                  key={card.id}
                  id={card.id}
                  className={`renk-card card-${card.color ?? "wild"} ${playable ? "playable" : ""} ${parked ? "piece-parked" : ""} arc-${Math.round((4 * index) / Math.max(1, board.hand.length - 1))}`}
                  selected={selected === card.id}
                  disabled={!playable || moveBusy}
                  label={describe(card)}
                  title={
                    playable
                      ? describe(card)
                      : `${describe(card)} · ${t(whyUnavailable)}`
                  }
                  onClick={() => {
                    if (selected === card.id) {
                      playCard(card);
                      if (!playable) setSelected(card.id);
                    } else setSelected(card.id);
                  }}
                >
                  <UnoFace card={card} />
                </DragPiece>
              );
            })}
          </div>
          {currentSelected && !canPlay && (
            <p className="muted" role="status">
              {t(whyUnavailable)}
            </p>
          )}
        </div>
      </div>
      {wild && (
        <Dialog
          className="uno-color-dialog"
          title={t("chooseColor")}
          onClose={() => {
            if (pending) returnCard(pending.id);
            setWild(null);
          }}
        >
          <div className="color-picker">
            {colors.map((color) => {
              return (
                <button
                  className={`button color-option color-${color}`}
                  key={color}
                  disabled={moveBusy}
                  onClick={() => {
                    if (opening) action({ type: "chooseColor", color });
                    else submitPlay(wild, color);
                    setWild(null);
                  }}
                >
                  {t(color)}
                </button>
              );
            })}
          </div>
        </Dialog>
      )}
    </DndContext>
  );
}

// Public card face travels only after the server has accepted a play.
// A stock transfer uses anonymous backs, including penalties and challenges.
function useCardMotion(r: Props["r"], me: number) {
  const b = r.board,
    seen = useRef({ id: socket.id, revision: b.revision });
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    const old = seen.current;
    seen.current = { id: socket.id, revision: b.revision };
    const event = b.cardEvent;
    if (
      old.id !== socket.id ||
      old.revision + 1 !== b.revision ||
      !event ||
      reduced ||
      b.between ||
      r.winner
    )
      return;
    const table = document.querySelector(".uno-game");
    if (!table) return;
    const seat = (k: number) =>
      table.querySelector<HTMLElement>(
        '[data-seat="' +
          ((k - me + r.players.length) % r.players.length) +
          '"]',
      );
    const stock = table.querySelector<HTMLElement>(".stock-card"),
      top = table.querySelector<HTMLElement>("[data-discard-id]");
    const animations: Animation[] = [],
      backs: HTMLElement[] = [];
    function fly(
      from: HTMLElement,
      to: HTMLElement,
      node: HTMLElement,
      delay: number,
    ) {
      const f = from.getBoundingClientRect(),
        d = to.getBoundingClientRect();
      const x = f.left + f.width / 2 - d.left - d.width / 2,
        y = f.top + f.height / 2 - d.top - d.height / 2;
      const flight = node.animate(
        [
          {
            transform:
              "translate(" + x + "px," + y + "px) rotate(-12deg) scale(.65)",
          },
          { transform: "translate(0,0) rotate(0) scale(1)" },
        ],
        {
          duration: 285,
          delay,
          fill: "backwards",
          easing: "cubic-bezier(.2,.7,.3,1)",
        },
      );
      animations.push(flight);
    }
    const origin = seat(event.actor);
    if (b.last === "play" && event.actor !== me && origin && top)
      fly(origin, top, top, 0);
    event.draws.forEach((count, k) => {
      const target = seat(k);
      if (!stock || !target || !count) return;
      const rect = target.getBoundingClientRect();
      for (let j = 0; j < count; j++) {
        const back = document.createElement("span");
        back.className = "uno-back transit";
        back.setAttribute("aria-hidden", "true");
        Object.assign(back.style, {
          position: "fixed",
          width: "42px",
          height: "62px",
          borderRadius: "7px",
          border: "3px solid #fff",
          pointerEvents: "none",
          zIndex: 90,
          left: rect.left + rect.width / 2 - 21 + "px",
          top: rect.top + rect.height / 2 - 31 + "px",
        });
        table.closest(".game")!.append(back);
        backs.push(back);
        fly(stock, target, back, (b.last === "play" ? 210 : 0) + j * 48);
        animations.at(-1)!.onfinish = () => back.remove();
      }
    });
    return () => {
      animations.forEach((a) => a.cancel());
      backs.forEach((n) => n.remove());
    };
  }, [b.revision, reduced, me]);
}
