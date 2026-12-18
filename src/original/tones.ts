const tones = {
  play: [[410, 220, 0.065]],
  draw: [[175, 335, 0.078]],
  skip: [[490, 135, 0.1]],
  reverse: [
    [195, 630, 0.092],
    [535, 310, 0.075],
  ],
  draw2: [
    [540, 280, 0.05],
    [410, 180, 0.071],
  ],
  wild4: [
    [650, 400, 0.05],
    [530, 340, 0.05],
    [420, 270, 0.05],
    [310, 145, 0.09],
  ],
  wild: [
    [440, 490, 0.056],
    [570, 670, 0.064],
    [745, 850, 0.072],
  ],
  declare: [
    [520, 730, 0.068],
    [740, 960, 0.09],
  ],
  uno: [[350, 168, 0.12]],
  tile: [[420, 530, 0.08]],
  discard: [[260, 165, 0.08]],
  turn: [
    [590, 665, 0.056],
    [795, 880, 0.06],
  ],
  finish: [
    [465, 515, 0.085],
    [625, 700, 0.085],
    [840, 980, 0.14],
  ],
  message: [
    [640, 720, 0.062],
    [825, 925, 0.1],
  ],
} as const;
export const isOriginal = (key: string) => Object.hasOwn(tones, key);
let tileImpact: AudioBuffer | undefined;
export function originalCue(
  key: string,
  context: AudioContext,
  output: GainNode,
  start: number,
  active: Set<AudioScheduledSourceNode>,
) {
  const cue =
    key === "win"
      ? "finish"
      : key === "color"
        ? "wild"
        : (key as keyof typeof tones);
  if (!Object.hasOwn(tones, cue)) return false;
  if (cue === "tile") {
    // Original local synthesis: a broadband contact transient and damped ceramic/plastic modes.
    // Cached PCM avoids network requests and oscillator setup for each rack placement.
    if (!tileImpact) {
      const rate = context.sampleRate;
      tileImpact = context.createBuffer(1, Math.ceil(rate * 0.1), rate);
      const samples = tileImpact.getChannelData(0);
      let seed = 17;
      for (let index = 0; index < samples.length; index++) {
        const time = index / rate;
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
        const noise = seed / 2147483648;
        const attack = Math.min(1, time / 0.0007);
        samples[index] =
          attack *
          (0.17 * noise * Math.exp(-time * 540) +
            0.12 * Math.sin(2 * Math.PI * 1870 * time) * Math.exp(-time * 105) +
            0.07 * Math.sin(2 * Math.PI * 3210 * time) * Math.exp(-time * 160) +
            0.09 * Math.sin(2 * Math.PI * 290 * time) * Math.exp(-time * 85));
      }
    }
    const source = context.createBufferSource();
    source.buffer = tileImpact;
    source.connect(output);
    source.start(start);
    active.add(source);
    source.onended = () => {
      active.delete(source);
      source.disconnect();
    };
    return true;
  }
  tones[cue].forEach(([from, to, duration], index) => {
    const beat = start + index * (cue === "finish" ? 0.058 : 0.041);
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.setValueAtTime(from, beat);
    oscillator.frequency.exponentialRampToValueAtTime(to, beat + duration);
    gain.gain.setValueAtTime(0.001, beat);
    gain.gain.exponentialRampToValueAtTime(0.052, beat + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, beat + duration);
    oscillator.connect(gain).connect(output);
    oscillator.start(beat);
    oscillator.stop(beat + duration + 0.008);
    active.add(oscillator);
    oscillator.onended = () => {
      active.delete(oscillator);
      oscillator.disconnect();
      gain.disconnect();
    };
  });
  return true;
}
