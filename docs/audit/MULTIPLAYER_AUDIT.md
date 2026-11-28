# Multiplayer audit

**Score 73/100.** Four seats behave like a shared game, including separate private views and persisted recovery. The weakest points are the social interruption experience and action confirmation when timing or connectivity becomes ambiguous.

| Criterion | Weight | Awarded | Basis |
|---|---:|---:|---|
| Four-seat play, transitions and rematch | 25 | 22 | Real sessions and affirmative rematch; scripted turn pacing and limited live play |
| Turn integrity, duplicate commands and privacy | 25 | 21 | Invalid and concurrent commands, replay, private opening projections; no exhaustive role or deadline checks |
| Network resilience and recovery | 25 | 17 | Refresh, tabs and local restart; hard interruptions end the table; no hosted failover evidence |
| Interaction feedback under contention | 15 | 8 | Working live chat and switching; receipt and action interference below |
| Scale readiness | 10 | 5 | Single-node design is documented; no latency, backpressure or sustained capacity evidence |

## Evidence protocol

The [exploratory probe](multiplayer-probe.ts) starts an isolated loopback Fastify server with a throwaway file snapshot and four separate Playwright Chromium browser contexts, each of which creates its own guest through the UI. Screens render against the locally built production frontend. Each browser's real cookie authorizes a separate Socket.IO observer/control connection for repetitive turns. The server seats are four guest identities, with no server bots or substituted hand state. Renk uses the harness's legal move chooser; Okey runs a local move chooser using only the active seat's projected hand and public table data, with no inspection of state or stock. Fast-forwarding does not measure human match duration or browser drag completion.

Run from the repository with `npm run build` then `npm exec tsx -- docs/audit/multiplayer-probe.ts`. See the [execution log](multiplayer-probe.log). Browser screenshot references are in the [UI audit](UI_UX_AUDIT.md).

| Check | Result and boundary |
|---|---|
| Four Renk clients | Fresh guest identities, one room, mutually private initial hands; closed a real 34-action quick game and voted rematch |
| Four Okey clients | Completed a standard 20-point match after 12 rounds and 1,339 accepted scripted game actions; terminal scores 4, 5, 1, −2, with completed and drawn rounds both observed |
| Simultaneous moves | Two distinct version-matched commands on the active seat yielded one success and one stale rejection; replay of the accepted ID acknowledged |
| Invalid moves | Invalid action kind rejected without version change in each engine; coverage is sampled |
| Refresh and duplicate tabs | Renk refreshed into its table; duplicate tab had the same hand and presence count remained four |
| Reconnection and restart | All four disconnected during local server replacement and resumed prior room and exact Renk version and hand; graceful stop and new server instance in the same Node process tested, crash during commit and hosted failover not run |
| Interruption and abandonment | Browser offline plus closure of its parallel control socket on Okey; shortened audit grace, no winner after expiry |
| Chat switching | Desktop Renk chat collapsed/reopened and message typed through one browser appeared in a second |
| Hidden state | Initial projections checked for physical IDs of the other three hands; Okey later public reveals and every transition were not exhaustively traced |
| Rematch | Four affirmative votes, same group returned to play; reconnect while voting not exercised |

## Findings

| ID / priority | Description and evidence | User impact | Recommended solution | Complexity |
|---|---|---|---|---|
| MP-01 · P1 | Losing one guest beyond the grace period ends an entire active table. The observed interruption is a documented rule; no continuation for the three remaining guests exists, and capacity blocks rematch ([rooms.ts](../../apps/server/src/rooms.ts#L267), [game-room.ts](../../apps/server/src/game-room.ts#L205), log). | A long Okey session can end because one stranger loses service, and the remaining group must coordinate another room. | Preserve fair interrupted results. Offer one-click requeue together or consensual replacement in a new match. Prefer a clear rejoin countdown. | Medium |
| MP-02 · P2 | Displayed turn deadline follows device time and a half-second refresh. The server command path checks room and version, while expiry is applied by a separate 500ms tick. Source-confirmed architecture; acceptance around the exact boundary was not stress-tested ([Table.tsx](../../apps/web/src/Table.tsx#L40), [game-room.ts](../../apps/server/src/game-room.ts#L119), [server.ts](../../apps/server/src/server.ts#L364)). | Participants on skewed clocks or delayed connections may see inconsistent time left or a surprising last-moment decision. | Project server clock and enforce the same deadline contract in command serialization; display reconciliation after an automatic move. | Medium |
| MP-03 · P2 | An action acknowledgment timeout becomes a generic error and a fresh click creates a new action ID. The server has a replay window, but the frontend does not use it to resolve an uncertain receipt ([api.ts](../../apps/web/src/api.ts#L83), [Table.tsx](../../apps/web/src/Table.tsx#L235), [game-room.ts](../../apps/server/src/game-room.ts#L119)). Source-only, no receipt-drop fault injected. | A move can appear failed even if its state committed. The player must infer whether to retry from the hand and table changes. | Keep pending command IDs until state confirms outcome; retry the same ID after reconnect or show a clear resynchronizing state. | Medium |
| MP-04 · P2 | A shared UI pending flag silently returns false for other commands while the first non-typing operation is active ([App.tsx](../../apps/web/src/App.tsx#L202)). Normal-speed chat switch and send passed; deliberately slow receipt behavior not measured. | Sending a message, voting, or another room operation can interfere with a turn selection when connection latency is high. | Use separate pending lanes by feature, and display temporary control state rather than silently rejecting intent locally. | Small |
| MP-05 · P2 | Persistence serializes mutations across rooms and saves the complete room/state snapshot. A changed periodic tick republishes all connected sessions ([server.ts](../../apps/server/src/server.ts#L87), [server.ts](../../apps/server/src/server.ts#L364)). This architecture is verified in source; stalls or memory leaks under load were not measured. | Unrelated tables can experience delays during slow persistence or widespread timer activity as concurrent use grows. | Benchmark realistic concurrent tables with slow-disk scenarios. Measure queue depth, p95 visible turn latency, projected payload size and event-loop delay before splitting writes or limiting tick fan-out. | Large |
