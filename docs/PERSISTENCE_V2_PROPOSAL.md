# Persistence V2 proposal — decision draft, not implemented

Evidence date: 2026-12-06. Scope: replace global write coupling without changing game rules or delivery guarantees. Keep the present single-writer architecture for this release.

## Current evidence and invariants

`apps/server/src/server.ts` serializes writes through one promise chain (`serialize`); `queueGame` batches game work, waits for `persist`, then publishes and acknowledges. HTTP mutations use the same chain. A storage failure fails closed rather than acknowledging speculative state. `Rooms` reconstructs membership and disconnect state on recovery; Kelime and Goygoy keep their saved absolute deadlines.

`apps/server/src/postgres.ts` serializes the whole runtime, compares normalized stable collections, and atomically saves changed stable rows with the singleton JSONB revision. A snapshot-only write uses one statement; normalized changes use a transaction. Compare-and-swap rejects a second process with a stale singleton revision. This protects correctness but does not distribute room ownership. One slow save delays unrelated rooms and durable social operations. Snapshot construction, serialization and WAL volume grow with all retained rooms/social data, even for a small room move. Existing performance instrumentation measures queue depth, queue wait, snapshot construction, encoded bytes and persistence time. No fresh production load measurements were taken; there is no evidence here for a particular capacity ceiling.

Preserve: authoritative ordering within a room; commit before successful ack/broadcast; no hidden state in projections; action-ID retries cannot score twice; daily index/deadline survives retries; match completion/statistics/badges occur once; privacy and blocks apply before delivery; incompatible writers fail closed.

## Proposed persistence seam

Introduce a repository boundary around **one committed command**. The engine remains a pure transition; the repository owns revision, ownership, receipts and transaction commit. Callers receive a committed revision and projection inputs, never an independently mutable shared snapshot. Keep game rule versions separate from storage format versions.

| Relation / aggregate | Responsibility and conflict key |
| --- | --- |
| room_state | room UUID, match UUID, game rule, storage format, revision, owner epoch, lease expiry, absolute deadline, snapshot and checksum; one row per room |
| room_events | ordered accepted actions and timeout decisions, resulting revision, recorded time and deterministic randomness/results; unique room/revision |
| command_receipts | room/match/player/action UUID, request digest, resulting revision and ack; unique receipt key prevents duplicate transitions |
| match_completions | immutable match UUID and result; unique match gates statistics and badge increments |
| delivery_outbox | durable event ID, aggregate/revision, audience references, category, retry state; private payload with bounded retention |
| daily_attempts / definitions | player/day unique attempt with next index and fixed deadline; day definition frozen once, versioned question IDs and tiers |
| username_claims | canonical handle unique, owner or rename tombstone; profile visibility/version changed transactionally |
| social aggregates | existing stable tables retained; indexed conversations, reports, blocks, push preferences/receipts move out of room snapshots incrementally |

Do not persist presentation state, animation progress or typing indicators. Persist only data needed to recover authoritative gameplay and durable social outcomes. Sensitive outbox data stays in the private schema; browser/API roles receive no direct grants. Retention must cover events, receipts, snapshots, backups and outbox, not just primary rows. Events containing rejected free text are unnecessary; moderation evidence has its own restricted retention.

## Command transaction and concurrency

1. Route to the room owner. Maintain a per-room in-process queue; unrelated rooms run concurrently. Use a bounded pool and backpressure rather than one database connection per room.
2. In a short transaction, lock the room row or perform an equivalent revision CAS. Check owner epoch and lease against database time. A monotonically increasing epoch fences an old owner after takeover; lease expiry alone is insufficient.
3. Check the unique receipt **before** enforcing the request's expected revision. An identical retry returns its committed ack; reuse of an ID with a different digest fails. Preserve current simultaneous-vote semantics: harmless version changes from another jury/favorite vote must not reject an otherwise eligible vote. Test this explicitly.
4. Validate eligibility, permissions, rule version, deadline and expected semantic state. Run the deterministic engine transition; append event, update room revision/snapshot/deadline, insert receipt and any completion/statistics/outbox changes in the same transaction. A cross-room transfer locks room IDs in sorted order and updates membership atomically; it must not briefly seat one player twice.
5. Commit. Then ack the sender and publish the committed revision. Never send speculative state or hold a DB transaction while performing push/network calls. Recipients discard old revisions and resync on gaps. Outbox delivery is at least once; client/event IDs and push receipt keys deduplicate it.

Use Read Committed plus explicit aggregate row locking/CAS and unique constraints for local invariants. For cross-aggregate invariants, use an explicit lock order or Serializable with bounded whole-transaction retries. Deadlock and serialization retries must reuse the command ID and revalidate against fresh state. PostgreSQL documents both [isolation/retry behavior](https://www.postgresql.org/docs/current/transaction-iso.html) and [row locking/deadlocks](https://www.postgresql.org/docs/current/explicit-locking.html). Advisory locks can supplement coordination, but durable epoch/revision checks remain authoritative.

A room revision belongs to the committed room aggregate, not a socket, process counter or global runtime revision. Profile, daily and conversation versions are independent. Match ID changes at rematch; receipt namespaces and report evidence include it. Multi-aggregate workflows record all involved versions or use a durable orchestration record with idempotent steps.

## Crash recovery and deadlines

Recover the last committed room snapshot plus events after its watermark. Validate checksum, storage version, game rule and contiguous revisions before making the room available. Persist random decisions (or a precisely versioned deterministic generator state), frozen rarity, question/situation IDs, jury votes, pending seats, readiness, action receipts and absolute deadlines. Never silently choose new questions or reset clocks during recovery.

After ownership is fenced and acquired, schedule expired deadlines immediately through the normal command transaction with a unique timeout ID derived from room/match/deadline/revision. Competing timer delivery and a player answer must serialize on the same aggregate. Disconnect grace is a separate durable timestamp. Distinguish crash before commit (retry transition), commit before ack (receipt returns ack), commit before broadcast (outbox or resync), and partial external delivery (deduplicate/retry). Test each boundary.

Logical game snapshots do not replace database backups. Restore drills need a coherent database backup and, where configured, WAL retention; [PostgreSQL recovery documentation](https://www.postgresql.org/docs/current/continuous-archiving.html) explains the base-backup/WAL relationship. Do not promise an RPO/RTO until a timed restore has succeeded.

## Migration and rollback gates

1. Measure current queue/persist p50/p95/p99, bytes per write, room count, WAL, event loop delay and failure recovery on isolated synthetic load. Define thresholds from the current baseline; do not invent release capacity numbers.
2. Add V2 tables/permissions additively and reader/writer format checks. Keep singleton V1 authoritative. Backfill from one consistent committed snapshot, recording global revision and per-room checksums.
3. Shadow-project V2 from accepted transitions. Compare engine state, deadlines, receipts, projections and completion totals. V2 must not send messages, push notifications or award stats during shadowing. If mirrors are in a separate transaction, record lag/checkpoints and never treat a lagging mirror as authoritative.
4. Fault-inject before/after each commit boundary; test duplicate/out-of-order commands, parallel votes, owner crash, stale owner, multi-room transfers, midnight daily races, handle collisions, privacy deletion and restore. Run the isolated PostgreSQL policy and product-state suites plus load tests.
5. Pause new admission briefly, drain V1 work, freeze its writer and persist one final revision. Reconcile shadow state to that revision, atomically mark the authoritative storage generation and ownership epochs, then start V2 owners. No independent V1/V2 writers may coexist. Resume traffic only after checksum/permission/recovery checks pass.
6. First cutover stays one node; validate correctness before enabling multiple owners. Monitor queue wait, CAS conflicts, outbox lag, retry rate, lost leases, recovery time and snapshot/event divergence. Abort the rollout on divergent results, duplicate completions or an unfenced writer.

Before the first authoritative V2 write, rollback is simply restart V1 from its final checkpoint. After V2 accepts writes, V1's checkpoint is stale: stop admission, quiesce owners, drain/record outbox, export a consistent V1-compatible runtime at a recorded V2 watermark, verify receipts and new rule states with the compatibility build, then switch authority once. Keep new tables/events for diagnosis; no destructive down migration. If a lossless reverse export is unavailable, roll forward on V2. Restoring an old backup loses accepted commands and is an incident recovery decision, not routine rollback.

Game rollback has an additional boundary: an executable without `kelime-2` / `goygoy-3` support cannot safely resume these active states. Retain the compatible engines while disabling creation of new modes, or drain those matches before reverting. Do not rewrite active Parti state as Klasik or caption state as card play.
