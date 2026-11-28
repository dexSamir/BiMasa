# Architecture

BiMasa runs React/Vite behind one Fastify runtime. Within the runtime, Socket.IO authenticates a first-party session cookie. Browser code sends a validated command and receives an acknowledgment plus recipient-specific snapshots. There is a single writer for the match state. No room update includes the full engine state.

- `apps/web` implements the website, localized room controls, chat, aftergame and graphical tables. The Okey rack arrangement is browser-local.
- `packages/shared` defines public and private projections and wire messages. `packages/game-core` defines the engine lifecycle and a deterministic shuffle used with injected randomness in tests.
- `packages/game-renk` and `packages/game-okey` own turns, inventory, bots, timeouts, scoring and victory validation. The server uses Node's cryptographic random integer generator when it supplies randomness to an engine.
- `apps/server` owns eligibility, sockets, ruleset selection, table membership, social permission checks, persistence and deadlines. It sends game projections individually to authenticated seats. Per-room action versions reject stale writes and a bounded log of accepted action IDs makes recent retries idempotent.
- `packages/i18n` houses the stable, reviewed source for 150 conversation prompts in Turkish, Azerbaijani and English.

## Room lifecycle

Queue preferences are matched on game, seat count, conversation setting and match length. Conversation-enabled queues respect the chosen language. Game-only queues can combine different languages after 25 seconds. A ready check expires after 30 seconds, and available ready players in a public check return to the queue. Private table ownership transfers to a remaining human if the host leaves.

A disconnect reserves a seat for 60 seconds by default. The room projects each disconnected seat’s server reconnect deadline. The current away seat is not automatically played while the seat is reserved. The client receives its current versioned hand, the current turn and recent chat on reconnection. An expired seat or explicit departure ends an interrupted game without a winner. Survivors may unanimously choose a fresh casual deal with labeled bots or return the same social room to code-based waiting for people. The interrupted result remains a separate summary. A suspended user is removed from their table. An idle waiting or aftergame room expires after 30 minutes. The turn deadline defaults to 45 seconds. Renk accepts an outstanding penalty on timeout, or uses its ordinary draw/pass fallback. Okey draws or discards using the deterministic engine fallback. There is no automatic human replacement by a bot. The server records an interrupted outcome if an automatic action fails.

Local recovery uses an atomic file snapshot. PostgreSQL mode uses a revision-checked private snapshot persisted before acknowledging changes. Restart restores the version, room membership, hidden stock, rack, pending choices, and chat. Connected state is re-established by sockets. If storage fails, health reports unavailable and mutating commands fail until the process can reopen the durable state. Capacity is intended for a small single-process installation. Before adding replicas, move room ownership and matchmaking to an explicit coordinator and use a Socket.IO adapter for cross-node delivery. A shared database alone does not coordinate turns.

## Chat and privacy

Only current room members can access that room's messages. Blocking removes direct communication and excludes the pair from later public or private matching. Direct messages require a mutual friend relationship or a revealed mutual match. Recent-player visibility is opt-in. Local table mutes apply to delivery in the current room. Reports capture a selected message and timestamp when provided. Moderator sessions are named and separated from player sessions. Report content is available only to the review routes.

Idle room chat lives alongside the room and is removed when the room expires. Room history is capped at 200 messages. Direct messages are capped at 300 per conversation and retained for 30 days. Hiding a conversation sets a per-user visibility cutoff. Blocking deletes the direct thread. Reports and review actions are pruned after 90 days. Suspensions are kept for enforcement. Backups inherit the deployment operator's backup retention. Analytics store event names, timestamps and where appropriate a match ID. They do not contain message content.

## Success metric

For human games, divide completed match IDs followed by a voluntary aftergame message, accepted rematch or revealed mutual match by completed match IDs. Count each match once. The [database guide](database.md) documents the operational query.


## BiMasa 2.0 operational controls

Landing telemetry is buffered into the next ordinary save or a timed flush rather than forcing a per-visit commit. File snapshots use atomic asynchronous writes. The runtime still serializes durable writes to preserve action ordering and rollback semantics. Browse the [performance report](v2/PERFORMANCE_REPORT.md) before choosing a cohort size.

A beta grant is a signed scoped cookie distinct from a player session. When enabled, both player HTTP endpoints and socket authentication require the grant. Rotation of the invite invalidates its derived grants. See the [closed beta checklist](v2/BETA_READINESS.md).
