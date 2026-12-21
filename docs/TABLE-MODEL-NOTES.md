# BiMasa Family 3.1 · Phase 0 baseline

Observed at `572726b` in `bimasa-family` on Node 22.14.0. This describes the running model before the vocabulary and public table work. Command names and Turkish labels below are the ones in the current source.

## Which table is which?

| Product concept | Current source and UI | Who sees it |
| --- | --- | --- |
| Masa | `server.ts` keeps a `Map<string, Space>`. The client receives summaries in `View.spaces` and its current table in `View.live`. A table has a name and optional meeting time. There is no separate theme, visibility, capacity setting, pin list or public directory. | Members and eligible invitees get summaries. Only a guest currently at the table gets its live projection. |
| Sual kartı | `src/living.ts` exports `topics`. **Konu aç** in `src/Workspace.tsx` selects one shared `Space.topic`. | Chat-enabled participants see the active card. The summary can also disclose its title to eligible invitees. |
| Etkinlik/Oyun | A proposal can create a private `Space.activity` pointing to a `Room`. A guest can have both `Player.space` and `Player.room`. | Players get their seat view. Other guests at the table get activity metadata and retain chat. |
| Standalone game room | `View.tables` already holds open game room summaries. `View.invites` holds game invitations. **Açık masalar** uses `listing()` in `src/main.tsx`. | Available open rooms appear under **Etkinlikler** and in game selection. Quick matching, bot practice, open rooms and private rooms do not create a Space. |

The main navigation order is **Ana sayfa**, **Masalarım**, **Arkadaşlar**, **Etkinlikler**. The brief omits the home tab. The game catalog in `src/model.ts` is UNO, Okey, Mafya, Çizgi Zinciri and Atlas. The smallest way to avoid the future `tables` naming collision is to retain the game-room field and use a separate social directory field.

## Table membership and presence

`server.ts` routes the `living` event through `social()`. It checks the socket link and accepts at most 16 attempts per socket in a rolling two-second window. Outside a Space, guests must also be outside a game room. Inside a Space, commands must identify the current Space.

| Command | Authority and effect |
| --- | --- |
| `create` | Creates and enters a group with the caller as owner and first member. The cleaned name must be nonempty and at most 36 JS string units. Optional meeting time must be in the next 365 days. A guest can create up to ten owned spaces, including duos. |
| `meet` | Requires mutually linked, unblocked friends with chat enabled. Accepts a reciprocal pending invitation, reopens an existing pair or creates a named duo with one pending guest. The second seat is reserved by this flow. |
| `offer` | Only the group owner can invite. The recipient must be a friend, outside membership and pending invitations, and compatible with every member's blocks in both directions. No group invites in duos. |
| `enter` | Existing members return without another invitation. A new member needs a pending invite, friendship with the owner, no block with any member and a free seat. Group limit is six. Filling the sixth seat clears other invitations. The generic check uses six even for duos, whose two-person limit follows from their single invite and disabled offers. |
| `ignore` | A pending guest declines. Declining a duo removes that table. |
| `back` | Leaves current presence and withdraws proposal participation. Keeps membership for **Masalarım**. Leaving as an active player ends that activity for everyone. |
| `forget` | Removes the caller's membership, votes, authored table messages and reactions, and clears the table's results. An empty group or a duo losing a member is deleted. A departing group owner transfers ownership to the first remaining member and clears pending invitations. |
| `delete` | Owner only. Removes all members and the table. There is no ordinary social-table kick or ban command. The standalone room's pregame `kick` is separate. |

`present()` counts online members whose current Space matches. Membership can span multiple tables, presence only one. An invitee sees the owner's identity, no presence list and no chat. An active member sees the full roster. Only the owner sees pending IDs. Group members need not all be friends with each other. Unfriending does not generally remove existing group membership. It can dissolve a duo.

Tabs sharing a guest key share server state. On the last socket disconnect the server immediately withdraws readiness or cancels the guest's own proposal, marks the guest offline and schedules cleanup after 60 seconds. A return with the same key within that window can restore the existing Space and seat. Timers continue. After cleanup, membership survives but the guest needs to re-enter. A player timing out can end the whole activity.

## Cards and Hafıza

There are six entries, three two-choice cards, two open questions and **Üç İz** at `puzzleIndex = topics.length - 1`. The four puzzle definitions live in `server.ts`. The puzzle shares the active card slot.

- Any current member with chat enabled can use `topic` with a valid array index more than 2,000 ms after their previous successful opening. This replaces any existing card, generates a fresh ID and resets votes. The state has no automatic expiration.
- `vote` uses the active ID and overwrites that member's choice. The projection contains the caller's choice and aggregate counts. Open questions use chat.
- `hint` advances the shared clue count up to three. `guess` records distinct misses, reveals clues or solves the puzzle. The projection supplies revealed clues, choices and misses, with the solution only after success.
- `pin` saves a non-puzzle index once. `close` removes the current card. `unpin` removes a remembered index and has no owner or quiet-mode check. **Hafıza** resolves each saved index against the current array. No text or vote counts are stored. Reordering that array without mapping the old indices would change existing memories.

## Consent, play and return

1. Any current member can `suggest` a valid game and configuration when neither a proposal nor an activity exists. The server limits proposals to one per proposer per five seconds. The configured seat count must fit the table type, even if fewer members are present. The duo picker offers UNO and Atlas. The proposer starts unconfirmed.
2. A proposal has an ID, proposer, configuration, 90-second expiry and ready list. `yes` adds the caller once. A duplicate fails without increasing the count. `pass` removes only the caller's readiness. Only the proposer can `cancel`. Ignoring requires no action. Clients see the proposer, total ready and their own status. The server sends no list of decliners.
3. At exactly the required count, the first consenting guest hosts a private Room, the rest join in readiness order and the server starts a Match without a second ready screen. Other members stay in Workspace. **Tribün** shows player names and round. There is no spectator board. The server gets each player's board from `Match.view(seat)`. The client renders Arena before Workspace when both room and live values exist.
4. Players and non-players share the Space chat. Normal completion schedules `finish()` after four seconds, or twelve for Çizgi Zinciri. It clears player rooms and the activity, keeps the table and saves the five most recent result strings. Leaving an activity early can end it immediately. Standalone rooms have a different leave and replay flow.

## Chat, age and reporting findings

- **Eliminated Mafya players lose normal table chat access until the game ends.** `src/model.ts` defines `mafiaMuted` for everyone at night and eliminated seats in all unfinished phases. `src/Chat.tsx` replaces both history and composer with a notice. The server rejects non-private sends and reactions even when the destination is the Space. However, `projection()` still delivers table messages unless chat is disabled, so `src/SocialPanel.tsx` can still preview them. Non-players have no Mafya seat and retain table chat. Eligible private messaging bypasses this mute. The existing `rules.check.ts` test explicitly expects the mute. A future fix needs to distinguish Space chat from match chat in both checks and cover each separately.
- **No 18+ confirmation was found.** The connection handler creates or resumes a guest directly. Neither the guest data model nor the client or server table and chat paths require a declaration.
- **Reports are in memory only.** Both `action/report` and `action/artReport` append reporter, target and timestamp to the process-local `reports` array. No table ID or reason is stored. A player report also blocks, unlinks and separates shared memberships. The block and resulting membership changes can persist. Drawing reports use a one-minute pair deduplication check and do not create a durable report.

The `message23` handler selects the Space before the Room. Chat history is capped at 80 messages per conversation for shared chat and 80 total private messages per guest. Messaging requires more than 600 ms since the guest's previous send, reactions at least 250 ms per socket. Quiet mode suppresses chat and private mail. Private messages require friendship or mutual follows, no block and both guests' chat enabled.

## Snapshot and checks

`server.ts` reads `.family31.json` locally, `.family-render.json` in production and the optional `BM_TEST_FILE` in QA. A version other than 3 throws. An expired snapshot is skipped at startup. Each save sets a seven-day expiry and writes a temporary file before renaming it.

Guests, session key digests, social relationships, blocks, up to 50 history entries per guest, table membership, pending invitations, meeting times, memory indices and results survive a valid reload. Presence, live rooms, matches, active cards, proposals, chat, private mail and reports do not. The current `migration.check.ts` exercises game behavior. It does not prove a storage migration. Seeded parity checks live in `regression/parity.test.ts`.

## Phase 0 verification record

| Check | Observed result |
| --- | --- |
| `npm ci` | Passed. Installed 84 packages. |
| `npm run build` | TypeScript and Vite passed. Rollup removed two misplaced annotations in Zod. |
| `npm test` | Passed 44 Node tests and 88 Vitest tests across four files, including seeded parity. |
| `node social.qa.mjs` | Passed the five-session flow, expiry, restart with four members and one memory but no messages, duplicate and stale commands, throttling, blocking and deletion. |
| `node regression/social-table.mjs` | Passed on isolated QA port 4398, including seat controls, profiles, mutual follows and private chat. |
| `npm run qa` | Failed at `browser.mjs:399`. A message alert intercepted the mobile **İptal** click until the four-second timeout. Later browser steps did not run. A minimal follow-up is to position the alert clear of room controls while keeping its own actions usable. |
| `MATRIX_ONLY=1 npm run qa` | Passed separately. Covered 20 mode and chat combinations, room isolation, private hands and command validation. |
| `regression/family24.mjs` | Failed separately on QA port 4398 at line 57. The 2×2 UNO check expects three opponent hands. `src/Arena.tsx` excludes the partner and displays two. If this presentation is intended, assert two opponents and one partner separately while retaining the private-card check. |

No application code, storage schema, engine or test was changed in this phase.
