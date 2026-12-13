import {useTeachingHints} from './teaching-preference'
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
  const teaching = useTeachingHints()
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
  const surface = useRef<HTMLDivElement>(null);
  const transfer = board.move?.handTransfer;
  const [transferPaths, setTransferPaths] = useState<{version:number; paths:{from:string;to:string;x:number;y:number;tx:number;ty:number;cx:number;cy:number}[]} | null>(null);
  useLayoutEffect(() => {
    if (!transfer || !surface.current) {setTransferPaths(null);return;}
    const box = surface.current.getBoundingClientRect();
    const point = (id:string) => {
      const seat = surface.current?.querySelector<HTMLElement>(`[data-seat-id="${CSS.escape(id)}"]`)?.getBoundingClientRect();
      return seat && {x:(seat.x + seat.width/2 - box.x)/box.width*1000,y:(seat.y + seat.height/2 - box.y)/box.height*1000};
    };
    const ids = transfer.players;
    const paths = ids.flatMap((from,index) => {
      const to = transfer.kind === 'swap' ? ids[1-index] : ids[(index + transfer.direction + ids.length)%ids.length];
      const a = point(from), b = point(to);
      return a && b ? [{from,to,x:a.x,y:a.y,tx:b.x,ty:b.y,cx:transfer.kind === 'swap' ? 500 : (a.x+b.x)/2+((a.x+b.x)/2-500)*.45,cy:transfer.kind === 'swap' ? 500 : (a.y+b.y)/2+((a.y+b.y)/2-500)*.45}] : [];
    });
    setTransferPaths({version:board.move!.version,paths});
    const timer = window.setTimeout(() => setTransferPaths(null),1800);
    return () => window.clearTimeout(timer);
  }, [transfer, board.move?.version]);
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
      <div ref={surface} className="table-surface tabletop-felt renk-table" data-team-play={Boolean(board.teammate) || undefined} data-selecting-swap={board.legal.includes('chooseSwap') || undefined}>
        {seats}
        <motion.div className="table-direction renk-flow" role="img"
          aria-label={t(board.direction === 1 ? "clockwise" : "counterclockwise")}
          key={`direction:${board.direction}`} initial={reducedMotion ? false : {opacity:.4,y:-4}}
          animate={{opacity:1,y:0}} transition={{duration:.35}}>
          <svg viewBox="0 0 300 190" aria-hidden="true" style={{scale:board.direction === 1 ? '1 1' : '-1 1'}}>
            <path d="M55 58 C95 8 219 8 256 65 M245 133 C200 183 82 183 44 125" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/>
            <path d="M232 62 L254 70 L256 47 M65 128 L43 120 L41 143" fill="none" stroke="currentColor" strokeWidth="5" strokeLinejoin="round"/>
          </svg>
          <span>{t(board.direction === 1 ? "clockwise" : "counterclockwise")}</span>
        </motion.div>
        {board.teammate && <section className="uno-teammate" aria-label={t('teamHand')}>
          <strong>{t('teamHand')} · {room.players.find(seat => seat.id === board.teammate?.player)?.nickname}</strong>
          <div className="uno-teammate-cards" tabIndex={0} role="group" aria-label={t('teamHand')}>{board.teammate.hand.map(card => <motion.div layout={!reducedMotion} key={card.id} className={`renk-card card-${card.color ?? 'wild'}`} role="img" aria-label={describe(card)}><UnoFace card={card}/></motion.div>)}</div>
        </section>}
        {board.swapPending && board.legal.includes('chooseSwap') && <p className="uno-seat-instruction" role="status">{t('sevenZeroDirect')}</p>}
        <AnimatePresence>{transferPaths && <motion.svg key={transferPaths.version} className="uno-transfer-paths" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} transition={{duration:reducedMotion ? 0 : .15}}>
          {transferPaths.paths.map(path => <g key={path.from}>
            <motion.path d={`M${path.x} ${path.y} Q${path.cx} ${path.cy} ${path.tx} ${path.ty}`} fill="none" stroke="currentColor" strokeWidth="4" strokeDasharray="10 10" initial={reducedMotion ? false : {pathLength:0}} animate={{pathLength:1}} transition={{duration:.6}}/>
            <motion.g initial={reducedMotion ? false : {x:path.x,y:path.y}} animate={reducedMotion ? {x:path.tx,y:path.ty} : {x:[path.x,.25*path.x+.5*path.cx+.25*path.tx,path.tx],y:[path.y,.25*path.y+.5*path.cy+.25*path.ty,path.ty]}} transition={{duration:.85,ease:'easeInOut'}}>
              <rect x="-16" y="-24" width="32" height="48" rx="6" fill="var(--felt)" stroke="currentColor" strokeWidth="4"/>
            </motion.g>
          </g>)}
        </motion.svg>}</AnimatePresence>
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
          })}<small>{board.move.handTransfer.players.map((id,index,ids) => {
            const to = board.move!.handTransfer!.kind === 'swap' ? ids[1-index] : ids[(index + board.move!.handTransfer!.direction + ids.length)%ids.length];
            return `${room.players.find(p=>p.id===id)?.nickname} → ${room.players.find(p=>p.id===to)?.nickname}`;
          }).join(' · ')}</small>{board.move.handTransfer.players.some(id => board.counts[id] === 1) && <small> UNO · {board.move.handTransfer.players.filter(id => board.counts[id] === 1).map(id => room.players.find(seat => seat.id === id)?.nickname).join(', ')}</small>}</span>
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
      {board.penalty && <motion.div className="renk-penalty" role="status" key={`penalty-${board.penaltyCount}`} initial={{opacity:.6,scale:reducedMotion?1:.96}} animate={{opacity:1,scale:1}} transition={{duration:reducedMotion?0:.16}}>
        <strong>{t('penaltyTotal',{count:board.penaltyCount ?? 4})}</strong>
        <small>{t('penaltyRespond',{name:room.players.find(seat=>seat.id===board.turn)?.nickname})}</small>
        {turn && board.playable.length>0 && <span>{t('penaltyStack')}</span>}
      </motion.div>}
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
            {board.penaltyCount ? t("penaltyDraw",{count:board.penaltyCount}) : t("acceptPenalty")}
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
      {teaching && room.beginner && turn && !busy && !notice && !currentSelected && !board.penalty && <p className="beginner-turn-tip muted">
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
