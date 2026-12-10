# Game rules, launch and social messaging delivery

## Renk stacking

New Renk rooms default to **Ceza kartlarını biriktirme**. Explicitly disabling it retains the previous behavior; absent flags in saved engine states remain disabled. The server freezes the selected setting at match start and carries it across rounds.

Allowed: +2 → +2, +2 → +4, +4 → +4. Rejected: +4 → +2 and unrelated cards. Accepting draws the accumulated amount and advances the turn. An opening +2 also creates a stackable penalty when enabled. The engine reshuffles covered discards, retains the face-up card and ends the chain after drawing all available cards if the deck is exhausted.

A player may challenge the latest +4 before stacking. Stacking waives the preceding challenge. A successful challenge makes the latest +4 player draw four and restores the earlier penalty, with its challenge already waived; a failed challenge draws the total plus two. The existing matching-color test remains private to the server. Bots avoid bluffing, continue legal stacks, and accept when they cannot continue. Human deadlines accept the total.

The projected board exposes the accumulated count and legal cards without exposing challenge evidence. The UI displays the responding player, highlights legal cards and offers an explicit draw-total action with a short reduced-motion-aware penalty transition.

## Final 0 and 7

An empty hand wins before exchange or rotation. No target picker, empty-hand transfer, pending effect or transfer animation is published. Normal non-final exchanges and rotations retain their existing behavior. Regression tests cover solo/team results, duplicate commands, reconnects, pending exchanges, statistics and round continuation.

## Game launch and loading

All four supported games retain their existing server-controlled modes and permissions. Setup now has a game preview, live seat preview, selected mode treatment, sensible defaults, expandable table/house rules and a prominent action. The existing matchmaking/ready lifecycle remains authoritative. Motion is provided by the existing `motion/react` dependency, including chooser entry, seat changes, shared mode selection, advanced settings and loading-card entry. No artificial progress or server-response delay was added.

Existing real waiting, preparing, reconnecting, failure/retry and cancellation states remain intact. Desktop setup stays focused; mobile uses the existing bottom sheet with safe-area support. Daily Seven remains its existing separate supported entry point.

## Friends and Direct Messages

The on-demand Friends list has search across friend names and permitted latest-message previews, chronological conversation ordering, timestamps, unread counts and presence. Connections/follow notifications and notification/privacy preferences are compact disclosures. Desktop uses two columns; mobile uses list → conversation navigation with a stable composer and back action. Existing reply, reaction, long-press, swipe, history pagination, drafts, moderation and safety controls are retained. Date separators supplement consecutive-message grouping.

## Receipt semantics

DM only:

- Single neutral check: message was accepted and persisted.
- Double neutral check: an authorized recipient client acknowledged receiving message data.
- Accented double check: an open, focused, visible conversation at the bottom acknowledged reading it.

Presence alone never marks delivery or reading. A covering modal prevents read acknowledgment. Read privacy is reciprocal: disabling sharing hides both parties' read receipts; clearing unread counts still works privately. Reading while sharing is disabled does not create a public read watermark. Delivery remains available.

Delivery and shared-read watermarks are monotonic per conversation and persisted in the existing runtime snapshot. Delivery updates are coalesced for 150 ms and reading for 250 ms. Duplicate/stale updates do not persist or broadcast. Receipt events carry watermarks separately from transcript data. Blocking removes access and clears the corresponding receipt cursors; account deletion removes receipt settings/cursors. No schema migration, second social backend, paid service or Persistence V2 work was introduced.

## Okey teaching diagnosis

Confirmed reproduction: the unchanged preference parser treated the stored string `"false"` as enabled because it recognized only `"off"`. A baseline Playwright replay using the real application, practice table and Okey components opened `.okey-practice-guide` despite that disabled value. The same scenario passes after recognizing stored boolean strings. Explicit current `"off"` values already hid the visible automatic guide in the baseline; the supplied messaging-only images cannot establish which value the reported session contained.

Additional confirmed gaps: rack screen-reader tutorial instructions ignored teaching mode, and closing a manually requested guide retained its manual-replay flag. Those are now gated/reset. Required turn/connection feedback, invalid-action errors, manual help and the closed “Neden bitmiyor?” helper remain available.

## Circular Okey

Circular runs are explicitly a BiMasa house rule. New Okey rooms enable them; the traditional option remains available. Existing saved matches without this flag retain traditional behavior. Solver, server finish validation, bot detection, arrangement, suggestions and finish advice receive the same frozen configuration.

Modular same-color runs support 12–13–1, 13–1–2, 12–13–1–2 and 13–1–2–3, with no gaps or repeated ranks and at most 13 ranks per run. The full 14-tile partition cannot reuse physical tiles. Existing sets, seven pairs, true-joker substitution and false-joker semantics are retained.

Exact rack: red 9/13/1/2; yellow 9/3/4/5/6; black 9/1; blue 1/2/3/4. After discarding black 1, the traditional solver rejects the finish and the circular solver accepts it. A separate local-only fixture exercises the selected discard and winning submission through the normal Okey application UI.

## Local visual evidence

Desktop/mobile captures in both themes and the exact Okey rack capture remain available locally under this directory. Generated PNGs and Playwright artifacts are deliberately excluded from the source checkpoint. The acceptance fixture now writes future captures under ignored `test-results/game-social-redesign`, without a developer-specific absolute path.

## Final regression cleanup

1. **Goygoy result/rejoin:** the network test now verifies that reconnect preserves the final reveal and rejects premature readiness. It advances the injected clock to the server-projected readiness time, collects all three acknowledgments, and asserts aftergame before rematching. Winner, score, statistics, conversation and recovery assertions are retained.
2. **Goygoy rematch reporting:** the test completes final-reveal readiness before requesting the rematch, while asserting that a premature request is rejected. It still checks per-match report deduplication and a distinct report for the new match.
3. **Okey aftergame challenges:** the test now obtains continuation from all four connected humans and asserts that challenges remain unavailable until the final acknowledgment. Verified team winner, challenge authorization and recovery checks are unchanged.
4. **Goygoy review gallery:** embedded situation records now match the current approved catalog, including revised IDs and wording. The regression checks full records as well as ID order.
5. **Parti loops:** the defect was in the tests. A host-only `room.next` vote correctly cannot advance a table with other connected humans. The fixture now chooses a deterministic question plan, collects readiness from the full eligible roster, and progresses within a bound derived from the finite two-pass schedule and round count. Every step must increase the authoritative version; completion, late admission, ties and statistics are still asserted. No production gameplay was altered to satisfy these tests.
6. **Profile browser locators:** assertions now target the main empty-statistics summary and the conversation log, avoiding duplicate per-game summaries and sidebar previews while retaining visibility/content checks.

## DM receipt snapshot compatibility

Focused isolated tests load an older JSON snapshot with no receipt fields and an existing unread cursor. Recovery does not infer delivery or public read receipts from that cursor. Explicit new delivery/read commands then advance the new watermarks correctly.

A real temporary file-backed `Store.save()` round-trip preserves delivered/shared-read watermarks, disabled sharing and cleared unread counts. Recovery rejects older updates, does not publish reads made while sharing was disabled, and retains blocking and receipt-cursor cleanup across another save/reload. Fixtures clean up their temporary files. No hosted database or real conversations were accessed, and no schema or snapshot-format change was needed.

## Vite main-chunk measurement

The finalization measurement of the actual production files found:

| File | Raw bytes | Served gzip bytes | Brotli bytes |
| --- | ---: | ---: | ---: |
| Main application | 545,872 | 182,410 | 171,354 |
| Existing React runtime chunk | 223,631 | 69,249 | 64,696 |

Vite's displayed default gzip estimate for the main file is 182,689 bytes; the served gzip artifact uses the existing level-9 compression step. The 500 kB warning concerns raw/minified size, not transfer size. Rollup module measurement identified shared startup router, localization and Motion code among the main contributors. Game boards, conversations, profiles, socket transport and authentication retain their existing lazy boundaries.

No additional split is justified by the warning alone: separating shared startup code into another eagerly loaded vendor chunk would leave that startup code required and add a request without removing its transfer. No warning threshold was raised, dependency added, lazy boundary removed or runtime behavior changed.

## Final checkpoint verification

- Earlier affected cleanup checks: **36 passed** across five files, plus **39 room tests** and **1 corrected profile browser scenario**.
- Final Renk fixture checks: **98 passed** across `tests/goygoy-switch.test.ts`, `tests/rooms.test.ts` and the existing Renk engine regressions.
- Complete final test suite, with no exclusions: **440 passed, 0 failed, 2 existing PostgreSQL skips**, 442 tests across 64 files; terminated in 8.35 seconds. No tests were skipped or timeouts changed for this fix.
- `npm run lint`, `npm run typecheck`, `npm run build`, and `git diff --check`: passed.
- The previously investigated Vite raw-size warning remains informational; no bundle optimization was performed in this test-only final fix.

### Deterministic ordinary-move Renk fixtures

The four former failures were test-fixture assumptions, not production gameplay defects. The shared `tests/renk-fixture.ts` helper runs the real engine with seed 1 and rejects a deal unless its opening is numbered and no penalty is pending. It leaves stacking and other match rules unchanged.

`tests/goygoy-switch.test.ts` uses this deterministic start before arranging its one-move finish. The two relevant transport fixture scenarios in `tests/rooms.test.ts` opt into a scoped start spy that is restored during normal cleanup; they explicitly assert drawing is legal before exercising durable-write failure or lobby progression. Original result, privacy, storage, membership and switching assertions remain intact.

The existing opening +2 and stacking regressions retain the unmodified engine path and pass. All 46 previously staged files are preserved, with the intended fixture and verification-report updates added. Generated artifacts and sensitive files are excluded from the checkpoint. No production gameplay, deployment configuration, feature control or access restriction was changed during this final fixture fix.

## Production restrictions and checkpoint scope

Only intended application source, tests, this report and the maintained review-gallery HTML belong to the checkpoint. Local screenshots, traces, reports, generated builds, runtime data and credentials are excluded. The restricted service is not deployed and its access controls are unchanged. `render.yaml` retains `autoDeployTrigger: "off"`.

## Design and rule references

- [Pagat traditional Okey rules](https://www.pagat.com/rummy/okey.html): traditional high-ace runs differ from BiMasa's circular extension.
- [Apple WWDC25: Engage players with the Apple Games app](https://developer.apple.com/videos/play/wwdc2025/215/): activity identity, participant ranges and straightforward invitations informed the table-oriented launch hierarchy.
- Existing BiMasa design tokens and installed Karpathy, Graphify, Matt Pocock diagnosis, Apple Design, UI/UX Pro Max and ECC React/TypeScript guidance were used selectively. No Graphify rebuild or general repository audit was performed.
