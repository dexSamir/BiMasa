import { useLayoutEffect, useRef, useState } from "react";
import { m, useReducedMotion } from "framer-motion";
import type { Board, TileMovement } from "./model";
import { socket } from "./connection";
import { sound } from "./audio";
import { Tile } from "./Tile";

type Point = { x: number; y: number };
type Flight = { event: TileMovement; from: Point; to: Point };

export function TileMotion({
  board,
  me,
  dragged,
}: {
  dragged: React.MutableRefObject<number>;
  board: Board;
  me: number;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const seen = useRef(board.revision);
  const connection = useRef(socket.id);
  const queue = useRef<Flight[]>([]);
  const [flight, show] = useState<Flight>();
  const reduced = useReducedMotion();
  const previous = useRef(new Map<string, Point>());

  useLayoutEffect(() => {
    const game = anchor.current!.closest(".game")!;
    const points = new Map<string, Point>();
    for (const el of game.querySelectorAll<HTMLElement>(
      "[data-finish],[data-seat],[data-drop],[data-source=draw],[data-tile]",
    )) {
      const rect = el.getBoundingClientRect();
      const key = ["finish", "seat", "drop", "source", "tile"].find(
        (k) => el.dataset[k] !== undefined,
      )!;
      points.set(key + el.dataset[key], {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      });
    }
    if (connection.current !== socket.id) {
      connection.current = socket.id;
      seen.current = board.revision;
      queue.current = [];
      show(undefined);
    }
    for (const event of board.movements ?? []) {
      if (event.revision <= seen.current) continue;
      const k = (event.actor - me + 4) % 4;
      const sending = event.kind === "discard" || event.kind === "finish";
      if (k === 0 && event.revision === dragged.current) {
        sound(sending ? "discard" : "tileDraw");
        continue;
      }
      const spot = (id: string) => points.get(id) ?? previous.current.get(id);
      const seat = spot("seat" + k);
      const own =
        k !== 0
          ? undefined
          : event.kind === "draw"
            ? points.get(
                "tile" +
                  board.hand.find((n) => !previous.current.has("tile" + n)),
              )
            : spot("tile" + event.tile);
      const player = own ?? seat;
      const pile =
        event.kind === "finish"
          ? spot("finish")
          : event.kind === "draw"
            ? spot("sourcedraw")
            : spot("drop" + (sending ? k : (k + 3) % 4));
      if (player && pile)
        queue.current.push({
          event,
          from: sending ? player : pile,
          to: sending ? pile : player,
        });
    }
    seen.current = board.revision;
    previous.current = points;
    if (!flight && queue.current.length) show(queue.current.shift());
  }, [board.revision, me, flight]);

  useLayoutEffect(() => {
    if (!flight) return;
    sound(
      ["discard", "finish"].includes(flight.event.kind)
        ? "discard"
        : "tileDraw",
    );
    const timer = window.setTimeout(
      () => show(queue.current.shift()),
      reduced ? 100 : 215,
    );
    return () => clearTimeout(timer);
  }, [flight, reduced]);

  return (
    <span ref={anchor} aria-hidden="true" className="flightLayer">
      {flight && (
        <m.span
          key={flight.event.revision}
          data-flight={flight.event.kind}
          data-actor={flight.event.actor}
          initial={{ ...(reduced ? flight.to : flight.from), opacity: 0.85 }}
          animate={{ ...flight.to, opacity: [0.85, 1, 0] }}
          transition={{ duration: reduced ? 0.09 : 0.21, ease: "easeInOut" }}
        >
          {flight.event.kind === "draw" ? (
            <span className="tile backTile" />
          ) : (
            <Tile n={flight.event.tile} ind={board.indicator} />
          )}
        </m.span>
      )}
    </span>
  );
}
