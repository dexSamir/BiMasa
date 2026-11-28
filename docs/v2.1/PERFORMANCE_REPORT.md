# Performance report

Local file-backed measurements use the existing four-client-per-room probe. The fresh 100-room baseline showed closely aligned acknowledgment and queue tails. Persistence itself was much faster than total queue time. The application had awaited a whole-state durable save for each accepted game action, followed by publication. Full-session projections, presence and timers still share the same event loop. The previous phase coalesced presence and narrowed timer publications. This phase left wire shape and retention policies intact.

Adjacent game actions now share bounded durable commits in arrival order. Other serialized operations delimit a batch. Projection and acknowledgments follow the commit. A test stalls storage and checks both rooms remain unpublished, both revisions survive the commit, and retrying an accepted action ID is idempotent. Inbound friend request projection reads a recipient index rebuilt from persisted requests. Consult [server orchestration](../../apps/server/src/server.ts), [store](../../apps/server/src/store.ts) and [room tests](../../tests/rooms.test.ts).

| Run | ACK p50 / p95 / p99 ms | Queue p95 ms | Persist p95 ms | Loop p95 ms | CPU % of one core | Heap start / end / peak MiB | JSON B/room/s |
|---|---:|---:|---:|---:|---:|---|---:|
| 100 baseline | 134.04 / 670.88 / 747.60 | 690.97 | 8.83 | 17.35 | 93.3 | 62.83 / 58.10 / 109.83 | 24323 |
| 10 burst | 2.06 / 8.86 / 35.54 | 2.83 | 4.43 | 11.48 | 7.5 | 41.41 / 49.47 / 54.61 | 33117 |
| 25 burst | 3.00 / 9.75 / 13.99 | 9.87 | 4.38 | 11.39 | 21.8 | 46.47 / 55.69 / 63.63 | 31930 |
| 50 burst | 4.72 / 17.69 / 53.80 | 85.36 | 6.58 | 11.76 | 41.5 | 55.74 / 125.18 / 125.17 | 32744 |
| 100 post-change burst | 9.76 / 92.14 / 417.14 | 472.15 | 9.47 | 13.93 | 68.1 | 62.99 / 135.50 / 136.27 | 37318 |
| 100 tier repeat, shared host | 10.71 / 395.96 / 3598.59 | 3048.07 | 32.15 | 28.52 | 54.9 | 51.02 / 46.26 / 107.47 | 36770 |
| 25 rooms, 75-second churn | 4.39 / 54.50 / 200.01 | 86.42 | 10.48 | 14.31 | 22.2 | 49.15 / 84.57 / 96.00 | 40901 |

All runs recorded zero probe errors. The churn run recorded 4,777 acknowledged actions, 400/400 reconnects and 50 room replacements. Queue distributions measure serialized jobs including non-game work. ACK distributions count game actions. Workload throughput and trial conditions vary between rows. The 100-room p95 passed once and failed on the shared-host repeat. The 25-room burst passed and the churn run missed its 50 ms target. Heap growth warrants a longer post-GC series with a realistic backup and retention workload. Single-process, durable full snapshots and broad projections remain capacity limits. Hosted PostgreSQL tails, WAN latency, longer-term retained heap and field Web Vitals are pending.

Reproduce with `npm exec tsx -- docs/v2/room-load-probe.ts 25 12`, substituting 10, 50 or 100; use `25 75` for churn. Raw results include peer delivery, p99, queue depth and sample counts. [Baseline](baseline-100.jsonl) · [First batched run](batch-100.jsonl) · [Tier series](final-tiers.jsonl) · [Churn](final-soak.jsonl)

A cold reload of the local production build in Chrome DevTools recorded 234 ms LCP and 0.02 CLS. CPU and network were unthrottled. Render delay accounted for 154 ms of LCP in this one sample. Field vitals and interaction latency remain unmeasured.
