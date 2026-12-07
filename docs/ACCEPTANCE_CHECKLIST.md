# BiMasa acceptance checklist — 2026-12-07

**Pending. Only authorized, eligible adult testers may perform gated-service acceptance.** An operator must verify tester eligibility and approve an isolated non-production environment. No agent has entered the gated service, simulated eligibility, created a service account or seeded a service session in this checkpoint. Automated checks remain account-free.

Use [the release manifest](RELEASE_MANIFEST.md) and [current evidence](RELEASE_READINESS.md). Record build/commit ID, operator, tester sign-off, date, devices/OS/browser versions, feature flags, scenario, expected/actual result and sanitized evidence. Use synthetic identities/content and test-owned data; keep credentials, real messages and personal identifiers out of shared evidence. A checkbox is complete only with observed results and a named adult tester/owner.

## Session setup and release controls

- [ ] Operator confirms isolated target, restricted DB login, one writer, HTTPS, moderation coverage and rollback/restore plan. Production controls remain off.
- [ ] Verify all five effective flags are false initially. Enable only the surface under acceptance in this isolated environment; verify disabled creation/public exposure returns an understandable result.
- [ ] Confirm ordinary service eligibility/authentication operates for actual eligible testers without bypasses. The legacy gated PostgreSQL integration remains separately reserved for authorized eligible testing; do not rerun completed account-free PostgreSQL verification absent a relevant change.

## Real multiplayer and recovery

- [ ] Independent adult-operated devices complete a five-round Parti match at 3 players, then representative 6/10-seat sessions. Verify turn ownership, 12/8-second timers, lives, rarity scores, survivor bonus, predictions and ties.
- [ ] Exercise jury approval, rejection, split votes and timeout under real latency. Submitter cannot vote; two independent humans and strict majority are required; other votes/predictions remain private and deadlines do not refresh incorrectly.
- [ ] Reload/reconnect during an answer turn, partial jury vote, caption submission and results. Confirm last committed scores/state, action retry idempotency and timer preservation without double awards.
- [ ] Join mid-match: pending seat has no private hand/action access, joins next round with zero points, respects capacity/blocks and cannot join an unusable final round. A pending departure does not interrupt others.
- [ ] Complete caption rounds: anonymous voting before reveal, no self/repeat votes/submissions, readiness minimum and maximum timeout, disconnect fallback, rematch and chat.
- [ ] Smoke-test Klasik, Goygoy cards, Renk and Okey compatibility with normal adult participation. Verify room settings, reconnect and aftergame behavior.
- [ ] Complete Daily Seven with reload, timeout, wrong answer, skip and retry; confirm seven official attempts, stable deadlines, frozen rarity, Istanbul reset and spoiler-free share output.
- [ ] Operator disables new creation during an active isolated match/day. Existing actions, next rounds and reconnect continue; new matches/rematches/attempts are denied as intended.

## Native mobile devices

- [ ] Real iPhone/iPad Safari and Android Chrome, with device/OS versions recorded: open/dismiss virtual keyboard, rotate, background/resume, switch networks and reconnect. Desktop viewport emulation does not satisfy this item.
- [ ] At small screens and 3/10 seats, inspect input visibility, safe areas, timer/score/lives, capped towers, jury controls, chat scroll and touch targets with the keyboard open.
- [ ] Check reduced motion, light/dark themes, text scaling, VoiceOver/TalkBack labels/focus and screen-reader announcements; record observed accessibility defects.
- [ ] Observe cold/warm loading, sustained play, input responsiveness and animation on representative devices. Record latency/frame observations without treating local synthetic benchmarks as capacity certification.
- [ ] Verify native share/copy/download fallbacks omit answers, private URLs and internal IDs. Test public-profile crawler previews separately on an approved hosted test target if that surface will ship.

## Moderation operations and privacy

- [ ] Named adult operators exercise triage/review/admin permissions, assignment, evidence access, escalation, resolve, suspend/ban/restore and appeals/contact staffing using synthetic reports.
- [ ] Report a caption, an editorial image and a public profile. Caption/profile evidence targets the real author; editorial-image reports cannot sanction a synthetic author. A rematch report is not suppressed by earlier match IDs.
- [ ] Public profiles start private, require explicit publication and reserve handles. Anonymous report works without contact details; signed-in block confirmation works; error/retry feedback is accurate and acknowledgement follows storage.
- [ ] Verify authenticated block cleanup, suspension hiding, signed-out public visibility notice, immediate privacy/metadata revalidation and absence of internal IDs/private account fields.
- [ ] Check report deduplication/rate limits, restricted repeat-offender text handling, server-owned evidence and the documented 90-day retention workflow. Confirm operators can handle jury/caption abuse; quorum alone does not establish truthful answers.
- [ ] If testing storage failure/restart, use only operator-controlled disposable data. Confirm fail-closed health/read/write behavior and no acknowledgement of uncommitted activity.

## Human gameplay quality

- [ ] Groups play Easy/Medium/Hard without answer-pool knowledge; record discoverability, timer pressure, confusing rejects/aliases, perceived rarity, boredom and fairness.
- [ ] Review the café single coffee-family rule and contextual prompts; the 36 curated pools are the reviewed set, not a claim of 120 reviewed questions or exhaustive factual certification.
- [ ] Review caption moderation, collusion/jury misuse, late-join fairness, round pacing, readiness and repeat-play interest. Editorial rarity is not measured popularity.

## Optional push and exit decision

- [ ] If push will be enabled, test actual provider delivery only with test-owned subscriptions and operator-managed credentials: explicit opt-in/denial, quiet hours/time zone, category selection, block/suspension, deduplication, unsubscribe and expired endpoints. Check iOS installed-app context. Otherwise record **deferred; keep push off**.
- [ ] Record failures with severity/owner and retest affected behavior. Separate fixture evidence from real service/device evidence; do not mark unperformed checks passed.
- [ ] Operator reviews acceptance evidence, moderation staffing and rollback rehearsal before any rollout approval. Until then: **restricted acceptance candidate only; no public-release readiness claim**.
