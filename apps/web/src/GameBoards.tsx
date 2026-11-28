import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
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
  ArrowDownUp,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Ban,
  ChevronDown,
  Circle,
  Flag,
  Layers3,
  MoveDownLeft,
  RotateCcw,
  RotateCw,
  Sparkles,
  Square,
  Triangle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type {
  Card,
  CardAction,
  Color,
  GameAction,
  OkeyView,
  RenkView,
  RoomView,
  Tile,
  TileColor,
} from "@bimasa/shared";
import { Dialog } from "./Dialog";

const colors: Color[] = ["red", "yellow", "green", "blue"];
const symbols = {
  red: "◆",
  yellow: "■",
  green: "●",
  blue: "▲",
  black: "✦",
  wild: "✦",
};

function CardMark({ card }: { card: Card }) {
  switch (card.kind) {
    case "number":
      return card.number;
    case "skip":
      return <Ban aria-hidden="true" />;
    case "reverse":
      return <ArrowLeftRight aria-hidden="true" />;
    case "draw2":
      return "+2";
    case "wild":
      return <Sparkles aria-hidden="true" />;
    case "wild4":
      return "+4";
  }
}

function CardFace({ card }: { card: Card }) {
  return (
    <>
      <span className="card-corner" aria-hidden="true">
        {symbols[card.color ?? "wild"]}
      </span>
      <span className="card-center" aria-hidden="true">
        <CardMark card={card} />
      </span>
      <span className="card-corner card-corner-end" aria-hidden="true">
        {symbols[card.color ?? "wild"]}
      </span>
    </>
  );
}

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
  clockOffset,
}: {
  board: RenkView;
  room: RoomView;
  player: string;
  action: (value: CardAction) => void;
  busy: boolean;
  seats: ReactNode;
  clockOffset: number;
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const [wild, setWild] = useState<Card | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [declared, setDeclared] = useState(false);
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
      setWild(card);
      return;
    }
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
        <div
          className="table-direction"
          title={t(board.direction === 1 ? "clockwise" : "counterclockwise")}
        >
          {board.direction === 1 ? (
            <RotateCw size={17} />
          ) : (
            <RotateCcw size={17} />
          )}
          <span>
            {t(board.direction === 1 ? "clockwise" : "counterclockwise")}
          </span>
        </div>
        <div className="table-center">
          <div className="table-pile">
            <button
              className="stock-card"
              onClick={() => action({ type: "draw" })}
              disabled={moveBusy || !board.legal.includes("draw")}
              title={t("drawCard")}
              aria-label={`${t("drawCard")} · ${board.stock}`}
            >
              <img src="/art/mark.svg" alt="" width="36" height="36" />
              <span>{board.stock}</span>
            </button>
            <small>{t("deck")}</small>
          </div>
          <DropZone id="discard" className="table-pile target-pile">
            <div
              className={`renk-card card-${board.top.color ?? "wild"} last-play`}
              aria-label={describe(board.top)}
              key={board.top.id}
              role="img"
            >
              <CardFace card={board.top} />
            </div>
            <small>{t("discardPile")}</small>
          </DropZone>
        </div>
        {board.color && (
          <span className={`active-color color-${board.color}`}>
            <i aria-hidden="true">{symbols[board.color]}</i>
            {t(board.color)}
          </span>
        )}
        {board.lastChallenge && (
          <p className="table-feedback" role="status">
            {t(
              board.lastChallenge.succeeded ? "challengeWon" : "challengeLost",
              {
                name:
                  room.players.find(({ id }) => id === board.lastChallenge?.by)
                    ?.nickname ?? "",
              },
            )}
          </p>
        )}
      </div>

      {notice && <p className="game-receipt" role="status">{t("declarationNotice")}</p>}
      <div className="play-controls">
        {board.legal.includes("draw") && (
          <button
            className="button secondary"
            disabled={moveBusy}
            onClick={() => action({ type: "draw" })}
          >
            <Layers3 size={17} />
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
            onClick={() => setWild(board.top)}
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
      <div className={`card-hand ${expanded ? "expanded" : "fan"}`}>
        {board.hand.map((card, index) => {
          const playable = board.playable.includes(card.id);
          return (
            <DragPiece
              key={card.id}
              id={card.id}
              className={`renk-card card-${card.color ?? "wild"} ${playable ? "playable" : ""} arc-${Math.round(4 * index / Math.max(1, board.hand.length - 1))}`}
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
              <CardFace card={card} />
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
                    else
                      action({
                        type: "play",
                        id: wild.id,
                        color,
                        declare: eligibleDeclare && declared,
                      });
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

type Rack = [string[], string[]];

function actualFace(tile: Tile, joker: OkeyView["joker"]) {
  return tile.color === null ? joker : tile;
}

function tileLabel(
  tile: Tile,
  joker: OkeyView["joker"],
  t: (key: string) => string,
) {
  const face = actualFace(tile, joker);
  const number = String(face.number ?? "");
  const color = face.color ? t(face.color) : "";
  return `${tile.joker ? t("trueJoker") + " · " : tile.color === null ? t("falseJoker") + " ★ · " : ""}${color} ${number}`;
}

function TileFace({ tile, joker }: { tile: Tile; joker: OkeyView["joker"] }) {
  const face = actualFace(tile, joker);
  return (
    <span
      className={`tile-print tile-${face.color ?? "black"}`}
      aria-hidden="true"
    >
      <b>{tile.color === null ? "★" : tile.number}</b>
      <small>{tile.joker ? "✧" : symbols[face.color ?? "wild"]}</small>
    </span>
  );
}

function RackTile({
  tile,
  joker,
  selected,
  select,
  description,
}: {
  tile: Tile;
  joker: OkeyView["joker"];
  selected: boolean;
  select: () => void;
  description: string;
}) {
  return (
    <DragPiece
      id={tile.id}
      selected={selected}
      disabled={false}
      className="okey-tile rack-tile"
      onClick={select}
      label={description}
    >
      <TileFace tile={tile} joker={joker} />
    </DragPiece>
  );
}

export function WinningRack({ board, room }: { board: OkeyView; room: RoomView }) {
  const { t } = useTranslation();
  const win = board.winningHand;
  if (!win) return null;
  const winner = room.players.find(({ id }) => id === win.player);
  return <section className="winning-rack">
    <h3>{t(win.kind === "pairs" ? "winningPairs" : "winningMelds", { name: winner?.nickname })}</h3>
    <div className="winning-groups">{win.groups.map((group, index) => <div key={index} className="winning-group" aria-label={t(`group_${group.kind}`)}>
      {group.tiles.map(({ tile, as }) => <div className="winning-piece" key={tile.id}>
        <span className="okey-tile" role="img" aria-label={tileLabel(tile, board.joker, t)}><TileFace tile={tile} joker={board.joker}/></span>
        {(tile.joker || tile.color === null) && <span className="winning-substitute">{t(as.color)} {as.number}</span>}
      </div>)}
    </div>)}</div>
    <p>{t(win.jokerDiscard ? "jokerFinish" : "normalFinish", { tile: tileLabel(win.discard, board.joker, t), debit: win.debit })}</p>
    {win.charged.map(id => <p key={id}>{room.players.find(seat => seat.id === id)?.nickname} · {win.before[id]} → {board.scores[id]}</p>)}
  </section>;
}

export function OkeyBoard({
  board,
  room,
  action,
  busy,
  seats,
}: {
  board: OkeyView;
  room: RoomView;
  action: (value: GameAction) => void;
  busy: boolean;
  seats: ReactNode;
}) {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<string | null>(null);
  const [saved, setSaved] = useState<Rack>([[], []]);
  const [previousRack, setPreviousRack] = useState<{ rack: Rack; hand: string } | null>(null);
  const handKey = board.hand.map(({ id }) => id).sort().join('|');
  const rackElement = useRef<HTMLDivElement>(null);
  const reorderFrom = useRef<Map<string, DOMRect> | null>(null);
  function captureRack() {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    reorderFrom.current = new Map(
      [...(rackElement.current?.querySelectorAll<HTMLElement>("[data-piece-id]") ?? [])]
        .map(tile => [tile.dataset.pieceId!, tile.getBoundingClientRect()]),
    );
  }
  useLayoutEffect(() => {
    const previous = reorderFrom.current;
    reorderFrom.current = null;
    if (!previous) return;
    const motions = [...(rackElement.current?.querySelectorAll<HTMLElement>("[data-piece-id]") ?? [])]
      .flatMap(tile => {
        const from = previous.get(tile.dataset.pieceId!);
        if (!from) return [];
        const to = tile.getBoundingClientRect();
        const dx = from.left - to.left, dy = from.top - to.top;
        if (Math.abs(dx) + Math.abs(dy) < 2) return [];
        return [tile.animate([
          {translate: `${dx}px ${dy}px`},
          {translate: "0px 0px"},
        ], {duration: 190, easing: "cubic-bezier(.22,.65,.3,1)"})];
      });
    return () => motions.forEach(motion => motion.cancel());
  }, [saved]);
  function updateRack(next: Rack) {
    captureRack();
    setPreviousRack({ rack: [rack[0].slice(), rack[1].slice()], hand: handKey });
    setSaved(next);
  }
  const [pile, setPile] = useState<string | null>(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 220, tolerance: 5 },
    }),
  );
  const byId = useMemo(
    () => new Map(board.hand.map((tile) => [tile.id, tile])),
    [board.hand],
  );
  const rack: Rack = [
    saved[0].filter((id) => byId.has(id)),
    saved[1].filter((id) => byId.has(id)),
  ];
  for (const { id } of board.hand) {
    if (!rack[0].includes(id) && !rack[1].includes(id))
      rack[rack[0].length <= rack[1].length ? 0 : 1].push(id);
  }
  const current = selected && byId.has(selected) ? selected : null;
  const canDraw = board.legal.includes("draw");
  const canTake = board.legal.includes("take");
  const canDiscard = board.legal.includes("discard");
  const sortedColors: TileColor[] = ["red", "yellow", "blue", "black"];

  function sortRack(by: "color" | "number") {
    const colorIndex = (tile: Tile) =>
      sortedColors.indexOf(actualFace(tile, board.joker).color ?? "black");
    const number = (tile: Tile) => actualFace(tile, board.joker).number ?? 0;
    const tiles = [...board.hand].sort((a, b) =>
      by === "color"
        ? colorIndex(a) - colorIndex(b) || number(a) - number(b)
        : number(a) - number(b) || colorIndex(a) - colorIndex(b),
    );
    const half = Math.ceil(tiles.length / 2);
    updateRack([
      tiles.slice(0, half).map(({ id }) => id),
      tiles.slice(half).map(({ id }) => id),
    ]);
  }

  function groupRack() {
    const unplaced = [...board.hand].sort((a, b) => (actualFace(a, board.joker).number ?? 0) - (actualFace(b, board.joker).number ?? 0));
    const arranged: Rack = [[], []];
    const place = (tiles: Tile[]) => {
      const row = arranged[0].length <= arranged[1].length ? 0 : 1;
      arranged[row].push(...tiles.map(tile => tile.id));
      for (const tile of tiles) unplaced.splice(unplaced.indexOf(tile), 1);
    };
    for (const color of sortedColors) {
      for (let start = 1; start <= 11; start++) {
        const run = [];
        for (let rank = start; rank <= 13; rank++) {
          const tile = unplaced.find(candidate => !candidate.joker && actualFace(candidate, board.joker).color === color && actualFace(candidate, board.joker).number === rank);
          if (!tile) break;
          run.push(tile);
        }
        if (run.length >= 3) place(run);
      }
    }
    for (let rank = 1; rank <= 13; rank++) {
      const group = sortedColors.flatMap(color => unplaced.find(candidate => !candidate.joker && actualFace(candidate, board.joker).color === color && actualFace(candidate, board.joker).number === rank) ?? []);
      if (group.length >= 3) place(group);
    }
    for (const tile of [...unplaced]) place([tile]);
    updateRack(arranged);
  }

  function move(id: string, target: 0 | 1, offset: number) {
    const next: Rack = [
      rack[0].filter((entry) => entry !== id),
      rack[1].filter((entry) => entry !== id),
    ];
    next[target].splice(offset, 0, id);
    updateRack(next);
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    if (
      !over ||
      typeof active.id !== "string" ||
      typeof over.id !== "string" ||
      !byId.has(active.id)
    )
      return;
    if (over.id === "discard") {
      if (canDiscard && !busy) action({ type: "discard", id: active.id });
      return;
    }
    if (over.id === "row:0" || over.id === "row:1") {
      const target = over.id === "row:0" ? 0 : 1;
      move(active.id, target, rack[target].length);
      return;
    }
    const targetPiece = over.id.replace("piece:", "");
    if (targetPiece === active.id) return;
    const target = rack[0].includes(targetPiece) ? 0 : 1;
    const index = rack[target]
      .filter((id) => id !== active.id)
      .indexOf(targetPiece);
    if (index >= 0) move(active.id, target, index);
  }
  const tileAt = (item: Tile) => (
    <span
      className="okey-tile"
      role="img"
      aria-label={tileLabel(item, board.joker, t)}
    >
      <TileFace tile={item} joker={board.joker} />
    </span>
  );
  const previous = board.discards[board.takingFrom]?.at(-1);
  const selectedRow = current && rack[0].includes(current) ? 0 : 1;
  const selectedIndex = current ? rack[selectedRow].indexOf(current) : -1;
  const pileTiles = pile ? (board.discards[pile] ?? []) : [];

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
      <div className="table-surface okey-table">
        {seats}
        <div className="table-direction">
          <RotateCcw size={17} />
          <span>{t("counterclockwise")}</span>
        </div>
        <div className="table-center">
          <div className="table-pile">
            {tileAt(board.indicator)}
            <small>{t("indicator")}</small>
          </div>
          <div className="table-pile">
            <button
              className="okey-tile stock-tile"
              onClick={() => action({ type: "draw" })}
              disabled={busy || !canDraw}
              aria-label={`${t("drawTile")} · ${board.stock}`}
            >
              <Layers3 size={21} />
              <small>{board.stock}</small>
            </button>
            <small>{t("stock")}</small>
          </div>
          <DropZone id="discard" className="table-pile target-pile">
            {previous ? (
              tileAt(previous)
            ) : (
              <span className="empty-tile">
                <MoveDownLeft size={19} />
              </span>
            )}
            <small>{t("discardPile")}</small>
          </DropZone>
        </div>
        <div className="discard-rail">
          {room.players.map((seat) => {
            const stack = board.discards[seat.id] ?? [];
            if (!stack.length) return null;
            const top = stack[stack.length - 1]!;
            return (
              <button
                className="discard-preview"
                data-discard-owner={seat.id}
                key={seat.id}
                onClick={() => setPile(seat.id)}
              >
                <span
                  className={`tile-${actualFace(top, board.joker).color ?? "black"}`}
                  aria-hidden="true"
                >
                  {top.number ?? "★"}
                </span>
                <small>{seat.nickname}</small>
              </button>
            );
          })}
        </div>
        {board.revealed && Object.keys(board.revealed).length > 0 && (
          <div className="reveal-rail">
            {Object.entries(board.revealed).map(([seat, tiles]) => (
              <div key={seat}>
                <small>
                  {room.players.find(({ id }) => id === seat)?.nickname}
                </small>
                <div>
                  {tiles.map((tile) => (
                    <span key={tile.id}>{tileAt(tile)}</span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="play-controls">
        <button
          className="button secondary"
          disabled={busy || !canDraw}
          onClick={() => action({ type: "draw" })}
        >
          <Layers3 size={17} />
          {t("drawTile")}
        </button>
        <button
          className="button secondary"
          disabled={busy || !canTake}
          onClick={() => action({ type: "take" })}
        >
          <MoveDownLeft size={17} />
          {t("takeDiscard")}
        </button>
        <button
          className="button primary"
          disabled={busy || !canDiscard || !current}
          onClick={() => {
            if (current) action({ type: "discard", id: current });
          }}
        >
          {t("discardTile")}
        </button>
        <button
          className="button secondary"
          disabled={busy || !board.legal.includes("finish") || !current}
          onClick={() => {
            if (current) action({ type: "finish", id: current });
          }}
        >
          <Flag size={17} />
          {t("finishHand")}
        </button>
        {board.legal.includes("indicator") && (
          <button
            className="button secondary"
            disabled={busy}
            onClick={() => action({ type: "indicator" })}
          >
            {t("showIndicator")}
          </button>
        )}
      </div>

      <div className="hand-heading">
        <h3>{t("yourRack")} <span className="piece-total">{board.hand.length}</span></h3>
        <div className="rack-tools">
          <button className="quiet-button" onClick={groupRack}>{t("groupRack")}</button>
          {previousRack?.hand === handKey && <button className="quiet-button" onClick={() => {
            captureRack();
            setSaved(previousRack.rack);
            setPreviousRack(null);
          }}>{t("undoRack")}</button>}
          <button className="quiet-button" onClick={() => sortRack("color")}>
            {t("sortColor")}
          </button>
          <button className="quiet-button" onClick={() => sortRack("number")}>
            {t("sortNumber")}
          </button>
        </div>
      </div>
      <div className="okey-rack" ref={rackElement}>
        {rack.map((row, index) => (
          <DropZone key={index} id={`row:${index}`} className="rack-row">
            {row.map((id) => {
              const tile = byId.get(id);
              return (
                tile && (
                  <RackTile
                    key={id}
                    tile={tile}
                    joker={board.joker}
                    selected={current === id}
                    select={() => setSelected(current === id ? null : id)}
                    description={tileLabel(tile, board.joker, t)}
                  />
                )
              );
            })}
          </DropZone>
        ))}
      </div>
      {current && (
        <div className="rack-move" role="group" aria-label={t("moveTile")}>
          <button
            className="icon-button"
            disabled={selectedIndex <= 0}
            aria-label={t("moveLeft")}
            onClick={() => move(current, selectedRow, selectedIndex - 1)}
          >
            <ArrowLeft size={18} />
          </button>
          <button
            className="icon-button"
            aria-label={t("moveRow")}
            onClick={() =>
              move(current, selectedRow === 0 ? 1 : 0, selectedIndex)
            }
          >
            <ArrowDownUp size={18} />
          </button>
          <button
            className="icon-button"
            disabled={selectedIndex >= rack[selectedRow].length - 1}
            aria-label={t("moveRight")}
            onClick={() => move(current, selectedRow, selectedIndex + 1)}
          >
            <ArrowRight size={18} />
          </button>
        </div>
      )}
      {pile && (
        <Dialog title={t("discardPile")} onClose={() => setPile(null)}>
          <div className="pile-dialog">
            {pileTiles.map((tile) => (
              <span key={tile.id}>{tileAt(tile)}</span>
            ))}
          </div>
        </Dialog>
      )}
    </DndContext>
  );
}
