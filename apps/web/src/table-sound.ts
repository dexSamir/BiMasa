const tones = {
  play: [[410, 220, .065]],
  draw: [[175, 335, .078]],
  skip: [[490, 135, .10]],
  reverse: [[195, 630, .092], [535, 310, .075]],
  draw2: [[540, 280, .05], [410, 180, .071]],
  wild4: [[650, 400, .05], [530, 340, .05], [420, 270, .05], [310, 145, .09]],
  wild: [[440, 490, .056], [570, 670, .064], [745, 850, .072]],
  declare: [[520, 730, .068], [740, 960, .09]],
  uno: [[350, 168, .12]],
  tile: [[420, 530, .08]],
  discard: [[260, 165, .08]],
  turn: [[590, 665, .056], [795, 880, .06]],
  finish: [[465, 515, .085], [625, 700, .085], [840, 980, .14]],
  message: [[640, 720, .062], [825, 925, .10]],
} as const
export type TableCue = keyof typeof tones
export const audioEnabled = () => localStorage.getItem('bimasa.sound') === 'on'
let audio: AudioContext | undefined
let master: GainNode | undefined
let lastCue = -Infinity
let tileImpact: AudioBuffer | undefined

export function setTableAudio(enabled: boolean) {
  if (master && audio) master.gain.setTargetAtTime(enabled ? 1 : 0, audio.currentTime, .012)
}

export function unlockTableAudio() {
  if (!window.AudioContext) return
  try {
    if (!audio) {
      audio = new AudioContext()
      master = audio.createGain()
      master.connect(audio.destination)
    }
    if (audio.state !== 'running') void audio.resume().catch(() => {})
  } catch { /* Audio is optional on browsers that restrict Web Audio. */ }
}

export function moveSound(cue: TableCue = 'play') {
  if (!audioEnabled()) return
  if (cue === 'message') {
    if (audio?.state !== 'running') return
  } else unlockTableAudio()
  if (!audio || !master) return
  const context = audio
  const output = master
  const start = context.currentTime
  if (cue === 'turn' && start - lastCue < .038) return
  lastCue = start
  if (cue === 'tile') {
    // Original local synthesis: a broadband contact transient and damped ceramic/plastic modes.
    // Cached PCM avoids network requests and oscillator setup for each rack placement.
    if (!tileImpact) {
      const rate = context.sampleRate
      tileImpact = context.createBuffer(1, Math.ceil(rate * .1), rate)
      const samples = tileImpact.getChannelData(0)
      let seed = 17
      for (let index = 0; index < samples.length; index++) {
        const time = index / rate
        seed = (Math.imul(seed, 1664525) + 1013904223) | 0
        const noise = seed / 2147483648
        const attack = Math.min(1, time / .0007)
        samples[index] = attack * (.17 * noise * Math.exp(-time * 540)
          + .12 * Math.sin(2 * Math.PI * 1870 * time) * Math.exp(-time * 105)
          + .07 * Math.sin(2 * Math.PI * 3210 * time) * Math.exp(-time * 160)
          + .09 * Math.sin(2 * Math.PI * 290 * time) * Math.exp(-time * 85))
      }
    }
    const source = context.createBufferSource()
    source.buffer = tileImpact
    source.connect(output)
    source.start(start)
    source.onended = () => source.disconnect()
    return
  }
  tones[cue].forEach(([from, to, duration], index) => {
    const beat = start + index * (cue === 'finish' ? .058 : .041)
    const oscillator = context.createOscillator()
    const gain = context.createGain()
    oscillator.type = cue === 'skip' ? 'triangle' : 'sine'
    oscillator.frequency.setValueAtTime(from, beat)
    oscillator.frequency.exponentialRampToValueAtTime(to, beat + duration)
    gain.gain.setValueAtTime(.001, beat)
    gain.gain.exponentialRampToValueAtTime(.052, beat + .008)
    gain.gain.exponentialRampToValueAtTime(.001, beat + duration)
    oscillator.connect(gain).connect(output)
    oscillator.start(beat)
    oscillator.stop(beat + duration + .008)
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect() }
  })
}
