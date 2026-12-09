# BiMasa V1 polish — 9 December 2026

Implemented locally; **release acceptance remains pending**. No commit, push, deployment, production-data change or feature-control change. The existing V1 feature set remains frozen.

## Gameplay and interface fixes

- **Teaching preference:** Okey used practice/beginner state and a separate guide-completion key; its turn and finish explanations ignored guide dismissal. A shared browser preference, `bimasa.teachingHints`, now controls optional Okey, Renk, Goygoy and Kelime teaching content. Legacy guide dismissal defaults it off. It survives refresh/remount; manually opened help, invalid-action notices, turns, deadlines and connection errors remain available. This is a browser-local preference, not a new server/account setting.
- **Parti availability:** staging’s public `/api/config` confirmed `features.kelimeParty:false` on 9 December. Production defaults are off. This is a release configuration restriction; no minimum-player or rule-version defect was found. Game setup now reads the server flag, explains the restriction and keeps Klasik available. No flag was enabled.
- **Goygoy final:** `scoreRound()` already produced both results, but `applyGoygoy()` immediately called `finish()`, switching to Aftergame. Completion is now recorded once while the authoritative results board stays visible. Voting completion, submitted memes, owners, votes and round winner appear first; the dedicated match-winner panel follows after six seconds. Continue/readiness opens after twelve seconds, with a 45-second fallback. Chat remains accessible. Ties, different round/match winners, skipped votes, disconnects, saved reveal recovery and reduced motion have focused coverage. Numeric scores animate; existing sound preferences remain authoritative.
- **Ready/cancel:** explicit desired-state commands cover lobbies, intermediate results, rematches and casual continuation. Repeated commands are idempotent; connected clients receive authoritative readiness. Players can cancel until the next phase commits. Started matches never roll back. Existing bots, serialized commits and timeout fallbacks are retained.
- **Goygoy editorial pass:** reviewed 60 active situations: all 50 friends prompts and the first 10 gaming prompts. Revised eight; preserved 52. New V5 IDs retain every previous wording for saved games. The active situation count remains 500. Inspected the meme catalog/index for reaction fit; no image catalog replacement or claim of objectively verified humor. Descriptions remain collapsed by default.
- **Kelime:** reviewed four representative pools and added five missing canonical answers with five contextual aliases: dondurma kaşığı, French press, akıllı tahta, golf arabası and elektrikli kaykay. An existing Airfryer→Fritöz family was preserved. Canonical duplicate detection, jury rules and 10/25/50/100 scoring remain intact. Buffered question-level unlisted/duplicate/jury counters provide review evidence without storing guesses or player IDs, broadcasting hidden pools or adding per-guess persistence. The existing table, turn queue, accepted-answer history and towers remain; optional explanatory noise follows the shared preference.
- **Profiles:** reused the existing authorized, on-demand projection and in-flight request deduplication. In-table previews show completed matches, wins, win rate, most-played game and four game rows. Unshared statistics stay private; missing outcomes are never fabricated. Existing reactions, friendship and safety actions remain. Desktop anchoring and mobile dismissal were retained and checked.
- **Mobile messages:** the visible action surface is now 24px inside a transparent 44px touch target, with lighter styling and closer placement. Incoming/outgoing messages, multiline text, timestamps, reply, reactions, Escape and focus restoration passed browser checks. Existing long-press/swipe handlers were preserved; native-device gesture acceptance remains separate.

## Discovery and response policies

Added seven Turkish, server-rendered information routes: `/oyunlar`, four game guides, `/nasil-oynanir`, and `/topluluk`. They contain visible rules/answers, semantic headings, crawlable links, canonical/OG/X metadata and matching WebPage structured data. The homepage receives server-rendered metadata and guide links. Unknown HTML routes return 404; `/index.html` redirects to `/`. Sitemap/robots cover eligible public routes; staging and private application/API routes receive indexing restrictions. Authentication remains independent of indexing.

No invented reviews, ratings, translated URLs or hreflang. No `llms.txt`, ARD manifest or WebMCP action surface was added: ordinary public content is sufficient for this scope. Consulted current [Google AI-search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide), the [llms.txt proposal](https://llmstxt.org/), [ARD’s stated purpose](https://developers.googleblog.com/en/announcing-the-agentic-resource-discovery-specification/) and [WebMCP documentation](https://developer.chrome.com/blog/webmcp-epp). No ranking/citation guarantees or paid APIs.

Staging already emitted CSP, frame denial and nosniff. Source now adds one-day HSTS without preload/subdomain expansion and COOP `same-origin-allow-popups` on secure deployments. Existing CSP, authentication, WebSockets and PostgreSQL TLS settings were retained. Trusted Types enforcement was deferred; hosted authentication compatibility still needs authorized acceptance.

## Performance measurements

Build sizes are decimal kB from the same workspace before edits and the final production build:

| Asset | Before gzip | After gzip |
|---|---:|---:|
| Main entry JavaScript | 130.21 kB | 129.26 kB |
| Initial CSS | 12.71 kB | 12.52 kB |

Account controls and the post-match survey now load on demand. Latin/Latin Extended Manrope subsets retain Turkish/Azerbaijani coverage. A loading-space reservation addresses the asynchronous lobby transition. Existing game lazy loading, content-hashed asset compression/caching, authorized image revalidation and bounded service-worker caching were retained. The reported unused JavaScript was not treated as wholly removable.

Comparable anonymous local fixtures used baseline HEAD source and the same installed dependencies. Three alternating cold-context samples per version/viewport, no CPU/network throttling, and a fixed 150ms presence response delay produced these medians:

| Metric | Desktop before → after | Mobile before → after |
|---|---:|---:|
| FCP / LCP | 216 → 184 ms | 172 → 220 ms |
| Observed CLS sum | 0.0120 → 0.0092 | 0 → 0 |
| Observed long-task excess | 0 → 0 ms | 0 → 0 ms |

Timings are mixed local results, not proof of a hosted speedup. Long-task excess is not Lighthouse TBT. Lighthouse **accessibility, best practices and SEO remained 100 before/after on desktop and mobile**; its available audit tool excludes Performance, so the supplied hosted Performance=100 was not re-scored or claimed as reverified. No field data was available.

The existing account-free transport benchmark used two concurrent rooms/six clients. With a simulated 5ms storage delay, queue p50/p95/p99 was **0.003/7.192/8.239 → 0.002/6.651/6.703ms**; opponent propagation was **8.040/15.035/15.035 → 7.455/14.470/14.470ms**. These small differences include fixture noise and randomly selected question sizes. Numeric `bimasa.performance` instrumentation was reviewed; these are fixture measurements, not hosted application/PostgreSQL capacity results. The global durable queue and whole-runtime snapshot remain scaling risks. Commit-before-ack/broadcast and persistence ordering were not changed; Persistence V2 was not implemented.

## Verification and remaining acceptance

- **110 focused unit/integration/transport tests passed across 19 files.** Includes authoritative readiness races, final reveal/recovery/ties, profile privacy/statistics, catalog normalization, release gates, metadata and secure headers.
- **Eight Playwright scenarios passed** against real components with account-free synthetic Rooms state, including Kelime accepted/duplicate answers and reduced-motion results.
- Lint, typecheck, production build and `git diff --check` passed. No database migration or repeat PostgreSQL audit was needed.
- Detailed evidence, screenshots and runner output remain local under `docs/v1-polish/`; these generated artifacts are excluded from the source checkpoint. The measurements above distinguish local, simulated and previously supplied hosted results.

Remaining release gates are the existing [acceptance checklist](ACCEPTANCE_CHECKLIST.md): authorized eligible testers must verify the gated hosted service/authentication and multiplayer recovery; native iOS/Android keyboard, gesture and manufacturer behavior; human pacing/content enjoyment; and moderation operations. Public rollout and restricted features remain on hold. Synthetic fixtures do not satisfy those gates.

## Playable preview and Git delivery

[Open the local synthetic preview](http://127.0.0.1:43210). It uses synthetic players, statistics and original reaction placeholders, with no application accounts, eligibility confirmations or private service images. Select a game/seat, **Final gösterimi**, **Hazırlık**, or **Parti erişimi** to inspect the corresponding states.

Restart: `node --import tsx tests/preview/server.ts`

Browser checks: `npm exec playwright -- test --config tests/preview/playwright.config.ts`

At implementation handoff, Git status showed 35 tracked files modified and 20 untracked files on `master`; nothing had been staged or committed at that point. The pre-existing untracked `tests/browser/table-ui-polish.e2e.ts` was preserved. Recommended commit message:

`fix(v1): polish gameplay readiness, results, profiles and discovery`
