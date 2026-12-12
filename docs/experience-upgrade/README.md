# BiMasa automatic submission and experience improvements

Implemented directly in the existing application. No commit, push, deployment, production account operation, paid infrastructure or database migration was performed.

## Deadline behavior and recovery

`cizgi.draft` checkpoints carry the room ID, match ID, phase step and monotonically increasing revision. The existing strict drawing schema still enforces 48,000 drawing bytes, 120 marks, 180 points per stroke and 2,400 total points. Text remains capped at 160 characters and passes through the existing answer moderation.

The server accepts checkpoints only for an eligible member's active, unsubmitted phase before the authoritative deadline. It validates nonempty contributions through the same game driver as manual submission. Only one checkpoint per participant is retained, at most ten per active room. Cleared checkpoints retain a revision tombstone so a delayed packet cannot restore erased content.

Checkpoints use the existing bounded game-command batch and durable commit-before-acknowledgment path. They publish only to their author, without broadcasting drawings to peers, changing the gameplay version, refreshing the lobby, resetting the phase timer or updating room activity. Duplicate and stale checkpoints perform no durable write. The transport caps checkpoints at eight per participant per ten seconds; the client coalesces changes at 1,500 ms and allows only one request in flight.

The drawing canvas samples an unfinished pointer stroke every second into a validated checkpoint snapshot. It does not transmit pointer movements. Completed strokes, edits and text drafts also retain the existing session-storage recovery. Refresh hydrates the latest applicable local/server checkpoint, including its revision; reconnect and visibility changes retry pending synchronization. Checkpoint traffic does not put the whole application into a busy state.

The existing server deadline tick finalizes the newest valid received checkpoint when there is no manual contribution. Empty or never-received drafts retain the neutral fallback. Manual submissions take precedence and delete their checkpoint; a manual command arriving after automatic finalization is a no-op. Advancing the phase drops all obsolete checkpoints; room deletion and rematches retain the existing lifecycle.

The Turkish UI includes “Çizimin kaydediliyor...”, “Süre doldu, çizimin otomatik gönderildi.”, “Cevabın otomatik gönderildi.” and “Çizimin gönderildi.” It explains automatic submission and reports a draft that has not reached the server without claiming it is saved.

## Profile and journey changes

The profile now groups a patterned banner, avatar, display name, permitted username, existing biography, interests, favorite-game artwork, earned badges and a visible editing action. The existing friendship, presence, privacy, blocking, reporting and editing boundaries remain in place. No additional match history or private conversation/drawing-chain data is exposed.

Statistics show recorded games rather than repeating empty rows. A single useful empty state replaces the zero-filled list. Creative-only profiles show completed stories without wins, win rates or streaks. Historical unavailable games remain visible as “Geçmiş oyun”, with no launch action. Game-specific colors distinguish outcomes and individual statistics. Existing permitted recent-activity summaries remain available; no invented activity feed was added.

Game selection now precedes live-table filters. Each game card starts the existing quick-play path directly and offers settings alongside it. The signed-in player's permitted favorite games appear first; disabled games stay filtered through the existing availability provider. Existing validated quick-play preferences remain in use. Unsubmitted setup choices now survive closing and refreshing within the tab, using the same options validator. Drafts are separated by game, launch method and beginner context; shared lobby settings are excluded, and malformed drafts fall back to the defaults. The recently redesigned setup, lobby, ready/cancel behavior, connection recovery and game mechanics were retained. Aftergame's existing home exit now visibly names its destination; replay, game switching and optional social actions remain available.

Motion uses the installed `motion/react` implementation, with reduced-motion support and no action-blocking delays. Existing typography, forest/linen themes, lazy loading, direct Lucide resolution and bounded compression were retained. Karpathy, Apple Design and UI/UX Pro Max guidance informed the changes. No broad Graphify repository build or audit was run; there was no existing graph to query. Framer Motion, Superpowers and ECC were not separately installed as skills.

## Interaction counts

Counts end at entering the game queue, exclude waiting for other players, and include only clicks/taps. These are flow counts, not retention or conversion measurements.

| Journey | Before | After | Evidence |
| --- | ---: | ---: | --- |
| Signed-in player chooses a particular game's card and queues with saved/default settings | 2 | 1 | Card previously opened setup; focused browser test now clicks the card and observes that game's queue/room |
| First-time visitor chooses a game, confirms eligibility and queues | 4 | 3 | Same two eligibility actions; one setup confirmation removed; derived from the existing gate and launch paths, not tested with real users |
| Reapply one unfinished match-length choice after refresh | 1 | 0 | Tab-local setup recovery; reopening the form costs the same in both flows |
| Open own profile and edit identity | 2 | 2 | Same interaction count; editing is now visibly labeled |
| Replay from Aftergame | 1 | 1 | Existing replay control retained |
| Return home from Aftergame | 1 | 1 | Existing exit retained, visible destination clarified |
| Submit a synchronized drawing at the deadline | 1 required | 0 required | Deadline finalization tested with disconnected and frozen-timer browsers |

## Visual evidence

All images use synthetic identities and actual application components. Before-profile captures served the HEAD profile component and CSS against the same synthetic profile details/statistics used by the after captures; surrounding application code was current. They are profile comparisons, not a complete historical-homepage reproduction.

| Surface | Before | After |
| --- | --- | --- |
| Desktop dark profile | [Before](profile-before-desktop-dark.png) | [After](profile-desktop-dark.png) |
| Desktop light profile | [Before](profile-before-desktop-light.png) | [After](profile-desktop-light.png) |
| Mobile dark profile | [Before](profile-before-mobile-dark.png) | [After](profile-mobile-dark.png) |
| Mobile light profile | [Before](profile-before-mobile-light.png) | [After](profile-mobile-light.png) |

Additional evidence: [desktop homepage](home-desktop-dark.png), [mobile homepage](home-mobile-light.png), [mobile drawing](drawing-mobile-dark.png), [automatic submission](drawing-auto-submitted-mobile.png), [desktop Aftergame](aftergame-desktop.png), [mobile Aftergame](aftergame-mobile.png). Playwright profile/home captures use 1280 px and 390 px widths. Chrome DevTools independently measured zero profile overflow and a 44 px editing target; its actual viewport was 500 × 780 because that browser enforces a minimum window size.

## Checkpoint measurements

[Raw measurements](checkpoint-performance.json) and [reproducible benchmark](../../scripts/measure-cizgi-checkpoints.ts). Actual `createServer`, Socket.IO, game batches and `Store.save` JSON/write/rename; ten synthetic players; local disk and loopback only. Simulated server-clock spacing was 1,600 ms; latency used actual wall time. Forty checkpoints per fixture, eighty total.

| Measurement | Typical: 24 × 50 points | Dense: 40 × 60 points |
| --- | ---: | ---: |
| Checkpoint command | 17,887 bytes | 35,229 bytes |
| Runtime snapshot with ten drafts | 186,886 bytes | 360,360 bytes |
| Baseline snapshot without drafts | 8,785 bytes | 8,785 bytes |
| Acknowledgment p50 / p95 | 22.656 / 29.035 ms | 39.431 / 44.343 ms |
| Durable writes for 40 checkpoints | 8 | 7 |
| Persistence p50 / p95 | 3.509 / 4.107 ms | 6.328 / 7.311 ms |

Duplicate-checkpoint writes: **0**. These measurements do not establish production capacity or network latency. Persistence still writes the existing whole runtime snapshot; batching and client coalescing reduce work, but do not remove its scaling limit.

## Verification

- Final terminating full Vitest run: **64 files passed, 2 skipped; 473 tests passed, 2 skipped** (8.96 s). The earlier full run found an existing randomized UNO fixture: the bot could stack a randomly dealt +4 instead of accepting. That timing-test fixture now disables stacking explicitly; production UNO mechanics were not changed.
- Focused deadline/profile/UNO regressions: **38 passed**. The real-socket regression additionally verifies commit-before-ack, duplicate-write suppression, privacy, disconnected finalization and reconnect projection.
- Full-App Playwright experience checks: **6 passed**: active stroke checkpoints, server-only refresh recovery, temporary disconnect, frozen browser timers, historical/creative/empty profiles, themes, mobile layout, editing, direct game entry, unfinished setup recovery, invalid-option fallback and accessibility. Profile-specific final verification also covers reduced motion.
- Axe profile scan: **zero WCAG 2 A/AA and 2.1 AA violations** in the tested dialog.
- ESLint, TypeScript and production build with `NODE_OPTIONS=--max-old-space-size=320`: passed. Build output retains the existing bounded compression and icon-resolution configuration.
- Final Chrome DevTools check: no console errors/warnings; no profile content overflow; editing target 44 px. All previously existing untracked screenshots were left untouched.

Reproduce browser verification with `npx playwright test --config tests/product-refinement/playwright.config.ts experience.e2e.ts`. The fixture binds loopback and creates synthetic state only; it does not mount production authentication or change eligibility rules.

## Genuine limitations

- A drawing or edit that never reaches the server cannot be guaranteed recoverable after disconnection or browser-storage loss. A deadline uses the last received checkpoint; the final unsynchronized movement may be absent. Background throttling affects synchronization, even though server finalization itself does not rely on browser timers.
- An acknowledgment timeout does not prove a write failed. Retrying the same revision is safe, and recovery reads the stored checkpoint.
- Checkpoint revisions reject stale/duplicate packets, including across refreshes. Concurrent tabs editing the same participant can conflict; they are not a collaborative canvas and there is no merge protocol.
- Existing activity data supplies aggregate statistics and a permitted last-match summary, not a full per-match archive. Public profiles keep their existing deliberately restricted data contract.
- Real-world retention, conversion, production concurrency and adverse-network performance have not been measured. The work makes no improved-retention claim.
