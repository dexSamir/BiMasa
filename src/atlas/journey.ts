import { boardFor, type AtlasView } from "./map";

export const castMs = 820;
export const moveAt = castMs + 220;
export const pauseMs = 620;
export function journey(v: AtlasView) {
  const route = boardFor(v);
  const steps: { at: number; ms: number; stop: boolean; arrival: boolean }[] =
    [];
  let ms = moveAt,
    at = v.path[0];
  for (const [index, destination] of v.path.slice(1).entries()) {
    const distance = (destination - at + v.lots.length) % v.lots.length;
    if (!distance) continue;
    const redirect = index > 0 && route[at].kind === "post";
    const arrested =
      route[destination].kind === "customs" && v.players[v.roller].held > 0;
    const previousSpeed = redirect ? 2.5 * 2.25 : index === 0 ? 1.5 : 1;
    const speedUp = arrested ? 3 : index === 0 ? 1.5 : 1;
    const legMs =
      Math.min((index ? 74 : 104) * distance, 1500) / (previousSpeed * speedUp);
    // Reserve a little more time for the last tile without extending the leg.
    const interval = legMs / (distance + 0.45);
    for (let k = 0; k < distance; k++) {
      at = (at + 1) % v.lots.length;
      const arrival = k === distance - 1;
      ms += interval * (arrival ? 1.45 : 1);
      steps.push({
        at,
        ms,
        arrival,
        stop: arrival && index + 2 < v.path.length,
      });
    }
    if (index + 2 < v.path.length) ms += pauseMs;
  }
  return { steps, duration: ms + 100 };
}
