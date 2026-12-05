import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  DndContext,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  ArrowRight,
  ChevronDown,
  Flag,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  Card,
  CardAction,
  Color,
  RenkView,
  RoomView,
} from "@bimasa/shared";
import { Dialog } from "./Dialog";
import {AnimatePresence, motion, useReducedMotion} from "motion/react";
import {Avatar} from "./Avatar";
import { UnoFace } from "./UnoPieces";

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
  clockOffset,
}: {
  board: RenkView;
  room: RoomView;
  player: string;
  action: (value: CardAction, presented?: boolean) => Promise<boolean>;
  busy: boolean;
  seats: ReactNode;
  effect: ReactNode;
  clockOffset: number;
}) {
  const { t } = useTranslation();
  const reducedMotion = useReducedMotion();
  const [selected, setSelected] = useState<string | null>(null);
  const [wildChoice, setWild] = useState<{ card: Card; version: number } | null>(null);
  const wild = wildChoice?.version === board.version ? wildChoice.card : null;
  const [expanded, setExpanded] = useState(false);
  const [declaredAt, setDeclaredAt] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState<{ card: Card; version: number } | null>(null);
  const pending = submitted?.version === board.version ? submitted.card : wild && wild.id !== board.top.id ? wild : null;
  const pendingNode = useRef<HTMLDivElement>(null);
  const handNode = useRef<HTMLDivElement>(null);
  const flightFrom = useRef<DOMRect | null>(null);
  const incomingFlight = useRef<{ id: string; animation: Animation } | null>(null);
  const rollback = useRef<{ id: string; from: DOMRect } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 5 },
    }),
  );
  const currentSelected = board.hand.find((card) => card.id === selected);
  const canPlay = currentSelected && board.playable.includes(currentSelected.id);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (!board.declarationUntil) return;
    const timer = window.setInterval(() => setClock(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [board.declarationUntil]);
  const notice = board.declarationUntil !== undefined;
  const callOnly = Boolean(notice && board.catchOpensAt && board.catchOpensAt > clock + clockOffset);
  const moveBusy = busy || notice;
  const turn = board.turn === player;
  const opening = board.legal.includes("chooseColor");
  const whyUnavailable = board.swapPending ? "swap_pending" : board.roundResult ? "round_over" : busy ? "action_sending" : !turn ? "not_your_turn"
    : notice ? "declaration_window" : board.penalty ? "penalty_pending" : opening ? "color_required"
      : board.drawn ? "onlyDrawnCard" : "invalid_card";
  const eligibleDeclare =
    !notice && turn && board.hand.length === 2 && board.legal.includes("play");
  const mayDeclare = board.legal.includes("declare");
  const declared = declaredAt === board.version;

  function describe(card: Card) {
    const penalty = card.kind === "draw2" ? " +2" : card.kind === "wild4" ? " +4" : "";
    return `${card.color ? t(card.color) + " · " : ""}${card.kind === "number" ? card.number : t(card.kind === "skip" ? "skipTurn" : card.kind)}${penalty}`;
  }
  function handPiece(id: string) {
    return handNode.current?.querySelector<HTMLElement>(`[data-piece-id="${CSS.escape(id)}"]`);
  }

  useLayoutEffect(() => () => incomingFlight.current?.animation.cancel(), []);
  useLayoutEffect(() => {
    const flight = incomingFlight.current;
    if (flight && (rollback.current || flight.id !== (pending ?? board.top).id)) {
      flight.animation.cancel();
      incomingFlight.current = null;
    }
    const from = flightFrom.current;
    flightFrom.current = null;
    const restored = rollback.current;
    rollback.current = null;
    const node = pending ? pendingNode.current : restored && handPiece(restored.id);
    const origin = pending ? from : restored?.from;
    if (!node || !origin || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const destination = node.getBoundingClientRect();
    const animation = node.animate([
      { transform: `translate3d(${origin.x - destination.x}px, ${origin.y - destination.y}px, 0)` },
      { transform: "none" },
    ], { duration: pending ? 145 : 180, easing: "cubic-bezier(.2,.7,.3,1)" });
    if (pending) incomingFlight.current = { id:pending.id, animation };
  }, [pending, board.top]);

  function returnCard(id: string) {
    const from = pendingNode.current?.getBoundingClientRect();
    if (from) rollback.current = { id, from };
  }

  function submitPlay(card: Card, color?: Color) {
    setSubmitted({ card, version: board.version });
    void action({ type: "play", id: card.id, color, declare: eligibleDeclare && declared }, true).then(ok => {
      if (!ok) {
        returnCard(card.id);
        setSubmitted(current => current?.card.id === card.id && current.version === board.version ? null : current);
      }
    });
    setDeclaredAt(null);
  }

  function playCard(card: Card, dropped = false) {
    if (moveBusy || !board.playable.includes(card.id)) return;
    if (!dropped) flightFrom.current = handPiece(card.id)?.getBoundingClientRect() ?? null;
    if (!card.color) {
      setWild({ card, version: board.version });
      return;
    }
    submitPlay(card);
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    if (over?.id !== "discard") return;
    const card = board.hand.find((item) => item.id === active.id);
    if (card) playCard(card, true);
  }

  return (
    <DndContext
      sensors={sensors}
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
      <div className="gameplay-board-grid">
      <div className="table-surface renk-table">
        {seats}
        <div className="table-direction" data-direction={board.direction} role="img"
          aria-label={t(board.direction === 1 ? "clockwise" : "counterclockwise")}
          title={t(board.direction === 1 ? "clockwise" : "counterclockwise")}>
          <svg width="47" height="20" viewBox="0 0 47 20" aria-hidden="true">
            <path d="M7 9 C12 1 30 0 36 5 M40 11 C35 19 17 20 11 15" fill="none" stroke="currentColor" opacity=".65" strokeWidth="1.5" strokeLinecap="round"/>
            <path d="M36 1 L42 8 L33 8 Z M11 19 L5 12 L14 12 Z" fill="currentColor"/>
          </svg>
        </div>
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
            <small>{t(board.legal.includes("draw") ? "drawCard" : "deck")}</small>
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
          <div className="uno-effects" aria-live="polite">{effect}</div>
          {!effect && board.lastChallenge && (
            <p className="table-feedback" role="status">
              {t(board.lastChallenge.succeeded ? "challengeWon" : "challengeLost", {
                name: room.players.find(({ id }) => id === board.lastChallenge?.by)?.nickname ?? "",
              })}
            </p>
          )}
        </div>
      </div>

      <div className="gameplay-dock">
      <AnimatePresence mode="wait" initial={false}>
        {board.move?.handTransfer && <motion.div key={board.move.version} className="uno-transfer-receipt" role="status"
          initial={reducedMotion ? false : {opacity:0, y:6}} animate={{opacity:1, y:0}} exit={{opacity:0}}
          transition={{duration:reducedMotion ? 0 : .18}}>
          <motion.span className="uno-transfer-mark" aria-hidden="true"
            initial={reducedMotion ? false : {rotate:board.move.handTransfer.kind === 'rotate' ? -60 * board.direction : 0, x:-16}}
            animate={{rotate:0,x:0}} transition={{duration:reducedMotion ? 0 : .5}}>
            <span className="uno-back"/>{board.move.handTransfer.kind === 'rotate' ? board.direction === 1 ? '↻' : '↺' : '⇄'}<span className="uno-back"/>
          </motion.span>
          <span>{t(board.move.handTransfer.kind === 'swap' ? 'sevenZeroSwap' : 'sevenZeroRotate', {
            name:room.players.find(seat => seat.id === board.move?.handTransfer?.players[0])?.nickname,
            target:room.players.find(seat => seat.id === board.move?.handTransfer?.players[1])?.nickname,
          })}{board.move.handTransfer.players.some(id => board.counts[id] === 1) && <small> UNO · {board.move.handTransfer.players.filter(id => board.counts[id] === 1).map(id => room.players.find(seat => seat.id === id)?.nickname).join(', ')}</small>}</span>
        </motion.div>}
      </AnimatePresence>
      {board.swapPending && <section className="uno-swap-picker" aria-label={t('sevenZeroChoose')}>
        {board.legal.includes('chooseSwap') ? <>
          <strong>{t('sevenZeroChoose')}</strong>
          <small className="muted">{t('sevenZeroTimeout')}</small>
          <div className="uno-swap-targets">{room.players.filter(seat => board.swapPending?.targets.includes(seat.id)).map(seat =>
            <motion.button key={seat.id} type="button" className="button secondary" disabled={busy}
              whileTap={reducedMotion ? undefined : {scale:.97}}
              aria-label={t('sevenZeroSelect',{name:seat.nickname})}
              onClick={() => action({type:'chooseSwap',player:seat.id})}>
              <Avatar animal={seat.avatar} appearance={seat.avatarStyle} size={36}/>
              <span><strong>{seat.nickname}</strong><small>{t('sevenZeroCount',{count:board.counts[seat.id]})}</small></span>
            </motion.button>)}</div>
        </> : <p role="status">{t('sevenZeroWaiting',{name:room.players.find(seat => seat.id === board.swapPending?.actor)?.nickname})}</p>}
      </section>}
      {notice && <p className="game-receipt" role="status">{t("declarationNotice")}</p>}
      <div className="play-controls uno-controls">
        {board.legal.includes("draw") && <button type="button" className="button secondary thumb-action"
          disabled={moveBusy} onClick={() => action({ type: "draw" })}>{t("drawCard")}</button>}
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
        {board.legal.includes("catch") && (
          <button
            className="button secondary"
            disabled={busy || callOnly}
            onClick={() => action({ type: "catch" })}
          >
            <Flag size={16} />
            {t("catch")}
          </button>
        )}
        {board.legal.includes("accept") && (
          <button
            className="button primary"
            disabled={moveBusy}
            onClick={() => action({ type: "accept" })}
          >
            {t("acceptPenalty")}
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
            onClick={() => setWild({ card: board.top, version: board.version })}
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
        <h3>{t("yourHand")} <span className="piece-total">{board.hand.length}</span></h3>
        <div className="uno-hand-actions">
          {(mayDeclare || eligibleDeclare) && (
            <button
              type="button"
              className="button uno-call"
              disabled={busy}
              aria-pressed={eligibleDeclare ? declared : undefined}
              onClick={() => {
                if (mayDeclare) action({ type: "declare" });
                else setDeclaredAt(declared ? null : board.version);
              }}
            >
              {t("lastCard")}
            </button>
          )}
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
      <div ref={handNode} className={`card-hand ${expanded ? "expanded" : "fan"}`} aria-label={t("yourHand")}>
        {board.hand.map((card, index) => {
          const parked = pending?.id === card.id;
          const playable = turn && !moveBusy && !parked && board.playable.includes(card.id);
          return (
            <DragPiece
              key={card.id}
              id={card.id}
              className={`renk-card card-${card.color ?? "wild"} ${playable ? "playable" : ""} ${parked ? "piece-parked" : ""} arc-${Math.round(4 * index / Math.max(1, board.hand.length - 1))}`}
              selected={selected === card.id}
              disabled={!playable || moveBusy}
              label={describe(card)}
              title={playable ? describe(card) : `${describe(card)} · ${t(whyUnavailable)}`}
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
      {room.beginner && turn && !busy && !notice && !currentSelected && !board.penalty && <p className="beginner-turn-tip muted">
        {t(opening ? "beginnerColorTip" : board.playable.length ? "beginnerPlayTip" : "beginnerDrawTip")}
      </p>}
      {currentSelected && !canPlay && (
        <p className="muted" role="status">
          {t(whyUnavailable)}
        </p>
      )}
      </div>
      </div>
      {wild && (
        <Dialog className="uno-color-dialog" title={t("chooseColor")} onClose={() => {
          if (pending) returnCard(pending.id);
          setWild(null);
        }}>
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
                    setDeclaredAt(null);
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
