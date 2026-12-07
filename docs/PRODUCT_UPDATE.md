# BiMasa product update — implementation report

Verified locally on 6 December 2026. No commit, push, deployment, production migration, secret rotation, paid service, or external promotion was performed.

Current checkpoint (**2026-12-07**): [release readiness](RELEASE_READINESS.md) supersedes this historical implementation report. Isolated PostgreSQL 17.12 verification passed twice. Use the [release manifest](RELEASE_MANIFEST.md) for production controls, `curated-1-*` compatibility and rollback constraints, and the [adult acceptance checklist](ACCEPTANCE_CHECKLIST.md) for remaining release gates. Historical browser/service runs below were not repeated in checkpoint preparation.

## 1. Executive summary

Implemented Kelime Parti and its card towers alongside unchanged Klasik rules, the authoritative Günün 7’si challenge, Goygoy readiness and caption writing, round-boundary late joining, opt-in public profiles, cosmetic achievements/titles, authenticated image revalidation, source archive tooling, and optional Web Push infrastructure. Existing React/Vite, Fastify, Socket.IO, private PostgreSQL snapshot storage, themes and languages remain in use.

## 2. Feature status

| Feature | Status | Verification or limit |
|---|---|---|
| Source archive safety and documentation consistency | Implemented and verified | Reproducible allowlisted archives; tracked-secret exclusion and symlink tests; local Markdown links checked |
| Durable action handling | Implemented and verified, architecture partially improved | Existing atomic batches retained; no speculative acknowledgment or broadcast; global persistence queue remains |
| Lobby invalidation and private image caching | Implemented and verified | Ordinary moves skip global lobby reconstruction; authenticated ETags/304 and bounded cache |
| Kelime Klasik, Parti, towers, jury, predictions | Implemented and verified | Engine, room, recovery and Chromium checks |
| Rarity classification | Implemented and verified locally | Explicit editorial overrides, common defaults, opportunity counters and smoothed live classification; no production sample or claimed popularity percentages |
| Question catalog improvements | Partially implemented | Validation retained/extended; reviewed rarity pools preferred; no exhaustive factual re-audit or wholesale catalog replacement |
| Günün 7’si | Implemented and verified | Seven authoritative attempts, Istanbul date boundary, frozen configuration, reconnect and PNG sharing |
| Goygoy pacing, winner presentation, caption mode | Implemented and verified | Human readiness, timeout fallback, anonymous voting, moderation, text-card export |
| Late joining | Implemented and verified | Goygoy and Parti; pending seats, next-round admission, zero starting points, privacy/capacity checks |
| Public profiles, preview metadata, badges/titles | Implemented and verified locally | Actual social-crawler fetches await hosted verification; previews currently use the BiMasa brand image |
| Web Push | Implemented but awaiting external verification | Policy, deduplication, expiry and transport tests pass; real delivery requires VAPID configuration and supported devices |
| Landing hierarchy and sharing | Implemented and verified | Goygoy/Kelime first; Okey/Renk retained; daily link; native/copy/download paths |
| Animated file/video export, new table decorations/card-back rewards | Not implemented | In-app Motion transitions and existing appearance options remain; no video export claim |

## 3. Kelime Savaşı

`kelime-1` snapshots and rules continue through the original Klasik engine, including normalization, aliases, lives, two-cycle schedule and 2–10-player support. Missing mode settings mean Klasik.

`kelime-2` Parti supports 3–10 players and bot practice. Five rounds use two cycles with 12/8-second authoritative turn deadlines. Default round lives are two; they reset each round. A skip loses a life; zero lives excludes that player for the round. Two exclusions, schedule exhaustion or answer-pool exhaustion ends the round. Exactly one survivor earns +50; multiple survivors do not receive a fabricated survivor award. Accumulated points survive round transitions. Equal final top scores produce a draw, including draw statistics instead of win achievements.

Rarity values are centralized: Sıradan 10, İyi 25, Nadir 50, Efsane 100. Twelve original catalog topics have explicit answer-level overrides; unreviewed answers default to common. Parti prefers reviewed pools when the selected difficulty/capacity permits it. These are editorial game classifications, not observed popularity. Human answer opportunities count only while an answer remains available; telemetry buffers in memory and flushes about every 30 seconds. Live tiers require at least 100 opportunities and smoothing. Explicit overrides take precedence. Match and daily configurations are frozen in their snapshots.

Card towers cap rendered cards at eight, preserve the score foundation on life loss, and show temporary stability separately. Motion transitions respect reduced motion. Tables were checked at 3/4/6/8/10 seats and 320/375/390/430/768/1280/1920px, including light/dark and reduced-motion states.

Jury review lasts five seconds, allows one review per submitter per round, and needs at least two independent humans plus a strict majority of a fixed electorate. Eliminated humans are preferred; other non-submitting humans provide the fallback. Bots never establish consensus. Rejected/timed-out review resumes the original answer deadline; it does not refresh the turn. Accepted text passes existing moderation, remains question-local, rejects duplicates, and earns at most Nadir. Votes remain private; only participation and the viewer’s own vote are projected. Eliminated players can make one private rarity prediction before the next reveal for a +5 correct-prediction bonus.

Günün 7’si freezes a deterministic seven-question definition per Europe/Istanbul date. Each question permits one official answer and 25 seconds. Refreshing retains the saved deadline/results. Wrong, skipped or expired answers consume that question. The server calculates scores, conceals future questions/pools, and saves results before exposing the next question. Sharing contains the actual tiers/score/date without answers or account IDs. Guest identity replacement is not a solved anti-Sybil mechanism.

## 4. Goygoy

Results have a five-second minimum and a 45-second default maximum. Connected human readiness advances a round; bots and disconnected/pending players cannot block it indefinitely. `GOYGOY_RESULTS_MS` and `GOYGOY_RESULTS_MIN_MS` configure these bounds. Winner/tie presentation and the existing table chat remain available.

Optional `goygoy-3` caption mode reuses situations, rooms, anonymous entries, favorite voting and result scoring. Captions are limited to 160 characters, moderated at the server boundary, and reportable with internal author attribution. Self-voting and repeat submissions are rejected. Existing card rules and legacy saved games retain their projections.

Masanın Anı supports copy/native sharing and a downloadable text-only PNG. Restricted or unverified meme imagery is not embedded in exports, and private asset URLs are not shared. The in-app reveal animates; no video or animated file exporter was added.

Late guests see a pending seat and authorized table information, then enter at the next round with zero points. Full rooms reject the join; bots are not silently evicted. Reconnect remains distinct from joining. Mixed-participation matches do not award full-match competitive statistics; a complete subsequent rematch becomes eligible again. Final rounds reject arrivals that cannot reach another round.

## 5. Social improvements

Public `/@username` profiles are off by default and require explicit publication. Canonical ASCII handles have length/format validation, reserved names, atomic uniqueness and retired-name tombstones. The public projection includes only selected public identity/interests/favorites and earned cosmetics; it excludes internal IDs, email, conversations and account activity. Signed-in blocking and suspensions are enforced. Unavailable/private profiles get generic server-rendered metadata. Anonymous visitors can see deliberately published profiles; blocking cannot identify an anonymous visitor.

Open Graph/X metadata is generated by Fastify from the built HTML, with escaped content and immediate revalidation after edits. The preview image is the existing BiMasa brand PNG, rather than an unverified dynamic avatar compositor. Public profiles offer copy/native sharing and text-card downloads.

Badges derive idempotently from verified historical match statistics: first match, first win, ten completed games, three Goygoy wins and three Kelime wins. Only earned badges can become cosmetic titles. Existing profile editing, avatar frames and friends-focused weekly ranking remain; no global leaderboard or gameplay advantage was introduced.

Web Push is explicitly opt-in, with follower/invitation/activity categories, quiet hours, disable/unsubscribe, bounded delivery concurrency, receipt deduplication, rate limits and 404/410 expiry removal. Existing follow/friend/block/moderation/activity permissions apply again at delivery. Push payloads contain no chat, names or private invitation credentials. Only recognized HTTPS push-provider endpoints are accepted. In-app notifications remain when push is unavailable. Permission is requested only from the settings button and is not repeatedly requested after denial. iOS installation requirements follow [WebKit’s Home Screen Web Push guidance](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/); browser subscription behavior follows [MDN’s PushManager documentation](https://developer.mozilla.org/en-US/docs/Web/API/PushManager/subscribe).

## 6. Performance

No authorized Render logs or production PostgreSQL measurements were available. The following are local loopback measurements using six synthetic players, two rooms and 60 actions per scenario, with explicit simulated database delay. Timing includes scheduling noise and variable durable-batch grouping; it is not a production capacity result or a claimed percentage improvement.

Comparable Klasik workload, original server versus updated server:

| Simulated DB delay | Original propagation p95 | Updated propagation p95 | Original lobby rebuilds | Updated lobby rebuilds |
|---|---:|---:|---:|---:|
| 0 ms | 3.194 ms | 3.827 ms | 36 | 0 |
| 25 ms | 31.355 ms | 31.444 ms | 30 | 0 |
| 80 ms | 163.745 ms | 89.250 ms | 36 | 0 |

The 80 ms tail varies with batch grouping: p99 remained approximately 167/166 ms. Removing tiny two-room lobby work does not eliminate database latency. Larger-room-count benefit needs workload-specific measurement.

Parti opponent-propagation measurement:

| Simulated DB delay | Persist p50 / p95 | Opponent propagation p50 / p95 / p99 | Serialize p50 / p95 | Broadcast p50 / p95 |
|---|---|---|---|---|
| 0 ms | 1.401 / 1.835 ms | 2.766 / 8.944 / 10.225 ms | .049 / .144 ms | .296 / 1.143 ms |
| 25 ms | 26.499 / 27.588 ms | 28.890 / 36.688 / 56.732 ms | .070 / .191 ms | .546 / 4.329 ms |
| 80 ms | 81.562 / 82.810 ms | 84.203 / 164.815 / 264.296 ms | .072 / .308 ms | .659 / 3.698 ms |

The global queue and whole-runtime snapshot remain the primary architectural limits. Per-room transactions/journaling require a separate migration with atomic social/result updates and revision ownership; they were not simulated by dropping persistence waits. Numeric production logs now include p99 and lobby timing. Use `BIMASA_PERF_LOG=true`, inspect `bimasa.performance.timingsMs` for `action.queue`, `engine`, `serialize`, `database`, `persist`, `lobby`, `broadcast`, and correlate client send/receive timestamps. `ack` measures acknowledgment emission cost, not end-to-end propagation.

Active images: 500 WebPs, 10,083,676 bytes total, 20,167 bytes average. Both public and restricted asset locations were measured. Restricted editorial IDs are not uniformly immutable content hashes, so responses use `private, no-cache, must-revalidate`, actual-content SHA-256 ETags and authorized 304s. The LRU is bounded to 64 images/4 MiB. Preloading is limited to authorized current hand/entries and avoids constrained connections.

Initial HTML-referenced JavaScript, gzip: 194,265 → 197,691 bytes (+3,426 bytes). Daily, public-profile, gameplay and Okey code remain split into separate chunks; no answer catalog ships to the browser. Measurements use the same installed toolchain. Reproduce current local measurements with `npm exec tsx -- scripts/benchmark-party.ts /tmp/bimasa-performance.json`; set `BIMASA_BENCH_MODE=classic` for the compatibility workload.

## 7. Security

No `.bimasa` runtime state, private environment files or key files are currently tracked, and the inspected Git history contains no commits for the sensitive paths checked. Local runtime state was not deleted or printed. This cannot establish what a previously shared archive contained. If that archive included a signing key or private user data, review recipients/access, rotate the affected signing credential through an authorized process, invalidate affected sessions and assess the disclosed data. No production rotation/history rewrite was attempted.

`archive:source` snapshots approved source roots and manifests, independently excludes secrets/artifacts even if tracked, rejects symlinks, normalizes archive metadata and verifies contents automatically. `archive:verify` rejects forbidden/duplicate/unsafe archive members. The previous claim about 252 deleted docs is not true of this checkout: all 252 tracked files under `docs/` are present. Valid README links were retained. Unavailable historical test-artifact links now remain as explicit historical path references. Forty-one Markdown documents pass local link verification.

Existing signed sessions, TLS validation, database permissions, rate limits, authoritative engines and durable acknowledgment ordering remain. New daily/profile HTTP readers also wait behind durable writes and fail closed on storage failure. Public game projections are tested for private hands, future questions, rarity maps, jury vote values and predictions. Image requests re-check session authorization after asynchronous reads, including before 304 responses.

Compatible dependency fixes, including the nested WebSocket override, leave `npm audit` at zero reported vulnerabilities at verification time. This is not a claim of an exhaustive independent security audit.

## 8. Design verification

Evidence is outside tracked source directories in `/tmp/bimasa-product-update/`. The local `index.html` gallery includes desktop/mobile Parti, rarity reveal, tower progression, ten-seat 320px/light-theme layouts, daily result, Goygoy winner and public profile. Exported daily/profile cards are retained there too. Screenshot captures wait for Motion reveals to settle. The existing green/ivory Manrope design system was preserved; generic esports palette suggestions were rejected as a poor product fit.

Installed Karpathy, UI/UX Pro Max, Apple Design, TypeScript and React guidance was applied selectively. Existing Graphify data was absent; targeted repository inspection was used. Focused external references included [Superpowers](https://github.com/obra/superpowers), [ECC](https://github.com/affaan-m/ECC), and [Jackbox’s anonymous-caption voting pattern](https://www.jackboxgames.com/games/quiplash); no proprietary content was imported.

## 9. Testing results

- `npm run lint`, `npm run typecheck`, `npm run check:docs`, `git diff --check`: passed.
- `npm test -- --reporter=dot`: 359 passed, one skipped. The skipped PostgreSQL integration check requires its external test database.
- Critical browser command: `npm exec playwright test -- tests/browser/goygoy.e2e.ts tests/browser/play.e2e.ts tests/browser/standard-okey.e2e.ts tests/browser/pwa.e2e.ts tests/browser/product-update.e2e.ts`: 17 passed at that checkpoint.
- Final Kelime/product command: `npm exec playwright test -- tests/browser/product-update.e2e.ts tests/browser/kelime.e2e.ts`: nine passed, including the added late-join/quorum fallback test. The final product-only rerun passed all six scenarios after the last durability/export changes. A timing-dependent light-theme/reduced-motion contrast failure was corrected by keeping gameplay text at full opacity.
- `npm run build`: passed. Source archive creation/content verification and deterministic fixture tests passed.
- Initial runs exposed sandbox loopback restrictions, a Web Push ESM import mismatch, outdated pacing expectations and browser-driver synchronization errors; these were corrected and the relevant checks rerun successfully. No failing final check is being represented as passed.

Real Web Push delivery, hosted social crawlers, actual mobile devices and production PostgreSQL performance were not verified. Responsive browser emulation does not replace device testing.

## 10. Deployment requirements

No SQL migration is required: new optional fields live in the existing private runtime snapshot. Preserve the current single-writer deployment, database role/TLS configuration and `SESSION_SECRET`. Verify new-field snapshot recovery against a staging PostgreSQL instance before release. Set `PUBLIC_ORIGIN` correctly so crawler URLs use the deployed HTTPS origin.

Web Push is disabled unless all of `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY` and `WEB_PUSH_SUBJECT` are configured. Create a VAPID pair manually in a private environment and copy it into server-side deployment secrets. Never expose the private key through `VITE_` variables. This optional procedure writes a new ignored, mode-0600 file and prints no key material; it has **not** been executed:

```sh
umask 077
node --input-type=module <<'JS'
import {generateVAPIDKeys} from 'web-push';
import {mkdirSync,writeFileSync} from 'node:fs';
mkdirSync('.bimasa',{recursive:true,mode:0o700});
const keys=generateVAPIDKeys();
writeFileSync('.bimasa/web-push.env',
  `WEB_PUSH_PUBLIC_KEY=${keys.publicKey}\nWEB_PUSH_PRIVATE_KEY=${keys.privateKey}\nWEB_PUSH_SUBJECT=mailto:REPLACE_WITH_OPERATOR_CONTACT\n`,
  {flag:'wx',mode:0o600});
JS
```

Use HTTPS, then test explicit opt-in, quiet hours, blocking, unsubscribe and expired subscriptions on supported installed/browser contexts. Existing in-app notifications work without VAPID keys.

Rollback must account for new active game versions: finish/drain `kelime-2` and `goygoy-3` matches before running old game code. Retain a secure pre-release snapshot and the upgraded snapshot. Do not silently restore an old snapshot over later accepted actions. An immediate rollback with active new-version matches needs maintenance/recovery handling or explicit approval of any data loss; it is not a blind binary downgrade.

## 11. Remaining work

Production/staging database and Render measurements; actual device push delivery and crawler previews; broader editorial rarity/factual calibration; production-quality abuse review of jury/caption submissions; per-room persistence migration if measured load warrants it; richer avatar-based preview compositions and optional animated sharing/reward types. Jury-reviewed answers are not automatically promoted into the global catalog.

## 12. Git status

The starting working tree was clean. There are 67 changed paths (38 modified and 29 new). Changes are local and uncommitted across server/engines/shared contracts, lazy frontend screens/styles, focused tests, dependency lockfile, archive/docs scripts and this report. Existing local runtime data remains ignored. No commit or push was made. Run `git status --short` for the exact current file list; screenshot and benchmark artifacts live outside the repository.
