import { atlasSounds, atlasVoice } from "./atlas/sounds";
import { originalCue, isOriginal } from "./original/tones";
import { useSyncExternalStore } from "react";
const defaults = {
  enabled: true,
  volume: 45,
  game: true,
  ui: true,
  notify: true,
};
type Settings = typeof defaults;
let settings = { ...defaults };
try {
  const old = JSON.parse(localStorage.familyAudio || "{}");
  for (const key of ["enabled", "game", "ui", "notify"] as const)
    if (typeof old[key] === "boolean") settings[key] = old[key];
  if (Number.isFinite(old.volume))
    settings.volume = Math.min(100, Math.max(0, old.volume));
} catch {}
const subscribers = new Set<() => void>();
export function useAudio() {
  return useSyncExternalStore(
    (fn) => {
      subscribers.add(fn);
      return () => {
        subscribers.delete(fn);
      };
    },
    () => settings,
  );
}
let coinsRequested = false;
let coins: Promise<AudioBuffer | undefined> | undefined;
export function preloadCoins() {
  coinsRequested = true;
  const ctx = context;
  if (!ctx) return;
  return coins ??= fetch(new URL("./atlas/coins.mp3", import.meta.url))
    .then(file => {
      if (!file.ok) throw Error("Coin sample unavailable");
      return file.arrayBuffer();
    })
    .then(bytes => ctx.decodeAudioData(bytes))
    .catch(() => {
      coins = undefined;
      return undefined;
    });
}
let context: AudioContext | undefined,
  master: GainNode | undefined,
  noise: AudioBuffer | undefined;
const active = new Set<AudioScheduledSourceNode>();
const recent = new Map<string, number>();
function unlock() {
  if (!settings.enabled || !settings.volume || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = settings.volume / 100;
      master.connect(context.destination);
    }
    if (coinsRequested && !coins) void preloadCoins();
    if (context.state === "suspended") void context.resume().catch(() => {});
  } catch {}
}
export function setAudio(patch: Partial<Settings>) {
  settings = { ...settings, ...patch };
  try {
    localStorage.familyAudio = JSON.stringify(settings);
  } catch {}
  if (
    !settings.enabled ||
    !settings.volume ||
    patch.ui === false ||
    patch.notify === false ||
    patch.game === false
  ) {
    for (const source of active) source.stop();
    active.clear();
  }
  if (master) master.gain.value = settings.enabled ? settings.volume / 100 : 0;
  subscribers.forEach((fn) => fn());
  if (settings.enabled) unlock();
}
const notes: Record<string, number[]> = {
  ...Object.fromEntries(
    Object.entries(atlasSounds).map(([name, notes]) => [
      "atlas-" + name,
      notes,
    ]),
  ),
  tap: [410],
  join: [390, 510],
  found: [440, 660],
  ready: [620],
  again: [520, 780],
  message: [745, 600],
  invite: [523, 784, 880],
  turn: [660],
  tie: [392, 392],
  win: [523, 659, 784, 1046],
  loss: [440, 330],
  handWin: [392, 587, 784, 988],
  deal: [-900, -1300, -1800],
  draw: [-1350],
  play: [-1650, 330],
  color: [-1550, 659, 880],
  card: [-1100],
  rack: [820, 680, 540],
  tile: [1050],
  tileDraw: [750, 960],
  discard: [710, 480],
  swap: [930, 810],
  joker: [988, 1318],
  sort: [660, 830],
  prompt: [392, 523],
  submit: [500, 700],
  voteOpen: [740, 880],
  vote: [790],
  score: [392, 494, 587],
  roundWin: [523, 659, 988],
  subject: [440, 554],
  choose: [493],
  canvas: [523, 698],
  tool: [784],
  drawing: [523, 784],
  guessOpen: [587, 740],
  guess: [698, 880],
  story: [440, 554, 659, 880],
  reveal: [494, 659],
};
export function sound(key: string, offset = 0) {
  const cat =
    key === "tap"
      ? "ui"
      : ["message", "invite", "join", "found"].includes(key)
        ? "notify"
        : "game";
  const ctx = context,
    output = master,
    now = performance.now();
  if (
    !settings.enabled ||
    !settings.volume ||
    !settings[cat] ||
    !ctx ||
    !output ||
    ctx.state === "closed" ||
    (!notes[key] && !isOriginal(key)) ||
    now - (recent.get(key) ?? -1000) < 85
  )
    return;
  recent.set(key, now);
  if (key === "atlas-cash") {
    const when = ctx.currentTime + offset;
    void preloadCoins()?.then(sample => {
      if (!sample || ctx !== context || !settings.enabled || !settings.game || !settings.volume) return;
      const source = ctx.createBufferSource();
      source.buffer = sample;
      source.connect(output);
      active.add(source);
      source.onended = () => {
        active.delete(source);
        source.disconnect();
      };
      source.start(Math.max(ctx.currentTime, when));
    });
    return;
  }
  const voice = atlasVoice(key);
  const limit = key.startsWith("atlas-") ? 32 : 9;
  try {
    if (
      active.size >= limit ||
      originalCue(
        ["swap", "tileDraw", "rack", "sort"].includes(key) ? "tile" : key,
        ctx,
        output,
        ctx.currentTime + offset,
        active,
      )
    )
      return;
    notes[key].forEach((hz, i) => {
      const whoosh = key === "atlas-roll" && i === 0;
      if (active.size >= limit) return;
      const start = ctx.currentTime + offset + i * (voice?.[0] ?? 0.072),
        gain = ctx.createGain();
      let src: AudioScheduledSourceNode,
        tail = voice?.[1] ?? 0.15;
      if (hz < 0) {
        if (!noise) {
          noise = ctx.createBuffer(
            1,
            Math.ceil(ctx.sampleRate * 0.48),
            ctx.sampleRate,
          );
          const samples = noise.getChannelData(0);
          for (let j = 0; j < samples.length; j++)
            samples[j] = Math.random() * 2 - 1;
        }
        const s = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter();
        s.buffer = noise;
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(-hz, start);
        if (whoosh) {
          filter.Q.value = 0.65;
          filter.frequency.exponentialRampToValueAtTime(3400, start + 0.19);
          filter.frequency.exponentialRampToValueAtTime(180, start + 0.46);
        } else filter.frequency.exponentialRampToValueAtTime(480, start + 0.09);
        s.connect(filter).connect(gain);
        src = s;
        tail = whoosh ? 0.47 : 0.1;
      } else {
        const o = ctx.createOscillator();
        const wood = [
          "tile",
          "tileDraw",
          "swap",
          "rack",
          "discard",
          "joker",
          "sort",
        ].includes(key);
        o.type = voice?.[2] ?? (wood ? "triangle" : "sine");
        o.frequency.setValueAtTime(hz, start);
        if (voice)
          o.frequency.exponentialRampToValueAtTime(
            hz * voice[3],
            start + tail * 0.75,
          );
        if (wood) {
          o.frequency.exponentialRampToValueAtTime(hz * 0.84, start + 0.04);
          tail = 0.075;
        }
        o.connect(gain);
        src = o;
      }
      gain.connect(output);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(
        hz < 0
          ? 0.17
          : voice?.[2] === "sawtooth" || voice?.[2] === "square"
            ? 0.035
            : 0.085,
        start + (whoosh ? 0.18 : 0.006),
      );
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tail);
      active.add(src);
      src.onended = () => {
        active.delete(src);
        src.disconnect();
        gain.disconnect();
      };
      src.start(start);
      src.stop(start + tail + 0.01);
    });
  } catch {
    /* Audio is optional even when a browser suspends its device. */
  }
}
export function listen() {
  const handle = (e: Event) => {
    if (!e.isTrusted) return;
    unlock();
    if (e.type === "click" && e.target instanceof Element) {
      const action = e.target.closest("button");
      if (action?.dataset.sound) sound(action.dataset.sound);
      else if (action?.matches(".mode,.cover,.hero .primary,form .primary"))
        sound("tap");
    }
  };
  const cleanup = () => {
    void context?.close().catch(() => {});
    context = undefined;
    master = undefined;
    noise = undefined;
    active.clear();
  };
  const events = ["click", "keydown", "pointerdown"];
  events.forEach((e) => window.addEventListener(e, handle, true));
  window.addEventListener("pagehide", cleanup);
  return () => {
    events.forEach((e) => window.removeEventListener(e, handle, true));
    window.removeEventListener("pagehide", cleanup);
    cleanup();
  };
}
