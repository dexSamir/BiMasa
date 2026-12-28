import {
  initialRack,
  resizeRack,
  openRackSlot,
  moveRackTile,
  arrangeRack,
  reconcileRack,
  type Rack,
} from "./original/rack";
import { physical, indicator } from "./original/numbers";
import { jokerFace, publicTile } from "./original/tiles";
import { useMemo, useLayoutEffect, useRef } from "react";
import { sound } from "./audio";
import { socket } from "./connection";
import { useState } from "react";
import { face, joker, wild } from "./pieces";
import type { Props } from "./Arena";
import { Flag, Eye } from "lucide-react";
import { Tile, tileName } from "./Tile";
import { OkeyResult } from "./OkeyResult";
const compactRack = matchMedia("(max-width: 620px)");

export default function Tiles({ r, i, names, move, seats, dragged }: Props) {
  const [revealed, reveal] = useState<number[]>([]);
  function flip(id: number) {
    const tile = rackRef.current?.querySelector('[data-tile="' + id + '"]');
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
      tile?.animate(
        [{ transform: "rotateY(90deg)" }, { transform: "rotateY(0deg)" }],
        { duration: 150, easing: "ease-out" },
      );
    reveal((ids) =>
      ids.includes(id) ? ids.filter((n) => n !== id) : [...ids, id],
    );
  }
  const history = useRef<HTMLDialogElement>(null);

  const b = r.board,
    ind = b.indicator,
    mine = !b.between && b.turn === i,
    draw = b.hand.length === 14,
    prev = (i + 3) % 4;
  const storage =
    "rack:" + r.id + ":" + r.round + ":" + i + ":" + b.roundNumber;
  const handKey = b.hand.join(",");
  const j = useMemo(() => jokerFace(indicator(ind)), [ind]);
  const hand = useMemo(
    () => b.hand.map((n) => publicTile(physical(n), j)),
    [handKey, j],
  );
  const [columns, setColumns] = useState(compactRack.matches ? 13 : 16);
  useLayoutEffect(() => {
    const resize = () => setColumns(compactRack.matches ? 13 : 16);
    compactRack.addEventListener("change", resize);
    return () => compactRack.removeEventListener("change", resize);
  }, []);
  const [order, reorder] = useState<Rack>(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storage) || "null");
      if (Array.isArray(saved) && [26, 28, 32].includes(saved.length))
        return reconcileRack(saved, hand, undefined, saved.length / 2);
    } catch {}
    return initialRack(hand, j, true);
  });
  const rackRef = useRef<HTMLDivElement>(null);
  const destination = useRef<
    { at: number; layout: Rack; revision: number } | undefined
  >(undefined);
  const slots = useMemo(() => {
    const pending = destination.current;
    if (pending && hand.length === 15 && b.revision === pending.revision + 1)
      return resizeRack(
        reconcileRack(
          pending.layout,
          hand,
          pending.at,
          pending.layout.length / 2,
        ),
        columns,
      );
    return reconcileRack(resizeRack(order, columns), hand, undefined, columns);
  }, [order, hand, columns]);
  // Show the release position while the server validates the move.
  // Never persist this preview or reveal a stock tile before the server replies.
  const [previewMove, showMove] = useState<{
    revision: number;
    layout: Rack;
    kind: "draw" | "take" | "finish" | "discard";
    tile: number;
  }>();
  const pending =
    previewMove?.revision === b.revision ? previewMove : undefined;
  useLayoutEffect(() => {
    if (!pending) return;
    const reset = () => {
      destination.current = undefined;
      dragged.current = -1;
      showMove(undefined);
    };
    socket.on("notice", reset).on("disconnect", reset);
    return () => {
      socket.off("notice", reset).off("disconnect", reset);
    };
  }, [pending, dragged]);
  const visibleSlots = pending ? resizeRack(pending.layout, columns) : slots;
  const focusMoved = useRef<string | null>(null);
  function readTiles() {
    return Array.from(
      rackRef.current?.querySelectorAll<HTMLElement>("[data-tile]") ?? [],
    );
  }
  useLayoutEffect(() => {
    const nodes = readTiles();
    if (focusMoved.current)
      nodes
        .find((node) => node.dataset.tile === focusMoved.current)
        ?.focus({ preventScroll: true });
    focusMoved.current = null;
  }, [slots]);
  function receive(
    kind: "draw" | "take",
    at = slots.lastIndexOf(null),
    side: "before" | "after" = "before",
  ) {
    if (pending || !mine || !draw || (kind === "take" && b.tops[prev] < 0))
      return;
    const layout = openRackSlot(slots, at, side);
    if (!layout) return;
    destination.current = { at, layout, revision: b.revision };
    if (dragged.current === b.revision + 1) {
      const tile = kind === "take" ? b.tops[prev] : -1;
      const next = [...layout];
      next[at] = tile < 0 ? "stock" : String(tile);
      showMove({ revision: b.revision, layout: next, kind, tile });
    }
    set(-1);
    move(kind);
  }
  function source(kind: "draw" | "take") {
    return {
      draggable: false,
      "data-source": kind,
      onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) =>
        startDrag(e, -1, kind),
      onPointerMove: preview,
      onPointerCancel: cancelPointer,
      onLostPointerCapture: cancelPointer,
      onPointerUp: release,
      onClick: (e: React.MouseEvent) => {
        if (e.detail === 0) receive(kind);
      },
    };
  }
  useLayoutEffect(() => {
    if (slots.length !== order.length || slots.some((v, k) => order[k] !== v)) {
      destination.current = undefined;
      reorder(slots);
    }
    try {
      sessionStorage.setItem(storage, JSON.stringify(slots));
    } catch {}
  }, [slots, order]);
  const [selected, set] = useState(-1),
    [arrange, mode] = useState(false),
    [large, zoom] = useState(false);
  const touch = useRef<{
    tile: number;
    kind?: "draw" | "take";
    ghost?: HTMLElement;
    rev: number;
    pointer: number;
    x: number;
    y: number;
    aim?: "finish" | "discard";
    moving: boolean;
    target: number;
    side?: "before" | "after";
  } | null>(null);
  const suppress = useRef(false);
  const [undo, setUndo] = useState<{ slots: Rack; hand: string } | null>(null);
  function updateRack(next: Rack) {
    setUndo({ slots, hand: handKey });
    reorder(next);
    set(-1);
  }
  function rackMove(n: number, to: number, side?: "before" | "after") {
    const next = moveRackTile(slots, String(n), to, side);
    return next === slots && side
      ? moveRackTile(
          slots,
          String(n),
          to,
          side === "before" ? "after" : "before",
        )
      : next;
  }
  function place(
    n: number,
    to: number,
    side?: "before" | "after",
    focus = false,
  ) {
    if (!b.hand.includes(n)) return false;
    const next = rackMove(n, to, side);
    if (next !== slots) {
      if (focus) focusMoved.current = String(n);
      sound("swap");
      updateRack(next);
    }
    set(-1);
    return next !== slots;
  }
  // Keep hit areas still. Only the faces move until the pointer is released.
  function clearDrag() {
    const drag = touch.current;
    if (!drag) return;
    drag.ghost?.remove();
    document.querySelector("[data-aim]")?.removeAttribute("data-aim");
    touch.current = null;
    const rack = rackRef.current;
    if (!rack) return;
    rack.classList.remove("moving");
    for (const node of readTiles()) {
      node.removeAttribute("data-lift");
      node.style.removeProperty("--shift");
    }
    rack.querySelector("[data-hit]")?.removeAttribute("data-hit");
  }
  useLayoutEffect(() => {
    const cancel = () => {
      suppress.current = true;
      clearDrag();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    window.addEventListener("blur", cancel);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("blur", cancel);
      window.removeEventListener("keydown", escape);
      cancel();
    };
  }, [handKey]);
  useLayoutEffect(() => {
    if (touch.current?.kind && touch.current.rev !== b.revision) clearDrag();
  }, [b.revision]);
  function cancelPointer(e: React.PointerEvent) {
    if (touch.current?.pointer === e.pointerId) {
      suppress.current = true;
      clearDrag();
    }
  }
  function startDrag(
    e: React.PointerEvent<HTMLButtonElement>,
    tile: number,
    kind?: "draw" | "take",
  ) {
    if (pending || !e.isPrimary || e.button !== 0 || touch.current) return;
    suppress.current = false;
    touch.current = {
      tile,
      kind,
      pointer: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      moving: false,
      target: -1,
      rev: b.revision,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function release(e: React.PointerEvent<HTMLButtonElement>) {
    const d = touch.current;
    preview(e);
    if (!d || d.pointer !== e.pointerId) return;
    if (!d.moving || (d.rev !== b.revision && (d.kind || d.aim))) {
      clearDrag();
      return;
    }
    suppress.current = true;
    if (d.kind) {
      clearDrag();
      if (d.target >= 0) {
        dragged.current = b.revision + 1;
        receive(d.kind, d.target, d.side);
      }
    } else if (d.aim && mine && !draw && !arrange && b.hand.includes(d.tile)) {
      clearDrag();
      dragged.current = b.revision + 1;
      showMove({
        revision: b.revision,
        layout: slots.map((id) => (id === String(d.tile) ? null : id)),
        kind: d.aim,
        tile: d.tile,
      });
      move(d.aim, d.tile);
      set(-1);
    } else {
      if (d.target >= 0) place(d.tile, d.target, d.side);
      clearDrag();
    }
  }
  function preview(e: React.PointerEvent<HTMLButtonElement>) {
    const d = touch.current;
    if (!d || e.pointerId !== d.pointer) return;
    const x = e.clientX - d.x,
      y = e.clientY - d.y;
    if (!d.moving && Math.hypot(x, y) < 5) return;
    if (!d.moving) {
      sound("tile");
      d.moving = true;
      rackRef.current!.classList.add("moving");
      if (!d.kind) e.currentTarget.dataset.lift = "";
      const ghost = e.currentTarget.firstElementChild!.cloneNode(
        true,
      ) as HTMLElement;
      ghost.classList.add("flying31");
      ghost.setAttribute("aria-hidden", "true");
      e.currentTarget.closest(".game")!.append(ghost);
      d.ghost = ghost;
    }
    const bounds = d.ghost!.offsetParent?.getBoundingClientRect();
    d.ghost!.style.transform =
      "translate(" +
      (e.clientX - (bounds?.left ?? 0)) +
      "px," +
      (e.clientY - (bounds?.top ?? 0)) +
      "px) translate(-50%,-65%)";
    const rack = rackRef.current!;
    const area = rack.getBoundingClientRect();
    const px = e.clientX,
      py = e.clientY;
    const nearRack =
      px >= area.left - 18 &&
      px <= area.right + 18 &&
      py >= area.top - 18 &&
      py <= area.bottom + 24;
    const table = rack.closest(".game")!;
    table.querySelector("[data-aim]")?.removeAttribute("data-aim");
    d.aim = undefined;
    if (
      !d.kind &&
      d.rev === b.revision &&
      mine &&
      !draw &&
      !arrange &&
      py < area.top - 18 &&
      px >= area.left - 20 &&
      px <= area.right + 32
    ) {
      const goal = table.querySelector<HTMLElement>("[data-finish]")!;
      const pile = table.querySelector<HTMLElement>('[data-drop="0"]')!;
      const flag = goal.getBoundingClientRect();
      const right = pile.getBoundingClientRect();
      const center = flag.left + flag.width / 2;
      const split = (center + right.left + right.width / 2) / 2;
      if (
        py >= flag.top - 45 &&
        Math.abs(px - center) <= Math.max(32, flag.width * 0.8) &&
        py <= flag.bottom + 60
      )
        d.aim = "finish";
      else if (
        py >= flag.top - 45 &&
        (px >= split || (x > 38 && px > area.left + area.width * 0.52))
      )
        d.aim = "discard";
      else if (py >= flag.top - 45 && Math.abs(px - center) < area.width * 0.14)
        d.aim = "finish";
      if (d.aim) (d.aim === "finish" ? goal : pile).dataset.aim = "";
    }
    // The highlighted slot is the committed destination, including row gaps.
    // Keep it until an incoming tile is pulled back towards its source.
    if (d.kind && !nearRack && d.target >= 0 && py >= area.top - 42) return;
    let hit: HTMLElement | undefined;
    if (nearRack) {
      let nearest = Infinity;
      for (const slot of rack.querySelectorAll<HTMLElement>("[data-slot]")) {
        const r = slot.getBoundingClientRect();
        const distance =
          (px - r.left - r.width / 2) ** 2 + (py - r.top - r.height / 2) ** 2;
        if (distance < nearest) {
          hit = slot;
          nearest = distance;
        }
      }
    }
    const k = hit ? Number(hit.dataset.slot) : -1;
    const rect = hit?.getBoundingClientRect();
    const tolerance = Math.min(4, (rect?.width ?? 0) * 0.2);
    const offset = rect ? e.clientX - rect.left - rect.width / 2 : 0;
    const side =
      d.target === k && Math.abs(offset) < tolerance && d.side
        ? d.side
        : offset < 0
          ? "before"
          : "after";
    if (d.target === k && side === d.side) return;
    if (k >= 0 && k !== d.target && slots[k] !== null && d.target >= 0)
      sound("tile");
    d.target = k;
    d.side = side;
    const next = d.kind
      ? (openRackSlot(slots, k, side) ?? slots)
      : rackMove(d.tile, k, side);
    rack.querySelector("[data-hit]")?.removeAttribute("data-hit");
    if (hit && (next !== slots || (d.kind && slots[k] === null)))
      hit.dataset.hit = "";
    for (const node of readTiles()) {
      if (node === e.currentTarget) continue;
      const to = next.indexOf(node.dataset.tile!);
      const shift = to - Number(node.dataset.slot);
      node.style.setProperty(
        "--shift",
        shift ? "translateX(" + shift * 100 + "%)" : "none",
      );
    }
  }
  if (r.winner || b.between)
    return <OkeyResult board={b} names={names} me={i} />;
  return (
    <>
      <h2 aria-live="polite">
        {!mine
          ? names[b.turn] + " oynuyor"
          : draw
            ? "Taş çek veya soldan al"
            : "Bir taş seç ve at"}
      </h2>
      <div className="felt tileTable">
        {seats}
        <div className="okey-center">
          <div className="piles">
            <div>
              <Tile n={ind} ind={ind} />
              <span className="indicatorLabel">
                <Eye size={13} /> Gösterge
              </span>
            </div>
            <div>
              <button
                className="pileAction"
                {...source("draw")}
                aria-label={`Çek · ${b.stock}`}
                disabled={!mine || !draw}
              >
                <span className="tile stockTile">{b.stock}</span>
              </button>
              Deste
            </div>
            <div
              className="finish31"
              data-finish=""
              data-ready={mine && !draw && !arrange}
            >
              <button
                className="pileAction"
                aria-label="Eli bitir"
                disabled={
                  !mine || draw || arrange || !b.hand.includes(selected)
                }
                onClick={() => move("finish", selected)}
              >
                {pending?.kind === "finish" ? (
                  <Tile n={pending.tile} ind={ind} />
                ) : (
                  <span className="goal">
                    <Flag size={23} />
                  </span>
                )}
              </button>
              Bitiş
            </div>
          </div>
        </div>
        <div className="drops">
          {b.tops.map((n, k) => (
            <span
              key={k}
              data-active={
                (mine &&
                  !arrange &&
                  (k === i ? !draw : k === prev && draw && n >= 0)) ||
                undefined
              }
              data-drop={(k - i + 4) % 4}
              title={names[k]}
            >
              {k === prev || k === i ? (
                <button
                  className="pileAction"
                  {...(k === prev ? source("take") : {})}
                  aria-label={k === prev ? "Soldan al" : "Taşı at"}
                  disabled={
                    !mine ||
                    (k === prev
                      ? !draw || n < 0
                      : draw || arrange || !b.hand.includes(selected))
                  }
                  {...(k === i
                    ? {
                        onClick: () => {
                          move("discard", selected);
                          set(-1);
                        },
                      }
                    : {})}
                >
                  <Tile
                    n={
                      k === i && pending?.kind === "discard"
                        ? pending.tile
                        : k === prev && pending?.kind === "take"
                          ? -1
                          : n
                    }
                    ind={ind}
                  />
                </button>
              ) : (
                <Tile n={n} ind={ind} />
              )}
              {k === i ? <b>At →</b> : k === prev ? <b>← Al</b> : null}
            </span>
          ))}
        </div>
      </div>
      <dialog ref={history} className="pileHistory" aria-label="Atılan taşlar">
        {[i, prev].map((k) => (
          <section key={k}>
            <h3>{names[k]}</h3>
            <div className="flex">
              {b.okey?.discards[k].map((tile) => (
                <Tile n={Number(tile.id)} key={tile.id} ind={ind} />
              ))}
              {!b.okey?.discards[k].length && "Henüz taş yok"}
            </div>
          </section>
        ))}
        <button onClick={() => history.current?.close()}>Kapat</button>
      </dialog>
      <div className="rackLine">
        <details
          className="rackOptions"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.currentTarget.open = false;
              e.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary>
            Istaka · {b.hand.length} <span>⌄</span>
          </summary>
          <div
            className="flex tileTools"
            onClick={(e) => {
              if ((e.target as HTMLElement).closest("button")) {
                const menu = e.currentTarget.closest("details")!;
                menu.open = false;
                if (!e.detail) menu.querySelector("summary")?.focus();
              }
            }}
          >
            <button onClick={() => history.current?.showModal()}>
              Atılan taşlar
            </button>
            {b.claim && (
              <button onClick={() => move("indicator")}>Göstergeyi aç</button>
            )}

            <button
              data-sound="sort"
              onClick={() => updateRack(initialRack(hand, j, true))}
            >
              Otomatik
            </button>
            {(["Renk", "Sayı", "Seri", "Çift"] as const).map((text, k) => (
              <button
                key={text}
                data-sound="sort"
                onClick={() => {
                  set(-1);
                  updateRack(
                    k < 2
                      ? reconcileRack(
                          [],
                          [...hand].sort((a, c) => {
                            const x = face(+a.id, ind),
                              y = face(+c.id, ind);
                            return k ? (x % 13) - (y % 13) : x - y;
                          }),
                        )
                      : arrangeRack(hand, j, k === 2 ? "sets" : "pairs", true),
                  );
                }}
              >
                {text}
              </button>
            ))}
            <button
              disabled={!undo || undo.hand !== handKey}
              onClick={() => {
                if (undo) {
                  reorder(undo.slots);
                  setUndo(null);
                  set(-1);
                }
              }}
            >
              Geri al
            </button>
            <button aria-pressed={large} onClick={() => zoom(!large)}>
              {large ? "Küçült" : "Büyüt"}
            </button>
            <button
              aria-pressed={arrange}
              onClick={() => {
                mode(!arrange);
                set(-1);
              }}
            >
              {arrange ? "Bitir" : "Düzenle"}
            </button>
          </div>
        </details>
        <small>
          {mine
            ? draw
              ? "Deste veya soldaki taşı istakana sürükle"
              : "Sağa at veya bitirmek için bayrağa sürükle"
            : "Taşlarını düzenleyebilirsin"}
        </small>
        {arrange && <button onClick={() => mode(false)}>Düzeni kapat</button>}
      </div>
      {arrange && (
        <small>Taşı seç ve yeni yerine dokun. Dolu sırada taşlar kayar.</small>
      )}
      <div
        ref={rackRef}
        style={{
          gridTemplateColumns: `repeat(${columns}, ${large ? "49px" : "minmax(0, 1fr)"})`,
        }}
        className={"rack slots " + (large ? "large" : "")}
        aria-label="Istaka"
        role="group"
        tabIndex={0}
        inert={!!pending}
      >
        {visibleSlots.map((id, k) => {
          const t = id === null || id === "stock" ? -1 : Number(id);
          return (
            <button
              key={id ?? "slot" + k}
              data-slot={k}
              data-tile={t >= 0 ? id : undefined}
              className={id === null ? "gapSlot" : ""}
              aria-label={
                id === "stock"
                  ? "Taş çekiliyor"
                  : id === null
                    ? "Boş yer " + (k + 1)
                    : tileName(t, ind)
              }
              aria-pressed={t >= 0 && t === selected}
              draggable={false}
              data-sound={
                arrange || t < 0 ? undefined : wild(t, ind) ? "joker" : "tile"
              }
              onDoubleClick={t >= 0 && wild(t, ind) ? () => flip(t) : undefined}
              title={
                t >= 0 && wild(t, ind)
                  ? "Okey · Çevirmek için çift tıkla"
                  : undefined
              }
              onKeyDown={(e) => {
                if (t >= 0 && wild(t, ind) && e.key.toLowerCase() === "f") {
                  flip(t);
                  return;
                }
                const delta = (
                  {
                    ArrowUp: -columns,
                    ArrowDown: columns,
                    ArrowLeft: -1,
                    ArrowRight: 1,
                  } as Record<string, number>
                )[e.key];
                if (!delta || t < 0) return;
                e.preventDefault();
                if (
                  Math.abs(delta) === 1 &&
                  Math.floor((k + delta) / columns) !== Math.floor(k / columns)
                )
                  return;
                place(t, k + delta, delta < 0 ? "before" : "after", true);
              }}
              onPointerDown={(e) => {
                suppress.current = false;
                if (t >= 0) startDrag(e, t);
              }}
              onPointerMove={preview}
              onPointerCancel={cancelPointer}
              onLostPointerCapture={cancelPointer}
              onPointerUp={release}
              onClick={(e) => {
                if (suppress.current && e.detail) {
                  suppress.current = false;
                  return;
                }
                if (selected >= 0 && (arrange || t < 0)) place(selected, k);
                else set(selected === t ? -1 : t);
              }}
              style={{
                touchAction: t >= 0 ? "none" : "auto",
              }}
            >
              {id === "stock" && <span className="tile stockTile">◆</span>}
              {t >= 0 &&
                (wild(t, ind) && !revealed.includes(t) ? (
                  <span className="tile jokerBack" role="img" aria-label="Okey">
                    ◆
                  </span>
                ) : (
                  <Tile n={t} ind={ind} />
                ))}
            </button>
          );
        })}
      </div>
      <small>
        Okey {tileName(joker(ind), ind)} · Çevirmek için çift tıkla ·{" "}
        {b.last || "Taşları sürükleyerek düzenle"}
      </small>
    </>
  );
}
