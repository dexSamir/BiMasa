import { boardFor, type AtlasView } from "./map";

export const castMs = 820;
export const moveAt = castMs + 220;
export const pauseMs = 620;
export function journey(v: AtlasView) {
  const steps: { at: number; ms: number; stop: boolean }[] = [];
  let ms = moveAt,
    at = v.path[0];
  for (const [index, destination] of v.path.slice(1).entries()) {
    const distance = (destination - at + v.lots.length) % v.lots.length;
    const redirect = index > 0 && boardFor(v)[at].kind === "post";
    const interval =
      Math.min(index ? 74 : 104, 1500 / Math.max(distance, 1)) /
      (redirect ? 2.5 * 2.25 : index === 0 ? 1.5 : 1);
    for (let k = 0; k < distance; k++) {
      at = (at + 1) % v.lots.length;
      ms += interval;
      steps.push({
        at,
        ms,
        stop: at === destination && index + 2 < v.path.length,
      });
    }
    if (index + 2 < v.path.length) ms += pauseMs;
  }
  return { steps, duration: ms + 100 };
}
