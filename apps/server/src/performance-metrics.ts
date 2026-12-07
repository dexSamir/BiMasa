import {monitorEventLoopDelay} from 'node:perf_hooks';

export type PerformanceSample = {
  kind: 'queue' | 'action.queue' | 'validation' | 'engine' | 'mutation' | 'snapshot' | 'serialize' | 'database' | 'persist' | 'lobby' | 'broadcast' | 'ack';
  ms: number;
  depth?: number;
  rooms?: number;
  bytes?: number;
};

export type PerformanceObserver = (sample: PerformanceSample) => void;

export function recordPerformance(observer: PerformanceObserver, sample: PerformanceSample) {
  try { observer(sample); }
  catch { /* A diagnostics sink cannot change command or persistence outcomes. */ }
}

const windowMs = 30_000;
const sampleLimit = 512;

class Samples {
  private readonly values = new Float64Array(sampleLimit);
  private count = 0;
  private max = 0;

  add(value: number) {
    this.values[this.count++ % sampleLimit] = value;
    this.max = Math.max(this.max, value);
  }

  summary() {
    const samples = this.values.slice(0, Math.min(this.count, sampleLimit)).sort();
    const percentile = (p: number) => Number(samples[Math.ceil(samples.length * p) - 1]!.toFixed(3));
    return {count: this.count, samples: samples.length, p50: percentile(.50), p95: percentile(.95), p99: percentile(.99), max: Number(this.max.toFixed(3))};
  }
}

export function performanceMetrics(write: (line: string) => void = console.info) {
  const timings = new Map<PerformanceSample['kind'], Samples>();
  let payloads: Samples | undefined;
  let roomCount = 0;
  let peakDepth = 0;
  const loopDelay = monitorEventLoopDelay({resolution: 20});
  loopDelay.enable();
  let lastCpu = process.cpuUsage();
  let lastFlush = performance.now();

  const observe: PerformanceObserver = ({kind, ms, depth, rooms, bytes}) => {
    let samples = timings.get(kind);
    if (!samples) timings.set(kind, samples = new Samples());
    samples.add(ms);
    if (rooms !== undefined) roomCount = rooms;
    if (depth !== undefined) peakDepth = Math.max(peakDepth, depth);
    if (bytes !== undefined) (payloads ??= new Samples()).add(bytes);
  };

  function flush() {
    const now = performance.now();
    const cpu = process.cpuUsage(lastCpu);
    const memory = process.memoryUsage();
    const count = loopDelay.count;
    if (timings.size) write(JSON.stringify({
      event: 'bimasa.performance',
      intervalMs: Math.round(now - lastFlush),
      roomCount, peakDepth,
      cpuPercent: Number(((cpu.user + cpu.system) / Math.max(1, now - lastFlush) / 10).toFixed(2)),
      memory: {rss: memory.rss, heapUsed: memory.heapUsed},
      eventLoopMs: count ? {count, p50: loopDelay.percentile(50) / 1e6, p95: loopDelay.percentile(95) / 1e6, max: loopDelay.max / 1e6} : undefined,
      timingsMs: Object.fromEntries([...timings].map(([kind, samples]) => [kind, samples.summary()])),
      snapshotBytes: payloads?.summary(),
    }));
    timings.clear();
    payloads = undefined;
    peakDepth = 0;
    loopDelay.reset();
    lastFlush = now;
    lastCpu = process.cpuUsage();
  }

  const timer = setInterval(flush, windowMs).unref();
  return {observe, close() {
    clearInterval(timer);
    loopDelay.disable();
    flush();
  }};
}
