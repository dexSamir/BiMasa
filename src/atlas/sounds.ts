import { boardFor, members, type AtlasView, type AtlasCue } from "./map";

export const atlasSounds = {
  cash: [-4700, 2140, 3180, 1570, 2420],
  roll: [-300, -900, 262, -1700],
  land: [350],
  jail: [-3400, -520, 190, 126, -340],
  freedom: [392, 784],
  vacation: [-650, 659, 880, 988, 784],
  lap: [392, 523, 659, 784],
  passport: [587, 740, 880, 1175],
  surprise: [392, 622, 988],
  gift: [784, 1047, 1319],
  fine: [330, 247, 165],
  rent: [660, 440],
  purchase: [988, 1319, 1568],
  country: [523, 659, 784, 1047, 1319, 1568],
  mortgage: [-860, 440, 294, 220],
  redeem: [440, 660, 880],
  build: [-800, 523, -1100, 784],
  sell: [784, 523],
  fly: [-450, -800, -1700, 988],
  offer: [1175, 880, -240, 1175, 880],
  accept: [659, 988],
  reject: [440, 330],
  bid: [1047],
  exit: [330, 220, 110],
  auction: [-600, 587, 740],
  turn: [494],
  pass: [294],
};
export function atlasCues(before: AtlasView, after: AtlasView, seat: number) {
  const last = before.log[0]?.id ?? 0;
  const sounds: AtlasCue[] = after.log
    .filter((e) => e.id > last)
    .reverse()
    .map((e) => e.cue);
  if (after.rollId !== before.rollId) sounds.unshift("roll");
  if (after.log[0]?.id !== last && after.changes.length > 0)
    sounds.push("cash");
  if (
    after.trades.some(
      (t) =>
        t.deal.to === seat && !before.trades.some((old) => old.id === t.id),
    )
  )
    sounds.push("offer");
  if (after.phase === "auction" && before.phase !== "auction")
    sounds.push("auction");
  if (
    after.lots.some(
      (lot, k) =>
        lot.owner >= 0 &&
        lot.owner !== before.lots[k].owner &&
        boardFor(after)[k].kind === "land" &&
        members(after, k).every((j) => after.lots[j].owner === lot.owner),
    )
  )
    sounds.push("country");
  if (!sounds.length) {
    if (before.actor !== after.actor || before.phase !== after.phase)
      sounds.push(after.phase === "roll" ? "turn" : "pass");
  }
  // A transaction has one audible receipt, even when it also completes a country.
  const audible = sounds.includes("cash")
    ? sounds.filter(name => name === "roll" || name === "cash" || name === "offer")
    : sounds;
  return audible.map((name) => "atlas-" + name);
}

// Attack spacing, sustain, oscillator and pitch ratio give each event a distinct texture.
type Voice = [number, number, OscillatorType, number];
const voices: Partial<Record<AtlasCue, Voice>> = {
  cash: [0.048, 0.31, "sine", 0.99],
  roll: [0.108, 0.08, "triangle", 0.62],
  jail: [0.095, 0.26, "sawtooth", 0.46],
  freedom: [0.13, 0.35, "triangle", 1.2],
  vacation: [0.156, 0.45, "sine", 1.025],
  lap: [0.086, 0.23, "square", 1],
  passport: [0.097, 0.28, "triangle", 1],
  surprise: [0.064, 0.19, "sine", 1.6],
  gift: [0.045, 0.36, "sine", 1.01],
  fine: [0.11, 0.18, "triangle", 0.61],
  rent: [0.065, 0.12, "triangle", 0.6],
  purchase: [0.078, 0.22, "triangle", 1.08],
  country: [0.106, 0.36, "triangle", 1],
  mortgage: [0.064, 0.2, "sawtooth", 0.72],
  redeem: [0.08, 0.26, "sine", 1.4],
  build: [0.08, 0.085, "triangle", 0.55],
  fly: [0.075, 0.32, "sine", 2],
  offer: [0.14, 0.22, "sine", 1],
  accept: [0.065, 0.2, "triangle", 1.3],
  reject: [0.1, 0.14, "square", 0.8],
  auction: [0.088, 0.1, "triangle", 0.53],
  exit: [0.16, 0.4, "sine", 0.54],
};
export function atlasVoice(key: string): Voice | undefined {
  return key.startsWith("atlas-")
    ? voices[key.slice(6) as AtlasCue]
    : undefined;
}
