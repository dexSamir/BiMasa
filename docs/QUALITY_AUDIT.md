# BiMasa release-readiness audit — 2026-12-06

Follow-up implementation and current status: [Release blocker resolution](RELEASE_READINESS.md). Findings below describe the audit checkpoint.

Current checkpoint note (**2026-12-07**): isolated PostgreSQL 17.12 migration/RLS/account-free adapter verification subsequently passed twice; see [actual results](POSTGRESQL_VERIFICATION.md). Historical skipped-test statements below describe the earlier audit, not an open adapter verification blocker. See the [release manifest](RELEASE_MANIFEST.md) for current compatibility and rollback requirements; adult service/device/gameplay/moderation acceptance remains pending.

**Recommendation: hold the public release pending the verification and moderation gaps below.** Three moderation defects and three UI defects were fixed locally. No commit, push, deployment, paid service, or production data change was performed. The Persistence V2 migration is a proposal only.

Base: `19b0d0eb1c092e36a2d25865fc521a5bac5fe2b5`, with the existing uncommitted product update preserved. Read [PRODUCT_UPDATE.md](PRODUCT_UPDATE.md); historical test claims there are not counted as new audit results. Initial tracked diff, status and hashes of all 29 pre-existing untracked files were saved outside the repository. Of those 29 files, only `DailyKelime.tsx` changed in this audit, intentionally.

## Confirmed defects and fixes

| Severity | Reproduction / impact | Outcome |
| --- | --- | --- |
| P1 | A caption report has a real player author **and** a content ID. Moderation rejected sanctions for every content ID, and the console hid sanction controls. | Fixed author targeting and console eligibility; old caption reports remain actionable, editorial meme reports remain content-only. Regression test sanctions a caption author and rejects an editorial target. |
| P1 | Repeat-offender verification covered chat/social commands but excluded game actions. A restricted account could submit captions or unrecognized jury text. | Fixed free-text action classification; canonical Kelime answers/aliases remain playable. In-memory regression verifies rejected text is not stored and verified writers can submit. |
| P2 | Caption entry IDs restart at `r1-1` each match. Reporter/content deduplication suppressed a report on a different rematch caption for 24 hours. | Fixed stored evidence/dedup IDs to include match ID; wire IDs unchanged. Complete-match/rematch regression proves new reports succeed. |
| P2 | Caption mode displayed “Pick your meme” and “Rate the memes.” | Fixed mode-specific selection and voting headings in all three locales. Playwright rechecked “Write your caption” and “Vote for a caption.” |
| P2 | Unfocused Daily Seven and caption inputs were transparent and borderless, making the entry area difficult to locate. | Reused the existing `.field` styling on both forms. Mobile captures and computed styles now show a 1px field border, contrasting background and 16px text. |
| P3 | A fresh Daily Seven question briefly displayed 26 seconds because its new deadline used an older UI clock sample. | Refresh the clock sample with each server response. Three consecutive transitions showed 25s. Server deadline/scoring unchanged. |
| P2 | Database instructions copied `DATABASE_URL` into the integration-test URL, inviting accidental writes to the configured application database. | Replaced with an explicit disposable local-cluster procedure and a guarded account-free adapter test. Nothing was provisioned. |

Working components and Framer Motion interactions were retained. No catalog rebalance, public-profile feature expansion or persistence migration was made.

## Desktop gameplay and table experience

Playwright drove the **actual React components and pure game engines in a separate, account-free fixture**, with benign synthetic players/text. It did not enter the gated service, create accounts or connect multiplayer sockets. Completed: Klasik elimination (two skips, Mavi wins), five-round Parti (36 engine actions including a two-voter jury acceptance, Ekin wins), three-round caption match (submissions, favorites, reveals and final winner), and all seven Daily Seven answers (60 points, one rejected generic café answer).

Parti's visible seats/lives, shared category, authored answer trail, jury and animated towers support a social table experience. It is a focused shared-category board rather than a quiz dashboard. That is an isolated UI assessment, not evidence that real groups enjoyed its pacing. Timers displayed real countdowns, but fixture helpers advanced opponents and round boundaries; authoritative network timing and full wall-clock pacing were **not** certified. In-memory room tests separately checked 12/8-second turns, the 5-second jury window, prediction/vote deadline preservation and Goygoy readiness minimums.

[Desktop Parti](/tmp/bimasa-quality-audit/party-desktop.png) · [Jury voting](/tmp/bimasa-quality-audit/jury-desktop.png) · [Caption reveal](/tmp/bimasa-quality-audit/caption-results-desktop.png) · [Winner](/tmp/bimasa-quality-audit/party-winner-desktop.png)

## Mobile, towers, chat and animation

Inspected 390×844 layouts plus a 390×420 shortened-viewport proxy. Three- and ten-seat Parti renders, maximum eight-card towers with synthetic 450–900 scores, caption entry, Daily Seven and public profiles fit without product horizontal overflow or observed seat/tower overlap. Chat remained accessible below the board; desktop chat remained alongside it. Input focus and scroll-to-input worked in the shortened viewport. A pending-seat fixture displayed its waiting notice; actual admission/hidden-data/zero-score behavior passed in-memory room tests.

**Not verified:** native iOS/Android keyboard opening, keyboard dismissal, visualViewport changes, device performance, real late-join networking or screen-reader gameplay. A resized desktop viewport is not a virtual-keyboard test. Light theme with reduced motion was rendered separately. A Chrome DevTools development-fixture trace at 4× CPU slowdown measured LCP 2,985ms and CLS 0.00; there was no production bundle/device benchmark or sustained animation-frame measurement, so this does not establish a performance budget.

[Ten-seat mobile towers](/tmp/bimasa-quality-audit/party-10-mobile.png) · [Three-seat mobile](/tmp/bimasa-quality-audit/party-3-mobile.png) · [Caption mobile](/tmp/bimasa-quality-audit/caption-mobile-fixed.png) · [Daily Seven mobile](/tmp/bimasa-quality-audit/daily-mobile.png) · [Public profile mobile](/tmp/bimasa-quality-audit/public-profile-mobile.png)

## Kelime catalog audit

Structural scan used the runtime normalizer across the complete stored catalog, without loading private player telemetry.

| Measure | Stored | Active |
| --- | ---: | ---: |
| Questions | 563 | 538 |
| Canonical answers | 19,858 | 18,048 |
| Explicit aliases | 3,432 | 3,081 |
| Common answers | 19,795 | 17,985 |
| Uncommon / rare / legendary | 25 / 25 / 13 | 25 / 25 / 13 |

Twelve active questions have authored rarity overrides, spanning 555 canonical answers; only 63 answers are explicitly non-common. This does **not** mean every default-common answer was individually reviewed or that these tiers represent measured popularity. Reviewed topics: birthday preparations, rainy-day activities, camping, beach, amusement park, air travel, home electronics, café orders, phone contacts, school places, car items and snacks. Ten are easy, two hard, zero medium. Active difficulty counts are 286 easy / 177 medium / 75 hard. Without sufficient private live samples, 99.65% of active answers default to common. Medium Parti has no reviewed rarity pool; hard has only two reviewed topics and falls back to a broader pool because five are required. This is a P2 balance/readiness gap for the rarity promise, not a reason to invent arbitrary tiers.

No duplicate question IDs, normalized canonical duplicates within a question, or aliases resolving to different canonical answers in one question were found. There are **76 redundant normalized aliases** (for example accented/unaccented variants already folded by the matcher); harmless, not 76 scoring conflicts. The scan does not prove semantic equivalence of every alias.

The capacity filter excludes undersized pools: eligible questions at 2–10 players are **538, 538, 535, 525, 500, 469, 454, 426, 415** respectively. All selected pools meet the implemented `2N+3` minimum (25 for ten players). Thus 123 active pools are insufficient for ten players but correctly unavailable there. This checks canonical capacity, not whether players can reasonably discover those answers in time.

Editorial ambiguities / incomplete acceptance:

- **Reproduced:** “Kafede sipariş edilebilecek şeyler” rejects the natural answer “Kahve”; specific coffee types are present. Daily Seven has no jury fallback. Generic-versus-specific acceptance needs a deliberate editorial decision before broad release.
- “Yeni tanışılan birine gönderilebilecek ilk mesajlar” is open-ended but accepts only 25 authored phrases. Many sensible phrasings will need jury review in Parti and fail in strict modes. Its wording does not communicate a closed answer set.
- “James Bond filmleri” contains the 25 official-series titles but does not specify the official-series boundary. Clarify scope before treating omissions as wrong answers.

No factually incorrect answer was confirmed in the sampled editorial review. **The 19,858 answers were not independently fact-checked**, and zero structural conflicts is not factual certification. Do not advertise the entire catalog as fact-verified. Raw counts and reviewed-topic breakdown are in `/tmp/bimasa-quality-audit/catalog.json`.

## Moderation, privacy and abuse

Verified in source and focused tests: jury requires at least two eligible human approvals and a strict majority, excludes the submitter, and limits review attempts; accepted jury text stays match-local. Caption ballots hide owners until reveal and reject self-votes. Server text checks reject links/profanity before jury disclosure. Caption length/single-submission rules passed. Colluding players can still favor each other or approve weak answers; quorum is not truth verification. Monitor jury-derived scores separately before making competitive claims.

Public profiles are opt-in/private by default, reserve canonical handles, reject unearned titles, omit internal ID/language/statistics, hide suspended profiles and honor authenticated viewer blocks. Metadata is escaped. Blocking cannot make an explicitly public page inaccessible to anonymous visitors; privacy copy must describe public visibility accurately.

**P1 remaining safety gap:** the standalone public-profile page renders user-written nickname/bio but has no report/block entry point. Existing social reports are room/history oriented. Keep public-profile discovery out of a public rollout until a report path and moderation handling for profile evidence are reviewable. No new reporting feature was added during this focused pass. Word filtering also cannot guarantee age-appropriate user content; no adversarial live-service moderation certification was performed.

The service requires an 18+ confirmation. This audit did not submit it or enter the gated service. Signed-in multiplayer flows, public-profile settings/account flows, and the legacy PostgreSQL service test remain unverified here.

## PostgreSQL verification

The legacy test is skipped by `describe.skipIf(!BIMASA_TEST_DATABASE_URL)`. This is an opt-in environment condition, not a failing assertion. It covers guest/profile/legacy Goygoy-card recovery and stale writers, not all new product state. No test database or production connection was used.

See [the secure disposable-database procedure](database.md#verify-on-a-disposable-database). Added `supabase/tests/quality-runtime.test.ts`: account-free synthetic recovery coverage for Parti jury/frozen rarity/deadline/pending seats, captions, Daily Seven, profile claims, rarity telemetry, push receipts and stale writers. It rejects non-loopback/non-test/populated targets and requires explicit disposable acknowledgement. Both PostgreSQL suites remain skipped without a test URL. Passing typecheck is not evidence of a successful database round trip. A disposable PostgreSQL run is a release blocker for a PostgreSQL deployment.

## Persistence architecture

The global promise queue and whole-runtime singleton snapshot remain unchanged. Commit-before-ack/broadcast and stale-writer rejection are valuable current guarantees. They also couple unrelated rooms to one serialization/write path. No new production throughput ceiling was inferred from code alone.

The [Persistence V2 proposal](PERSISTENCE_V2_PROPOSAL.md) specifies per-room transactions/revisions, owner epochs, idempotent receipts, deterministic recovery, deadlines, completion/statistics atomicity, outbox delivery, shadow migration, fencing, reverse export and rollback gates. It is not implemented and is not a prerequisite for retaining the current single-instance architecture.

## Source archive safety

The existing `/tmp/bimasa-product-update-final-source.tar.gz` passed the explicit member allowlist verifier: **1,458 source files**. It rejects traversal, symlinks, duplicates, private runtime directories, real `.env` files, keys, logs, archives, dependency/build/test-output folders and Apple metadata. A bounded content scan found zero high-confidence private-key/AWS/Supabase-secret/live-key patterns. This is evidence of those checks, not a universal secret-detection guarantee. `.env.example`, source tests and scripts are intentional source contents; private runtime data and generated audit screenshots are excluded.

A fresh post-audit source archive, `/tmp/bimasa-quality-audit-source.tar.gz`, contains 1,462 verified source files and passed the same member and bounded credential-pattern checks. Preserve private backups separately with access controls; never add them to the source archive.

## Actual test results

- Final combined focused run: **36 passed, 2 skipped** across nine passing and two skipped files.
- Focused moderation/Parti/caption/room/archive batch: **28 passed** across six files.
- Public-profile privacy/metadata, Daily Seven and rarity telemetry batch: **8 passed** across three files; legacy PostgreSQL integration **1 skipped**.
- New guarded PostgreSQL adapter suite: **1 skipped**, URL absent. No PostgreSQL success claimed.
- `npm run lint`, `npm run typecheck`, `npm run build`: passed. The added PostgreSQL test also passed focused ESLint/typecheck; the final daily clock change was rechecked by browser and final validation.
- Browser work used Playwright plus Chrome DevTools on isolated fixtures, not the historical service E2E suites. The historical full campaign was not repeated.

## Deployment and rollback sequence

1. Resolve public-profile reporting exposure or keep that surface unavailable; complete disposable PostgreSQL checks if using PostgreSQL, then permitted signed-in multiplayer/device-keyboard acceptance. Review café/open-ended catalog semantics and rarity coverage as explicit release decisions.
2. Produce one immutable frontend/server artifact, record its hash and supported rules, verify source-archive contents, and test backup restore in isolation. Preserve `SESSION_SECRET`; record current DB migration/snapshot format and active rule counts. Keep old hashed web assets available for already-open clients.
3. Quiesce admission and stop the old writer cleanly after pending persistence completes. Take an access-controlled consistent backup. Apply only reviewed required additive migrations; no V2 migration is part of this release. Start **one** new writer, never overlapping old/new instances against the singleton snapshot.
4. Check health/storage readiness, reconnect/recovery, action retry behavior, privacy projections and mode compatibility before reopening admission. Monitor queue wait/persist latency, storage failures, disconnects, jury/caption report volume and catalog rejection rates.
5. Prefer a forward fix or a compatibility rollback build that retains `kelime-2` and `goygoy-3` readers/engines while disabling new mode creation. The base commit understands Klasik and Goygoy cards; its old apply/project paths cannot faithfully resume active Parti/caption state. Do **not** point it at those active snapshots.
6. To revert to that older executable, stop new affected matches, let active affected matches drain, quiesce and save, verify no active `kelime-2` / `goygoy-3` or pending affected joins, and verify old-reader handling of all remaining snapshot collections on an isolated copy. Stop the current writer before switching. Retain a current backup and compatible recovery binary. Restoring a pre-release backup discards accepted post-release activity and requires an explicit incident decision; it is not routine rollback.
