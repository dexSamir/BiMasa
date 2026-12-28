import {
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
} from "react";
import {
  Pencil,
  Brush,
  Eraser,
  Minus,
  Square,
  RectangleHorizontal,
  Circle,
  PaintBucket,
  Undo2,
  Redo2,
  Trash2,
} from "lucide-react";
import { m } from "framer-motion";
import { socket } from "./connection";
import {
  drawingSchema,
  makeShape,
  simplifyPoints,
} from "./original/drawing/drawing";
import type {
  Drawing,
  DrawingMark,
  DrawingStroke,
  CizgiEntry,
} from "./original/shared";
import type { Props } from "./Arena";
import "./studio.css";
type Point = [number, number];
const palette = [
  "#172343",
  "#ffffff",
  "#8b5550",
  "#ef4444",
  "#fb923c",
  "#facc15",
  "#a3e635",
  "#159254",
  "#14b8a6",
  "#22d3ee",
  "#1596ec",
  "#304ed6",
  "#6d28d9",
  "#c85ada",
  "#ed498d",
  "#a2afbd",
];
const tools = [
  ["pencil", "Kalem", Pencil],
  ["brush", "Fırça", Brush],
  ["eraser", "Silgi", Eraser],
  ["line", "Çizgi", Minus],
  ["square", "Kare", Square],
  ["rectangle", "Dikdörtgen", RectangleHorizontal],
  ["circle", "Daire", Circle],
  ["ellipse", "Elips", Circle],
  ["bucket", "Boya kovası", PaintBucket],
] as const;
const W = 1000,
  H = 625;
function flood(ctx: CanvasRenderingContext2D, [x, y]: Point, color: string) {
  const image = ctx.getImageData(0, 0, W, H),
    data = new Uint32Array(image.data.buffer);
  const first =
      Math.min(H - 1, Math.floor(y * H)) * W +
      Math.min(W - 1, Math.floor(x * W)),
    old = data[first];
  const next = new Uint32Array(
    new Uint8Array([
      ...color
        .slice(1)
        .match(/../g)!
        .map((v) => parseInt(v, 16)),
      255,
    ]).buffer,
  )[0];
  if (old === next) return;
  const stack = new Int32Array(W * H);
  let count = 0;
  function push(p: number) {
    if (data[p] === old) {
      data[p] = next;
      stack[count++] = p;
    }
  }
  push(first);
  while (count) {
    const p = stack[--count];
    if (p % W) push(p - 1);
    if (p % W < W - 1) push(p + 1);
    push(p - W);
    push(p + W);
  }
  ctx.putImageData(image, 0, 0);
}
function paint(ctx: CanvasRenderingContext2D, mark: DrawingMark) {
  ctx.lineJoin = ctx.lineCap = "round";
  ctx.strokeStyle = ctx.fillStyle =
    mark.tool === "eraser" ? "#fff" : mark.color;
  ctx.lineWidth = mark.size * (mark.tool === "brush" ? 1.7 : 1);
  ctx.beginPath();
  if ("points" in mark) {
    const p = mark.points;
    if (mark.tool === "bucket") return flood(ctx, p[0], mark.color);
    ctx.moveTo(p[0][0] * W, p[0][1] * H);
    for (let k = 1; k < p.length - 1; k++)
      ctx.quadraticCurveTo(
        p[k][0] * W,
        p[k][1] * H,
        ((p[k][0] + p[k + 1][0]) * W) / 2,
        ((p[k][1] + p[k + 1][1]) * H) / 2,
      );
    ctx.lineTo(p.at(-1)![0] * W + 0.01, p.at(-1)![1] * H);
  } else {
    const x = mark.from[0] * W,
      y = mark.from[1] * H,
      u = mark.to[0] * W,
      v = mark.to[1] * H;
    if (mark.tool === "line") {
      ctx.moveTo(x, y);
      ctx.lineTo(u, v);
    } else if (mark.tool === "circle" || mark.tool === "ellipse")
      ctx.ellipse(
        (x + u) / 2,
        (y + v) / 2,
        Math.abs(u - x) / 2,
        Math.abs(v - y) / 2,
        0,
        0,
        Math.PI * 2,
      );
    else ctx.rect(x, y, u - x, v - y);
    if (mark.fill && mark.tool !== "line") return ctx.fill();
  }
  ctx.stroke();
}
function render(c: HTMLCanvasElement, d: Drawing) {
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);
  for (const mark of d.strokes) paint(ctx, mark);
}
export function Picture({ art }: { art: Drawing }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const key = JSON.stringify(art);
  useLayoutEffect(() => render(ref.current!, art), [key]);
  return (
    <canvas
      width={W}
      height={H}
      ref={ref}
      className="paper sketch"
      aria-label="Oyuncunun çizimi"
    />
  );
}
export function Contribution({
  entry,
  report,
}: {
  entry: CizgiEntry;
  report: () => void;
}) {
  const [hidden, hide] = useState(false);
  if (hidden) return <small>İçerik gizlendi</small>;
  return (
    <div className="contribution">
      {entry.fallback ? (
        "Süre doldu"
      ) : entry.kind === "drawing" ? (
        <Picture art={entry.drawing} />
      ) : (
        <b>{entry.text}</b>
      )}
      <div>
        <button onClick={() => hide(true)}>Gizle</button>
        <button
          onClick={() => {
            report();
            hide(true);
          }}
        >
          Bildir
        </button>
      </div>
    </div>
  );
}
type Send = (
  kind: string,
  data?: { drawing?: Drawing; seq?: number; text?: string },
) => void;
function Canvas({
  initial,
  version,
  send,
}: {
  initial?: Drawing;
  version: number;
  send: Send;
}) {
  const canvas = useRef<HTMLCanvasElement>(null),
    [base] = useState(() => document.createElement("canvas"));
  const [art, set] = useState<Drawing>(initial ?? { strokes: [] }),
    [tool, choose] = useState<DrawingMark["tool"]>("pencil"),
    [color, tint] = useState(palette[0]),
    [size, width] = useState(7),
    [fill, solid] = useState(false),
    [warning, warn] = useState("");
  const past = useRef<Drawing[]>([]),
    future = useRef<Drawing[]>([]),
    seq = useRef(version),
    timer = useRef(0),
    pending = useRef<Drawing | undefined>(undefined);
  // A newer server draft can arrive through another tab or reconnect.
  useLayoutEffect(() => {
    if (version <= seq.current || !initial) return;
    seq.current = version;
    clearTimeout(timer.current);
    timer.current = 0;
    active.current = null;
    past.current = [];
    future.current = [];
    set(initial);
  }, [version, initial]);
  const active = useRef<{ id: number; points: Point[] } | null>(null);
  useLayoutEffect(() => {
    const c = base;
    c.width = W;
    c.height = H;
    render(c, art);
    canvas.current!.getContext("2d")!.drawImage(c, 0, 0);
  }, [art]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function publish(d: Drawing) {
    pending.current = d;
    if (timer.current) return;
    timer.current = window.setTimeout(() => {
      timer.current = 0;
      const drawing = pending.current;
      if (drawing && drawingSchema.safeParse(drawing).success)
        send("ink", { drawing, seq: ++seq.current });
    }, 110);
  }
  function commit(d: Drawing, record = true) {
    if (!drawingSchema.safeParse(d).success) {
      warn("Çizim sınırına ulaştın. Geri al veya çizimi gönder.");
      render(canvas.current!, art);
      publish(art);
      return;
    }
    if (record) {
      past.current = [...past.current.slice(-59), art];
      future.current = [];
    }
    warn("");
    set(d);
    publish(d);
  }
  function point(e: PointerEvent<HTMLCanvasElement>): Point {
    const r = e.currentTarget.getBoundingClientRect(),
      clamp = (v: number) =>
        Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;
    return [
      clamp((e.clientX - r.left) / r.width),
      clamp((e.clientY - r.top) / r.height),
    ];
  }
  function trace(e: PointerEvent<HTMLCanvasElement>, finish = false) {
    const a = active.current;
    if (!a || a.id !== e.pointerId) return;
    const p = point(e);
    if (tool !== "bucket" && a.points.length < 3600) a.points.push(p);
    const mark: DrawingMark =
      tool === "brush" ||
      tool === "bucket" ||
      tool === "pencil" ||
      tool === "eraser"
        ? { tool, color, size, points: simplifyPoints(a.points) }
        : makeShape(tool, a.points[0], p, color, size, fill, e.shiftKey);
    const d = { strokes: [...art.strokes, mark] };
    if (finish) {
      active.current = null;
      commit(d);
      return;
    }
    const ctx = canvas.current!.getContext("2d")!;
    ctx.drawImage(base, 0, 0);
    paint(ctx, mark);
    if (tool !== "bucket") publish(d);
  }
  function selectColor(value: string) {
    tint(value);
    if (tool === "eraser") choose("pencil");
  }
  function cancel() {
    if (active.current) {
      active.current = null;
      render(canvas.current!, art);
      publish(art);
    }
  }
  return (
    <div className="studio">
      <div className="pens">
        {tools.map(([id, name, Icon]) => (
          <button
            key={id}
            type="button"
            onPointerDown={(event) => {
              if (event.button === 0 && event.isPrimary) choose(id);
            }}
            title={name}
            aria-label={name}
            aria-pressed={tool === id}
            onClick={() => choose(id)}
          >
            <Icon
              size={19}
              style={
                id === "ellipse" ? { transform: "scaleY(.65)" } : undefined
              }
            />
          </button>
        ))}
        {["circle", "ellipse", "square", "rectangle"].includes(tool) && (
          <button aria-pressed={fill} onClick={() => solid(!fill)}>
            Dolu
          </button>
        )}
        <input
          aria-label="Kalınlık"
          type="range"
          min={1}
          max={32}
          value={size}
          onChange={(e) => width(+e.target.value)}
        />
      </div>
      <div className="pigments">
        {palette.map((c, k) => (
          <button
            key={c}
            type="button"
            onPointerDown={(event) => {
              if (event.button === 0 && event.isPrimary) selectColor(c);
            }}
            style={{ background: c }}
            aria-label={"Renk " + (k + 1)}
            aria-pressed={tool !== "eraser" && color === c}
            onClick={() => selectColor(c)}
          />
        ))}
      </div>
      <canvas
        width={W}
        height={H}
        className="paper"
        aria-label="Çizim alanı"
        ref={canvas}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0 || active.current) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          active.current = { id: e.pointerId, points: [point(e)] };
          trace(e);
        }}
        onPointerMove={(e) => {
          if (tool !== "bucket") trace(e);
        }}
        onPointerUp={(e) => trace(e, true)}
        onPointerCancel={cancel}
        onLostPointerCapture={cancel}
      />
      <div className="pens">
        <button
          aria-label="Geri al"
          disabled={!past.current.length}
          onClick={() => {
            future.current.push(art);
            commit(past.current.pop()!, false);
          }}
        >
          <Undo2 />
        </button>
        <button
          aria-label="Yinele"
          disabled={!future.current.length}
          onClick={() => {
            past.current.push(art);
            commit(future.current.pop()!, false);
          }}
        >
          <Redo2 />
        </button>
        <button
          aria-label="Temizle"
          disabled={!art.strokes.length}
          onClick={() => commit({ strokes: [] })}
        >
          <Trash2 />
        </button>
        <button
          className="primary"
          disabled={!art.strokes.length}
          onClick={() => {
            clearTimeout(timer.current);
            timer.current = 0;
            send("painting", { drawing: art });
          }}
        >
          Çizimi gönder
        </button>
      </div>
      {warning && <small role="alert">{warning}</small>}
    </div>
  );
}
export function Studio({ r, i, names, move, seats }: Props) {
  const b = r.board,
    s = b.scoring,
    mine = b.turn === i,
    prev = b.previousEntry;
  const [text, write] = useState("");
  const send: Send = (kind, data) => {
    if (socket.connected)
      socket.emit(
        "action",
        "move",
        { kind, ...data, step: b.step, revision: b.revision },
        r.id,
        r.round,
      );
  };
  const draw = s ? mine && s.phase === "draw" : !!(b.step % 2) && !b.done[i];
  const guess = s
    ? !mine && ["draw", "guess"].includes(s.phase) && !b.done[i]
    : !draw && !b.done[i];
  const report = (player: string, step: number) =>
    socket.emit("action", "artReport", r.id, r.round, { player, step });
  return (
    <m.div
      className="party drawingParty"
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
    >
      <div className="title">
        <h2 aria-live="polite">
          {s
            ? names[b.turn] +
              (s.phase === "draw" ? " çiziyor" : "") +
              " · " +
              b.roundNumber +
              ". tur · Hedef " +
              s.target
            : "Adım " + (b.step + 1) + " / " + names.length}
        </h2>
      </div>
      {!r.winner && seats}
      {s?.phase === "choose" && (
        <>
          {s.last?.reason === "choiceExpired" && (
            <p>Süre doldu, çizim sırası geçti.</p>
          )}
          <b>{mine ? "Bir kelime seç" : "Çizer kelime seçiyor…"}</b>
          <div className="flex">
            {s.choices?.map((w, k) => (
              <button key={w} onClick={() => move("pick", k)}>
                {w}
              </button>
            ))}
          </div>
        </>
      )}
      {s && s.phase !== "choose" && (
        <p role="status">
          {s.correct.length} kişi bildi ·{" "}
          {s.correct.map((id) => names[+id]).join(", ")}{" "}
          {s.answer && <strong>Cevap · {s.answer}</strong>}
        </p>
      )}
      {prev && (
        <>
          <small>{names[+prev.player]} → Sen</small>
          <Contribution entry={prev} report={() => report(prev.player, prev.step)} />
        </>
      )}
      {draw && (
        <Canvas initial={b.art} version={b.draftVersion ?? 0} send={send} />
      )}
      {s && !draw && b.art && (
        <Contribution
          entry={{
            kind: "drawing",
            drawing: b.art,
            player: s.drawer,
            step: b.step,
          }}
          report={() => report(s.drawer, b.step)}
        />
      )}
      {guess && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) {
              send(s ? "guess" : "sentence", { text });
              if (s) write("");
            }
          }}
        >
          <input
            aria-label={b.step ? "Tahmin" : "Cümle"}
            maxLength={120}
            value={text}
            placeholder={b.step ? "Tahminini yaz" : "Kısa bir cümle yaz"}
            onChange={(e) => write(e.target.value)}
          />
          <button className="primary" disabled={!text.trim()}>
            {s ? "Tahmin et" : "Cümleyi gönder"}
          </button>
        </form>
      )}
      {!s && b.done[i] && <p>Kaydedildi. Diğer oyuncular bekleniyor…</p>}
      {!r.winner && (
        <small>Kişisel bilgi, hakaret ve uygunsuz içerik paylaşma.</small>
      )}
    </m.div>
  );
}
