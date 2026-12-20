import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { AtlasView } from "./map";
import { journey, castMs, moveAt, pauseMs } from "./journey";

export function position(k: number, n: number) {
  return k < n
    ? [k, 0]
    : k < 2 * n
      ? [n, k - n]
      : k < 3 * n
        ? [3 * n - k, n]
        : [0, 4 * n - k];
}
function coordinate(index: number, n: number, offset: number) {
  const corner = index === 0 || index === n;
  const start = index === 0 ? 0 : index + 0.5;
  return ((start + offset * (corner ? 1.5 : 1)) * 100) / (n + 2) + "%";
}
export function pawnPoint(
  v: AtlasView,
  seat: number,
  at: number,
  rest = false,
) {
  const n = v.lots.length / 4,
    [col, row] = position(at, n);
  const shared =
    rest && v.players.some((p, i) => i !== seat && !p.out && p.at === at);
  return {
    left: coordinate(col, n, shared ? 0.16 + (seat % 4) * 0.22 : 0.5),
    top: coordinate(row, n, shared ? 0.17 + Math.floor(seat / 4) * 0.24 : 0.5),
  };
}

// Replay only live rolls. A newly connected seat starts at the authoritative position.
export function useJourney(
  live: AtlasView,
  reduced: boolean,
  pawn: RefObject<HTMLSpanElement | null>,
) {
  const last = useRef(live);
  const running = useRef<Animation | undefined>(undefined);
  const [frame, set] = useState<{
    view: AtlasView;
    stage: "cast" | "result" | "move" | "stop";
  }>();
  const { rollId } = live;
  useLayoutEffect(() => {
    const before = last.current;
    last.current = live;
    if (before.rollId === rollId || !rollId || live.phase === "end") {
      set(undefined);
      return;
    }
    const { steps, duration } = journey(live);
    const view = {
      ...before,
      rollId,
      dice: live.dice,
      changes: [],
      roller: live.roller,
    };
    set({ view, stage: "cast" });
    const timers = [
      window.setTimeout(
        () => set({ view, stage: "result" }),
        reduced ? 50 : castMs,
      ),
    ];
    const points: Keyframe[] = [
      {
        ...pawnPoint(before, live.roller, live.path[0], true),
        offset: moveAt / duration,
      },
    ];
    timers.push(window.setTimeout(() => set({ view, stage: "move" }), moveAt));
    for (const [index, step] of steps.entries()) {
      const point = pawnPoint(
        live,
        live.roller,
        step.at,
        index === steps.length - 1,
      );
      // Easing belongs to the starting keyframe. Its initial slope matches cruise speed.
      if (step.arrival)
        points[points.length - 1].easing =
          "cubic-bezier(0.33, 0.48, 0.67, 0.90)";
      points.push({ ...point, offset: step.ms / duration });
      if (step.stop) {
        const stopView = {
          ...view,
          players: view.players.map((p, i) =>
            i === live.roller ? { ...p, at: step.at } : p,
          ),
        };
        points.push({ ...point, offset: (step.ms + pauseMs) / duration });
        timers.push(
          window.setTimeout(
            () => set({ view: stopView, stage: "stop" }),
            step.ms,
          ),
          window.setTimeout(
            () => set({ view: stopView, stage: "move" }),
            step.ms + pauseMs,
          ),
        );
      }
    }
    // One continuous timeline per roll. The only repeated waypoint is a card reveal.
    const animation =
      !reduced && steps.length
        ? pawn.current?.animate(
            [
              { ...points[0], offset: 0 },
              ...points,
              { ...points.at(-1), offset: 1 },
            ],
            { duration, fill: "forwards", easing: "linear" },
          )
        : undefined;
    running.current = animation;
    timers.push(window.setTimeout(() => set(undefined), duration));
    return () => {
      animation?.cancel();
      timers.forEach(clearTimeout);
    };
  }, [rollId, reduced]);
  // Keep the last keyframe until React has committed the final board position.
  useLayoutEffect(() => {
    if (!frame) running.current?.cancel();
  }, [frame]);
  useLayoutEffect(() => {
    last.current = live;
  }, [live]);
  return live.phase === "end" ? undefined : frame;
}
