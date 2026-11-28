# BiMasa 2.0 performance evidence

## Baseline

Fresh Chrome DevTools MCP trace of the pre-change built app on loopback. Cold reload with cache bypass, 1× CPU and no network throttle. LCP 273 ms, TTFB 6 ms, render delay 218 ms, CLS 0.02. This is one lab sample. The earlier audit sample (1,122 ms LCP) demonstrates why a single locally observed change cannot establish a field gain. Two fresh baseline Playwright captures sit alongside the original 48-view set.

## Isolated room load

Native Node v22.14.0 on Apple M2, 8 GiB RAM, macOS 26.6.2. Four independently authenticated Socket.IO clients per room joined a real private Renk table, completed ready checks, submitted legal authoritative moves, rematched on completion, and periodically disconnected one socket for 80 ms before checking its room, version and full private hand. The app and driver shared one process, loopback and a disposable local file store. No browser paint, TLS proxy, WAN or hosted PostgreSQL was involved in the timing. The short runs hold their room count constant and excluded connection and room creation warmup. Live commands were paced at a minimum of 355 ms between actions per room. The harness never mutates engine state or uses production accounts.

Reproduce each run in the repository:

```sh
npx tsx docs/v2/room-load-probe.ts 10 12
npx tsx docs/v2/room-load-probe.ts 25 12
npx tsx docs/v2/room-load-probe.ts 50 12
npx tsx docs/v2/room-load-probe.ts 100 12
npx tsx docs/v2/room-load-probe.ts 25 65
```

### Short-run measurements

Delays are milliseconds. Peer update measures wall time from command send to receipt of a newer board version by another client. It does not include browser render latency. Payload rates are UTF-8 JSON sizes of session events before transport overhead or compression, including presence broadcasts.

| Rooms / sockets | Actions | Ack p50 / p95 / p99 | Peer update p50 / p95 / p99 | Queue p95 / max depth | Persist p50 / p95 / p99 | Event loop p95 / p99 | CPU % of one core | Heap start / peak / end MiB | Reconnect checks | Errors | JSON bytes / room / s |
|---|---:|---|---|---|---|---|---:|---|---|---:|---:|
| 10 / 40 | 328 | 2.68 / 12.31 / 40.91 | 2.76 / 12.93 / 41.56 | 16.78 / 6 | 1.54 / 5.73 / 10.69 | 11.35 / 12.45 | 11.5 | 36.28 / 53.58 / 51.13 | 20/20 | 0 | 49,597 |
| 25 / 100 | 820 | 2.87 / 11.09 / 42.27 | 2.83 / 10.96 / 42.31 | 36.85 / 18 | 2.06 / 4.47 / 6.40 | 11.42 / 12.03 | 24.9 | 42.13 / 64.15 / 41.73 | 50/50 | 0 | 90,505 |
| 50 / 200 | 1,439 | 5.52 / 186.50 / 409.81 | 4.68 / 186.53 / 409.86 | 356.34 / 73 | 2.40 / 6.57 / 8.51 | 12.39 / 13.74 | 55.5 | 48.73 / 89.32 / 44.58 | 100/100 | 0 | 151,402 |
| 100 / 400 | 1,791 | 61.79 / 1038.89 / 2715.26 | 59.45 / 1035.68 / 2715.31 | 2283.19 / 165 | 3.82 / 13.99 / 15.45 | 16.97 / 18.60 | 102.7 | 44.18 / 84.97 / 57.99 | 100/100 | 0 | 141,979 |

The 100-room p95 exceeds one second even on loopback. Fewer actions completed per room than at lower tiers because the workload only advanced after the previous action and peer update. Low persistence duration compared with queue delay implicates queued work as a larger contributor in this run. Synchronized reconnects, full snapshots and broadly emitted session data remain candidates for separate profiling. A zero-error run does not demonstrate an acceptable interaction budget at 50 or 100 rooms. Heap extremes include the driver, with no forced collection.

### Bounded soak with churn

The 25-room run lasted 65.31 seconds with 100 authenticated clients, 4,319 legal actions, 350/350 exact-hand reconnect checks, 50 complete room replacements and zero errors. Acknowledgment p50/p95/p99 was **3.71/19.10/47.82 ms** and peer-update p50/p95/p99 was **3.39/17.97/46.85 ms**. Queue p95 was 28.08 ms and its maximum depth was 24. Persistence p50/p95/p99 was **2.13/4.69/6.81 ms**. Event-loop delay p95/p99 was **11.45/12.40 ms** against a 10 ms sampling interval. Average CPU was 30.0% of one core. Heap started at 53.64 MiB, peaked at 94.32 MiB and ended at 80.72 MiB. The combined server and driver memory samples over this short window cannot distinguish retained server objects from ordinary garbage-collection timing. Session JSON averaged 114,777 bytes per room-second. Reconnects intentionally radiate presence and make this rate much higher than an isolated stable room's own moves.

## Audit comparison

Using the original rubric, **67 → 72/100**. Entry rendering remains 23/25 with one fresh baseline and no field samples, live-session efficiency remains 14/25 because quantified fan-out and tail latency limit the gains, storage and event-loop isolation moves from 12 to 15/25 with asynchronous file writes, a buffered visit path and queue/persistence observations, and capacity evidence moves from 18 to 20/25 after the four room tiers and bounded churn run. This is a calibrated local assessment. No comparable pre-change load run was made, so the new room timings cannot establish a percentage performance improvement.

Near-term capacity gates are coalescing presence, isolating telemetry and save queues further, eliminating redundant session payloads during reconnect and profiling client and server in separate processes. Repeat with a representative hosted PostgreSQL instance, latency and packet loss, and a longer post-GC memory soak before declaring beta concurrency. No public capacity claim follows from these runs.

## Post-change landing trace

Chrome DevTools MCP cold loopback reload, cache bypass, 1× CPU, no network throttle. LCP 144 ms, TTFB 2 ms, render delay 92 ms, CLS 0.02. The baseline and this result are individual samples and were captured independently. They support investigating rendering on typical devices and do not establish a field gain. Presence coalescing and timer-targeted fan-out were added after the recorded burst and soak sequence. The reported room tier limits apply to that measured build, not an assumed improvement from subsequent code.

## Later run with coalesced presence and targeted timer publication

| Rooms / sockets | Actions | Ack p50 / p95 / p99 | Peer update p95 | Persistence p95 | Reconnects | Errors | Session JSON bytes / room / s |
|---|---:|---|---:|---:|---|---:|---:|
| 25 / 100 | 819 | 3.54 / 19.69 / 25.77 ms | 18.84 ms | 4.14 ms | 50/50 | 0 | 30,182 |
| 100 / 400 | 2,414 | 80.00 / 356.70 / 575.89 ms | 356.74 ms | 6.47 ms | 199/199 | 0 | 31,916 |

These short follow-up runs used the same driver and machine. The 100-room workload still consumed roughly one CPU core and reached queue depth 136, with 547.46 ms queue p95 under reconnect fan-out. It is outside the paced interactive budget used for a small beta. The 25-room 65-second soak above applies to the pre-follow-up implementation and is not a long-lived hosted capacity claim. [25-room output](load-final-25.log) · [100-room output](load-final-100.log)
