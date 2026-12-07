# BiMasa release blocker resolution — 2026-12-06

**State: ready for restricted acceptance testing; not ready for public release.** New production surfaces default off. No commit, push, deployment, paid service, secret rotation, production connection or production data change occurred. Existing uncommitted work was preserved. [Prior audit](QUALITY_AUDIT.md) remains the historical baseline; this report records the follow-up implementation.

Release checkpoint preparation (**2026-12-07**): see the [release manifest](RELEASE_MANIFEST.md), [adult-tester acceptance checklist](ACCEPTANCE_CHECKLIST.md) and [final validation/manual commit record](RELEASE_CANDIDATE.md). The isolated PostgreSQL 17.12 checks passed twice; their evidence is reused without another database run. Production feature controls remain off by default, and public acceptance gates remain open.

## 1. Resolved blockers and implemented fixes

- **P1 public-profile moderation:** compact contextual actions reuse the existing report dialog and block confirmation. Anonymous visitors can report without providing contact information. Authenticated viewers can block by public handle. The server resolves the actual author, snapshots the displayed nickname/bio/interests, and rejects client-supplied target/evidence fields. Public responses contain no internal IDs.
- Reports reuse the existing moderation queue, evidence access controls, sanctions and 90-day retention. Same-reporter/same-content reports deduplicate for 24 hours. Server-side address request limits and persisted reporter daily limits apply; anonymous address identifiers are HMACs, not raw IP addresses. Visibility, session and suspension are rechecked inside the serialized write. A successful acknowledgement follows persistence; failures leave a retryable error. Block retries are idempotent and existing friendship/follow/chat cleanup is reused.
- Publication remains opt-in/private by default. Public pages explain that blocking cannot hide deliberately public content from signed-out visitors. The public surface can be disabled independently.
- **P2 catalog selection/rarity:** new Parti matches use only the reviewed versioned collection below. Original Klasik questions and active saved plans remain readable. Daily Seven uses its eligible subset; previously frozen definitions remain intact.
- **P2 release controls:** server-authoritative controls cover public-profile publication/display/actions, new Parti matches, new daily attempts, new caption matches and Web Push. Existing active games, round transitions, daily attempts and reconnect continue. Disabled daily UI now shows an unavailable message without an endless loading state.

## 2. Remaining release gates

| Gate | Current status |
| --- | --- |
| PostgreSQL committed recovery / RLS policy verification | **Passed 2026-12-07** on isolated Homebrew PostgreSQL 17.12 with the restricted runtime login. [Verification report](POSTGRESQL_VERIFICATION.md). Legacy gated-service integration remains separate. |
| Authorized eligible-tester acceptance of the gated application | **Not performed.** No age confirmation, account creation or service-session seeding was used. |
| Native mobile keyboard, touch, viewport and device performance | **Not performed.** Desktop browser emulation does not satisfy this gate. |
| Human difficulty, answer discoverability, pacing and moderation operations | **Acceptance required.** Deterministic policies and component fixtures do not establish enjoyment or live abuse resistance. |
| Web Push delivery | **Optional and disabled by default; actual provider delivery unverified.** |

The P1 profile implementation is fixed and locally tested. Its real authenticated service acceptance remains part of the eligible-tester gate. Do not enable a public rollout solely because the code and isolated fixtures pass.

## 3. Catalog counts and rarity

The audit script reverified the original figures before reporting the new selection. “Resolver” totals include preserved versions; they are not counts of newly invented topics.

| Catalog | Questions | Canonical answer records | Common | İyi / Nadir / Efsane |
| --- | ---: | ---: | ---: | ---: |
| Original stored catalog | 563 | 19,858 | 19,795 | 25 / 25 / 13 |
| Original active Klasik selection | 538 | 18,048 | 17,985 | 25 / 25 / 13 |
| New curated Parti revisions | **36** | **1,852** | **1,672** | **72 / 72 / 36** |
| Compatibility resolver, including both versions | 599 | 21,710 | 21,467 | 97 / 97 / 49 |

Reviewed Parti difficulty: **12 Easy, 12 Medium, 12 Hard**. The requested 120 is a future quality target; it was not filled with unreviewed material. These 36 revise existing topics, each with a contextual rarity rationale and all four tiers. The 180 non-common classifications are editorial recall judgments, not measured popularity. Scoring stays 10/25/50/100. Opportunity counters, smoothing, live classifications and frozen match tiers remain in place.

Original aliases: 3,432 stored / 3,081 active; 76 redundant normalized variants stored (71 active); zero detected conflicting mappings. Curated aliases: **135, zero normalized redundancies, zero conflicting mappings**. Legacy variants were preserved for compatibility rather than mechanically deleted. All 36 curated pools satisfy the existing capacity filter at 3, 6 and 10 players. This does not prove timed human discoverability.

## 4. Semantic and factual corrections

- In the new café revision, **Kahve and the eight named coffee variants are one canonical answer family**. Submitting “Kahve” then “Espresso” is a duplicate, rather than two scores or an ambiguous alias mapping. The prompt states this rule. Original Klasik IDs/wording remain untouched, including legacy strict validation.
- Open-ended introductory-message phrase lists are absent from new Parti/Daily selection. They were not padded with invented phrasings. Legacy saved/Klasik catalog behavior remains compatible.
- The Bond revision explicitly asks for the **25 EON films from Dr. No through No Time to Die (1962–2021)**. The release boundary was checked against [the rights holder’s list](https://www.aboutamazon.com/news/entertainment/james-bond-movies-watch-prime-video). It is excluded from Daily Seven.
- Reviewed object-family corrections merge Bank/Bench, Makyaj masası/Tuvalet masası, Paten/Rollerblade and selected collector subtypes. Electrical-device wording explicitly distinguishes electric toothbrush/stove/digital scale; garden wording includes equipment/materials; sports balls/rackets require the sport name; outerwear wording excludes underwear. Food exclusions and ambiguous broad entries were removed where the revised prompt requires concrete equipment.
- Four bounded factual pools, **119 canonical answers**, were checked against primary lists: [Istanbul districts](https://istanbulism.saglik.gov.tr/TR,54015/ilce-saglik-mudurlukleri.html), [Izmir districts](https://www.izmir.bel.tr/tr/buyuksehirsinirharitasi/125/212), [Ankara districts](https://ankara.ktb.gov.tr/TR-152322/ilceler.html), and the Bond list above. The other pools are original everyday editorial curation, not an independent certification of every possible real-world answer.

## 5. Daily Seven

New definitions select seven questions from **23 reviewed eligible pools**, using concrete nouns/names rather than social phrases requiring jury interpretation. Every eligible pool has four editorial rarity tiers. Istanbul reset time, frozen definitions, server scoring/index checks/deadlines, retry limits and spoiler-free sharing remain unchanged. Resolver coverage keeps already-frozen legacy days playable. Browser completion scored **270 points** across all seven current questions; the test driver deliberately exercised all four tiers. No future questions or answer pools were added to the client API.

## 6. Representative balance and complete matches

`scripts/audit-kelime-quality.ts` ran **360 complete seeded engine matches / 22,800 accepted actions**: all three difficulties, 3/6/10 players, and uniform-choice versus tier-seeking policies. No invalid transition, insufficient selected pool or scoring failure occurred.

| Three-player policy | Easy mean points | Medium mean points | Hard mean points |
| --- | ---: | ---: | ---: |
| Uniform available canonical choice | 133.6 | 130.3 | 140.4 |
| Tier-seeking, full catalog knowledge | 433.3 | 433.3 | 433.3 |

Tier-seeking seat win counts were 6/7/7 over 20 seeded starts per difficulty. These are synthetic policies with equal recall and no timeouts, not player-popularity estimates or evidence that human difficulty is balanced. Existing room tests cover survivor bonuses, skips, voting and timeout paths. Human word recall and pacing still need acceptance.

## 7. Multiplayer and browser results

The account-free Socket.IO fixture uses multiple independent clients and the actual Rooms/game drivers, with a separate test-only transport/queue. It completed five-round Parti and three-round caption matches; checked duplicate action IDs, jury timeout/deadline preservation, reconnect, pending admission, caption moderation, readiness minimum, chat and final committed fixture snapshots. This is real loopback networking, **not the application’s gated authentication/transport stack**. Its queue implementation cannot certify production commit/broadcast behavior; the application’s existing queue remains unchanged.

Playwright exercised actual components and isolated profile action handlers: anonymous reporting, absence of anonymous block controls, displayed evidence notice, successful report, simulated storage-error/retry, synthetic-viewer block confirmation, and blocked versus anonymous visibility. It also completed a curated five-round Parti match including legendary/uncommon/rare answers and two-voter jury approval; Daily Seven completed all seven questions. Chrome DevTools checked 390px profile layout, no horizontal overflow, no internal ID in the public response, and a **44×44px** menu target.

[Desktop/mobile evidence gallery](/tmp/bimasa-release-resolution/index.html). The 10-seat mobile render used synthetic 450–900 scores to inspect capped towers. Scores, lives, latest rarity stamp and round indicators remained visible without observed overlap. Existing Motion/reduced-motion behavior was retained; no tower redesign was justified. The synthetic-viewer UI does not prove real authentication, and viewport emulation does not prove native keyboard/device behavior.

## 8. PostgreSQL status

Follow-up on **2026-12-07** found installed Homebrew PostgreSQL server tools; Docker is unnecessary. A fresh temporary PostgreSQL **17.12** cluster bound only to `127.0.0.1` passed all three migrations in filename order, `supabase/tests/private_runtime_snapshot.sql`, and the real account-free `supabase/tests/quality-runtime.test.ts` (**1 passed, 0 skipped**) using `bimasa_quality_app`, a restricted member of `bimasa_runtime`.

Full committed snapshot recovery covered Parti with a partial jury vote, frozen rarity, deadlines and pending joins, caption state, Daily Seven attempts, public-profile claims, rarity telemetry and push receipts. Direct SQL checks verified eight normalized profiles and restricted login permissions; stale writers were rejected. No production URL, account service, Supabase connection or production data was used. The disposable instance was stopped and its directory/synthetic data removed; its port was confirmed closed. See the [sanitized verification report](POSTGRESQL_VERIFICATION.md) and [guarded procedure](database.md#verify-on-a-disposable-database).

The PostgreSQL adapter/security verification gap is closed for this tested version. The legacy account-service test remains for authorized eligible testers separately. Public release stays on hold pending the other acceptance gates above; release controls stay off.

## 9. Performance and persistence

The production global queue, commit-before-ack/broadcast order, singleton stale-writer protection and storage formats remain intact. [Persistence V2](PERSISTENCE_V2_PROPOSAL.md) was not modified or implemented.

Repeatable local script: `node --import tsx scripts/benchmark-isolated-network.ts /tmp/bimasa-network.json`. Six synthetic clients / two rooms; 60 measured commands per case, 52 observed move deliveries. Values below are p50 / p95 / p99 in milliseconds:

| Measurement | No simulated storage delay | 5ms simulated storage delay |
| --- | --- | --- |
| Fixture queue wait | .001 / .001 / .001 | .001 / 6.131 / 6.742 |
| Fixture JSON/persist work | .224 / .259 / .319 | 5.838 / 6.180 / 6.249 |
| Opponent delivery | 1.462 / 2.745 / 5.523 | 7.496 / 13.244 / 13.802 |
| Actual atomic file-adapter save, 25 samples | .340 / .620 / .822 | .395 / .593 / .652 |

Snapshot p50/p99: 37,053/39,392 bytes (zero-delay case), 33,337/35,779 bytes (delayed case). Raw event-loop histogram p99: 11.84ms / 11.04ms at **10ms sampling resolution**; these are not extra-delay or input-latency figures. Synthetic atomic-file reloads recovered the same room IDs in both cases; temporary state was removed. This is logical reload verification, not a crash/power-loss test. The transport/queue and delay are fixture measurements, while file-adapter saves use actual local disk. None are PostgreSQL, production server latency, device measurements or a production capacity claim.

## 10. Focused verification

The **2026-12-06** combined run had **53 tests passed, 2 PostgreSQL tests skipped** across 13 passing and two skipped files. The **2026-12-07** isolated follow-up separately passed the account-free PostgreSQL adapter test and SQL security suite (section 8); the legacy gated-service test remains unrun. Final lint, TypeScript checking, production build, local documentation links and `git diff --check` passed in the earlier pass. The full historical account/browser campaign was not repeated. Local browser evidence and raw metrics live outside the source tree under `/tmp/bimasa-release-resolution`. The fresh `/tmp/bimasa-release-resolution-source.tar.gz` contains **1,474 allowlisted source files**; member exclusions and a bounded high-confidence credential-pattern scan passed. No private runtime paths, credentials, dependency/build outputs, test results or screenshots were found by these checks. This is not a universal secret-detection guarantee.

## 11. Release controls and rollback

Environment controls: `BIMASA_FEATURE_PUBLIC_PROFILES`, `BIMASA_FEATURE_KELIME_PARTY`, `BIMASA_FEATURE_DAILY_KELIME`, `BIMASA_FEATURE_GOYGOY_WRITING`, `BIMASA_FEATURE_WEB_PUSH`; values must be `true` or `false`. Production entrypoint and secure server-factory defaults are **all false**; local development defaults true unless explicitly configured. `.env.example` opts them off. Effective controls are exposed by `/api/config`; clients cannot override them. Publication/display/report actions share the public-profile gate. Push cannot prepare/deliver without its enabled configuration.

Keep controls off until their acceptance gates pass. For a restricted acceptance run, an operator may enable only the surface being tested, with eligible testers and isolated data. Keep one active writer, preserve `SESSION_SECRET`, retain current web assets and a compatible recovery binary, and rehearse backup restore before release. Enable public features only after PostgreSQL (if used), moderation operations and real-device/service acceptance pass.

For rollback, disable new creation first; let active matches drain or retain engines/resolvers for `kelime-2`, `goygoy-3` **and `curated-1-*` content IDs**. The immediately preceding build knows legacy Parti/caption rules but not the new curated IDs; it cannot read new curated match/day definitions. Do not revert to it with those saved states. It also predates the new release controls/profile actions: setting the new environment flags on that older executable will not disable its public profiles. A compatibility rollback must retain the moderation controls or explicitly gate that surface off. Keep the new resolver in a compatibility rollback build, or drain matches **and preserve the current day’s daily resolver until its Istanbul reset** before reverting. Do not erase new state or reset attempts as a rollback shortcut. Stop the current writer before switching; never overlap writers. Restoring an older backup loses accepted activity and is an incident decision, not routine rollback.

## 12. Changed files and Git status

No commit was created. Initial dirty state had 76 status entries; final state has 90 status entries (including the preserved prior work); a saved initial patch and untracked hashes are in `/tmp/bimasa-release-resolution`. No pre-existing untracked file was removed. The original Klasik catalog and Persistence V2 proposal remain unchanged.

This pass adds profile-action/release-control modules, `PublicProfileMenu`, curated definitions/tests, isolated networking tests/helper, catalog audit and isolated benchmark scripts, and this report. It updates their server/UI wiring, mode checks, daily/telemetry resolvers, focused tests, `.env.example` and database status documentation. This pass changed 13 tracked files and 13 pre-existing untracked files, and added 12 files. [Exact task delta](/tmp/bimasa-release-resolution/changed-files.json) and [full Git status](/tmp/bimasa-release-resolution/final-status.txt) are saved in the evidence directory. Existing unrelated dirty files were retained.

## 13. Independent review

Matt Pocock two-axis review used fresh read-only reviewers; neither entered the gated service.

## Standards

Zero confirmed findings in the reviewed additions. Server-owned evidence/targets, private IDs, serialized persistence, duplicate/rate controls and existing moderation cleanup were checked. The reviewer ran six focused standalone/pure tests successfully.

## Spec

Zero confirmed findings in the reviewed additions. Saved content compatibility, curated selection and the explicitly permitted lower verified quantity were checked. Seven focused pure tests passed. Structural checks do not establish human balance or real-service acceptance.

Review findings: Standards 0 (no worst finding); Spec 0 (no worst finding). The isolated PostgreSQL adapter/security gate subsequently passed twice; remaining device, eligible-tester, gameplay and moderation acceptance gates are not waived.
