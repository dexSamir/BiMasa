# BiMasa Family 3.1 · Phase 5 table model

Current social table model in `bimasa-family` on Node 22.14.0. The Phase 0 verification record at the end describes the earlier baseline at `572726b`.

## Which table is which?

| Product concept | Current source and UI | Who sees it |
| --- | --- | --- |
| Masa | `Space` in `publicTables.ts` has a theme, optional meeting time, visibility and capacity. `View.tables` lists public summaries without messages. `View.spaces` lists private tables. | Private summaries go to members and eligible invitees. Only the current table is projected in `View.live`. |
| Sual kartı | `src/prompts.ts` exports `prompts`. **Sual kartı** in `src/Workspace.tsx` selects one shared `Space.prompt`. | Chat-enabled participants see the active card. The summary can also disclose its title to eligible invitees. |
| Etkinlik/Oyun | A proposal can create a private `Space.activity` pointing to a `Room`. A guest can have both `Player.space` and `Player.room`. | Players get their seat view. Other guests at the table get activity metadata and retain chat. |
| Standalone game room | `View.gameRooms` holds open game room summaries. `View.invites` holds game invitations. **Açık oyun odaları** uses `listing()` in `src/main.tsx`. | Available open rooms appear under **Oyunlar** and in game selection. Bot practice, open rooms and standalone private rooms stay separate. A quick match gets a Space when play starts. |

The main navigation is **Ana sayfa**, **Masalar**, **Oyunlar**, **Arkadaşlar**. **Masalarım** shows saved public tables and private memberships.

## Public tables

Eight permanent system tables start empty. Anyone outside a table or game can use `createPublic` once per five seconds with a theme, optional cleaned title (40 characters) and capacity 4, 6 or 8. The default is six. When the last available seat in a theme fills, another system table opens, up to five total including user tables. Extra and user tables close ten minutes after the last departure.

- `enter` checks seating, bans and both directions of blocking once per second. No friendship is required. Occupied tables sort first, then most recent activity.
- `peek` returns only names, avatars and up to five visible messages via acknowledgement. It never joins a table or returns private chat. Quiet mode suppresses messages.
- `saveTable` saves a shortcut while seated or removes it later. Both this command and `peek` have independent 500 ms limits.
- `back` releases membership. The first remaining member inherits a user table. Its owner can use `removeMember` once per second to remove and ban a member. System tables never transfer ownership.
- Disconnected seats have a 60-second reconnect window, including after server restart. Bookmarks never reserve seats or prevent expiry.


## Table membership and presence

`server.ts` routes the `living` event through `social()`. It checks the socket link and accepts at most 16 attempts per socket in a rolling two-second window. Outside a Space, guests must also be outside a game room. Inside a Space, commands must identify the current Space.

| Private table command | Authority and effect |
| --- | --- |
| `create` | Creates and enters a group with the caller as owner and first member. The cleaned name must be nonempty and at most 40 characters. Optional meeting time must be in the next 365 days. A guest can create up to ten owned spaces, including duos. |
| `meet` | Requires mutually linked, unblocked friends with chat enabled. Accepts a reciprocal pending invitation, reopens an existing pair or creates a named duo with one pending guest. The second seat is reserved by this flow. |
| `offer` | Only the group owner can invite. The recipient must be a friend, outside membership and pending invitations, and compatible with every member's blocks in both directions. No group invites in duos. |
| `enter` | Existing members return without another invitation. A new member needs a pending invite, friendship with the owner, no block with any member and a free seat. Groups have 4, 6 or 8 seats and duos have two. Filling the table clears pending invitations. |
| `ignore` | A pending guest declines. Declining a duo removes that table. |
| `back` | Leaves current presence and withdraws proposal participation. Keeps membership for **Masalarım**. Leaving as an active player ends that activity for everyone. |
| `forget` | Removes the caller's membership, votes, authored table messages and reactions, and clears the table's results. An empty group or a duo losing a member is deleted. A departing group owner transfers ownership to the first remaining member and clears pending invitations. |
| `delete` | Owner only. Removes all members and the table. The standalone room's pregame `kick` is separate. |

`present()` counts online members whose current Space matches. Membership can span multiple tables, presence only one. An invitee sees the owner's identity, no presence list and no chat. An active member sees the full roster. Only the owner sees pending IDs. Group members need not all be friends with each other. Unfriending does not generally remove existing group membership. It can dissolve a duo.

Tabs sharing a guest key share server state. On the last socket disconnect the server immediately withdraws readiness or cancels the guest's own proposal, marks the guest offline and schedules cleanup after 60 seconds. A return with the same key within that window can restore the existing Space and seat. Timers continue. After cleanup, private membership survives but the guest needs to re-enter. A player timing out can end the whole activity.

## Cards and Hafıza

The picker groups 40 Turkish cards into eight categories. A card has a stable string ID, text and optionally two choices and a follow-up question. A separate random instance ID prevents a late vote from affecting the next card, even when the same card is opened again.

- Any current member with chat enabled can send `prompt` with a card ID or `nextPrompt` with the current instance ID. The commands share a per-guest cooldown of more than 2,000 ms. **Sıradaki kart** cycles through the whole bank and wraps around. Both operations reset votes. Skipping needs no answer.
- `vote` replaces the caller's choice. The server returns personal choice and aggregate counts. **Seçimini anlat** can prefill a private draft before the first chat message. Open questions use chat. `close` clears only the current card.
- `pin` stores the exact question text once. **Hafıza** displays saved text directly and can reopen matching cards by ID. Even if a question leaves the bank, its text remains readable and removable via `unpin`. Votes are ephemeral.
- **Birlikte tapmaca** starts **Üç İz** via `puzzle` with a separate per-guest cooldown of more than 2,000 ms. A second start cannot replace a live puzzle. `Space.puzzle` has its own instance ID. `hint` advances to at most three clues, `guess` records distinct misses or solves, and `closePuzzle` ends it. Clients receive the solution only after success. The puzzle can run alongside the card. Neither tool replaces the other.
- The shared limit of 16 attempts per socket per two seconds also applies to all these commands. Quiet mode hides the two active tools. The table summary uses `promptText` for the card, separate from the table name.

## Quick matches

At final readiness, `quickTable.ts` attaches the existing Room to a temporary, unlisted Space with the same ID and chat. Only human seats become members. A reconnect within the usual 60 seconds restores that Space. Leaving the activity returns to chat. **Çık** leaves the table.

- After play, **Bir tur daha** sends `suggest` with `repeat`. The server reuses the previous configuration, including any bot seats. Each required human seat needs fresh consent. **Başka bir şey** opens the game picker.
- The ten-minute continuation window starts when the activity ends. A new activity suspends the deadline and its end starts another ten minutes. Each member sees the deadline and only their own response. `continueTable` accepts a boolean once per 500 ms.
- When all members answer, two or more confirmations convert the table. Otherwise the server waits until the deadline and treats unanswered requests as non-confirmations. The server rechecks blocks for every pair. Without a compatible group of at least two, the table closes at expiry.
- Only confirming members remain. The first of them in seating order owns the private table. Confirmation creates no friendship. The private table uses the private Space schema. Temporary quick tables, decisions and replay settings stay in process memory and do not survive a server restart.
- `regression/quickTable.test.ts` checks deadlines, membership and block rules. `social.qa.mjs` plays a quick match to completion, reloads, proposes a replay, tests duplicate readiness and checks the resulting private membership on disk.

## Consent, play and return

1. Any current member can `suggest` a valid game and configuration when neither a proposal nor an activity exists. The server limits proposals to one per proposer per five seconds. The configured seat count must fit the table type, even if fewer members are present. The duo picker offers UNO and Atlas. The proposer starts unconfirmed.
2. A proposal has an ID, proposer, configuration, 90-second expiry and ready list. `yes` adds the caller once. A duplicate succeeds without changing the count. `pass` removes only the caller's readiness. Only the proposer can `cancel`. Ignoring requires no action. Clients see the proposer, total ready and their own status. The server sends no list of decliners.
3. At exactly the required count, the first consenting guest hosts a private Room, the rest join in readiness order and the server starts a Match without a second ready screen. Other members stay in Workspace. **Tribün** is a read-only summary of public play alongside table chat. The server gets each player's board from `Match.view(seat)`. The client renders Arena before Workspace when both room and live values exist.
4. Players and non-players share the Space chat. Normal completion schedules `finish()` after four seconds, or twelve for Çizgi Zinciri. It clears player rooms and the activity, keeps the table and saves the five most recent result strings. Leaving an activity early can end it immediately. Standalone rooms have a different leave and replay flow.

## Spectators and drawings

The server builds `live.playing.view` only for current table members outside the activity. `spectator.ts` selects fields directly from the match. No spectator gets a Room, seat, legal moves or a player board. The public directory and `peek` never include this projection. All five views show player names and the round.

| Game | What Tribün shows |
| --- | --- |
| UNO | Turn, hand sizes, public top card, active color and stock count |
| Okey | Turn, rack sizes, indicator, top discards and stock count |
| Mafya | Phase and surviving seats. No roles, investigations, action readiness or night targets |
| Çizgi Zinciri | Current step, then submitted drawings at reveal. Score mode shows phase, turn and points only |
| Atlas | Turn, location, cash and elimination status |

The server skips spectator updates for individual night moves, private chain submissions within a step and live drawing strokes. `regression/spectator.test.ts` checks the allowed fields and drawing report permissions. `social.qa.mjs` verifies that a spectator cannot play a card, can report a revealed drawing, and stays in the chat.

The player view retains the game's assigned previous contribution. A chain spectator sees drawings only after the reveal. `artReport` checks the current activity, round, author seat, step and viewer access. It allows one report per 500 ms and deduplicates the same entry per reporter for 60 seconds. Drawing reports persist only metadata, including the entry identifier. No drawing is written to the snapshot.

## Chat, age and reporting findings

- Eliminated Mafya players can read, post and react in the shared Space chat, including at night. Living players keep the existing night mute. Standalone game chat retains its old restrictions. There is no separate ghost channel. Quiet mode still suppresses chat.
- The server issues a guest key but withholds presence, views and gameplay handlers until an explicit 18+ declaration. Declining leaves the session inactive. This is self-declaration only and legal requirements need separate review. No date of birth is stored.
- On first public seating the client shows three rules. `readRules` records acknowledgement for the current public table member. Leaving without acknowledging keeps the reminder for the next visit.
- Player and drawing reports persist in `tableReports` with an ID, reporter, target, table or room when relevant, time and reason. Player reports are limited to one per second and also block, unlink and separate shared memberships. Public bans remain on the Space until removed or the table expires. The [offline moderation commands](../README.md#offline-moderation) clear individual items without modifying personal blocks.

The `message23` handler selects the Space before the Room. Chat history is capped at 80 messages per conversation for shared chat and 80 total private messages per guest. Messaging requires more than 600 ms since the guest's previous send, reactions at least 250 ms per socket. Quiet mode suppresses chat and private mail. Private messages require friendship or mutual follows, no block and both guests' chat enabled.

## Snapshot and checks

`server.ts` reads `.family31.json` locally, `.family-render.json` in production and the optional `BM_TEST_FILE` in QA. Production accepts a mounted file via `BIMASA_SNAPSHOT_PATH`. The current format is version 6. The v5 migration assigns IDs to reports, preserves existing public metadata and bans, and requires a fresh declaration. The v4 to v5 step marks existing spaces private, preserves duo capacity and initializes reports, bans and bookmarks. At startup `snapshot.ts` upgrades unexpired v3 snapshots atomically using the frozen six original titles, preserving order, session keys, users, friendships, table membership and expiry. Unknown versions or invalid legacy indices fail before writing. An expired snapshot is skipped at startup. Each save sets a seven-day expiry and writes a temporary file before renaming it.

Guests, session key digests, social relationships, blocks, up to 50 history entries per guest, table membership, pending invitations, meeting times, saved question texts and results survive a valid reload. Presence, live rooms, matches, active cards, puzzles, proposals, chat, private mail and drawings do not. `migration.check.ts` verifies conversion, repeat loads, invalid input, expiry and the full card cycle. `social.qa.mjs` restarts the server with a temporary v3 fixture and checks the displayed memory. Seeded parity checks live in `regression/parity.test.ts`.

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

Phase 0 made no application changes.

## Phase 1 verification record

The build, 46 Node tests, 88 Vitest tests, full browser QA, server matrix, Family24, five-session social cycle and isolated social-table regression passed. The social cycle covers category selection, voting, independent puzzle state, next-card throttling, stale votes, reopening a saved question and rendering its text after a v3 restart. It uses a temporary snapshot. Set `BM_TEST_PORT` to select the same loopback port for its server and browser clients.

The baseline follow-up made mobile notifications compact and moved home notifications clear of navigation. The team test checks the two opponent hands and the separate partner hand. Browser checks now scope message text to the chat log, declare UNO and wait for the Okey draw control to become enabled. The Mafya screen displays the server's existing phase timer and uses the same visible and accessible reveal label. No game rules or engines changed.
