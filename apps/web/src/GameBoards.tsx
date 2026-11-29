import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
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
  Circle,
  Flag,
  Sparkles,
  Square,
  Triangle,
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
import { UnoFace, unoColorMarks } from "./UnoPieces";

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

const colorIcons = {
  red: Sparkles,
  yellow: Square,
  green: Circle,
  blue: Triangle,
};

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
  action: (value: CardAction) => void;
  busy: boolean;
  seats: ReactNode;
  effect: ReactNode;
  clockOffset: number;
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const [wildChoice, setWild] = useState<{ card: Card; version: number } | null>(null);
  const wild = wildChoice?.version === board.version ? wildChoice.card : null;
  const [expanded, setExpanded] = useState(false);
  const [declared, setDeclared] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; version: number } | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 5 },
    }),
  );
  const currentSelected = board.hand.find((card) => card.id === selected);
  const canPlay =
    currentSelected && board.playable.includes(currentSelected.id);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (!board.declarationUntil) return;
    const timer = window.setInterval(() => setClock(Date.now()), 100);
    return () => window.clearInterval(timer);
  }, [board.declarationUntil]);
  const notice = Boolean(board.declarationUntil && board.declarationUntil > clock + clockOffset);
  const callOnly = Boolean(notice && board.catchOpensAt && board.catchOpensAt > clock + clockOffset);
  const moveBusy = busy || notice;
  const turn = board.turn === player;
  const opening = board.legal.includes("chooseColor");
  const eligibleDeclare =
    turn && board.hand.length === 2 && board.legal.includes("play");
  const canDeclare = board.legal.includes("declare") || eligibleDeclare;

  function describe(card: Card) {
    const penalty = card.kind === "draw2" ? " +2" : card.kind === "wild4" ? " +4" : "";
    return `${card.color ? t(card.color) + " · " : ""}${card.kind === "number" ? card.number : t(card.kind === "skip" ? "skipTurn" : card.kind)}${penalty}`;
  }
  function playCard(card: Card) {
    if (moveBusy || !board.playable.includes(card.id)) return;
    if (!card.color) {
      setWild({ card, version: board.version });
      return;
    }
    setSubmitted({ id: card.id, version: board.version });
    action({ type: "play", id: card.id, declare: eligibleDeclare && declared });
    setDeclared(false);
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    if (over?.id !== "discard") return;
    const card = board.hand.find((item) => item.id === active.id);
    if (card) playCard(card);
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
              className={`renk-card card-${board.top.color ?? "wild"}`}
              aria-label={describe(board.top)}
              data-discard-id={board.top.id}
              key={board.top.id}
              role="img"
            >
              <UnoFace card={board.top} />
            </div>
            <small>{t("discardPile")}</small>
          </DropZone>
        </div>
        {board.color && (
          <span className={`active-color color-${board.color}`}>
            <i aria-hidden="true">{unoColorMarks[board.color]}</i>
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

      {notice && <p className="game-receipt" role="status">{t("declarationNotice")}</p>}
      <div className="play-controls uno-controls">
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
        {canDeclare && (
          <button
            className="button secondary"
            disabled={busy}
            aria-pressed={eligibleDeclare ? declared : undefined}
            onClick={() => {
              if (board.legal.includes("declare")) action({ type: "declare" });
              else setDeclared(!declared);
            }}
          >
            <Flag size={16} />
            {t("lastCard")}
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
        <button
          className="quiet-button"
          aria-pressed={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <ChevronDown size={16} />
          {t(expanded ? "compactHand" : "expandHand")}
        </button>
      </div>
      <div className={`card-hand ${expanded ? "expanded" : "fan"}`} aria-label={t("yourHand")}>
        {board.hand.map((card, index) => {
          const playable = turn && !moveBusy && board.playable.includes(card.id);
          const pending = busy && submitted?.version === board.version && submitted.id === card.id;
          return (
            <DragPiece
              key={card.id}
              id={card.id}
              className={`renk-card card-${card.color ?? "wild"} ${playable ? "playable" : ""} ${pending ? "play-pending" : ""} arc-${Math.round(4 * index / Math.max(1, board.hand.length - 1))}`}
              selected={selected === card.id}
              disabled={!playable || moveBusy}
              label={describe(card)}
              onClick={() => {
                if (selected === card.id) {
                  playCard(card);
                  if (!playable) setSelected(null);
                } else setSelected(card.id);
              }}
            >
              <UnoFace card={card} />
            </DragPiece>
          );
        })}
      </div>
      {currentSelected && !canPlay && turn && (
        <p className="muted" role="status">
          {t("cannotPlayCard")}
        </p>
      )}
      {wild && (
        <Dialog title={t("chooseColor")} onClose={() => setWild(null)}>
          <div className="color-picker">
            {colors.map((color) => {
              const Icon = colorIcons[color];
              return (
                <button
                  className={`button color-option color-${color}`}
                  key={color}
                  disabled={moveBusy}
                  onClick={() => {
                    if (opening) action({ type: "chooseColor", color });
                    else {
                      setSubmitted({ id: wild.id, version: board.version });
                      action({
                        type: "play",
                        id: wild.id,
                        color,
                        declare: eligibleDeclare && declared,
                      });
                    }
                    setWild(null);
                    setDeclared(false);
                  }}
                >
                  <Icon size={20} />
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
