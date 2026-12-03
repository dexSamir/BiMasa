import {expect, it, vi} from 'vitest'
import {moveSound} from '../apps/web/src/table-sound'

it('uses a short buffered physical impact for tiles and respects the sound toggle', () => {
  let enabled = false
  const start = vi.fn(), stop = vi.fn()
  const source = {buffer:null, connect:vi.fn().mockReturnThis(),start,stop,onended:null,disconnect:vi.fn()}
  const samples = new Float32Array(4410)
  const oscillator = vi.fn(()=>({type:'sine',frequency:{setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:()=>({connect:vi.fn()}),start:vi.fn(),stop:vi.fn(),onended:null}))
  class Context {
    state='running';currentTime=1;sampleRate=44100;destination={}
    createGain() {return {connect:vi.fn(),gain:{setTargetAtTime:vi.fn(),setValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()}}}
    createBuffer() {return {getChannelData:()=>samples,duration:.1}}
    createBufferSource() {return source}
    createOscillator=oscillator
  }
  vi.stubGlobal('localStorage',{getItem:()=>enabled ? 'on':'off'})
  vi.stubGlobal('window',{AudioContext:Context})
  vi.stubGlobal('AudioContext',Context)
  try {
    moveSound('tile');expect(start).not.toHaveBeenCalled()
    enabled=true;moveSound('tile')
    expect(start).toHaveBeenCalledTimes(1)
    expect(oscillator).not.toHaveBeenCalled()
    const energy=(data:Float32Array)=>data.reduce((sum,x)=>sum+x*x,0)
    expect(energy(samples.subarray(0,900))).toBeGreaterThan(energy(samples.subarray(3000)))
    expect(Math.max(...samples.map(Math.abs))).toBeLessThanOrEqual(.5)
    enabled=false;moveSound('tile');expect(start).toHaveBeenCalledTimes(1)
  } finally {vi.unstubAllGlobals()}
})
