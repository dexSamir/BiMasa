# BiMasa activation and retention upgrade

Historical report: local test artifacts referenced below were not retained. Their paths record the original verification locations; they are not current evidence.


30 November 2026

## Executive summary

**Hemen Oyna** takes an eligible guest directly from the homepage into matchmaking. When a search stays empty, BiMasa offers bot practice after 25 seconds. Players can keep looking while they practice and explicitly accept a fresh human match. The live lobby shows real public tables and uses the existing consent rules for spectating.

The upgrade builds on the existing UNO and Okey engines, private hand projections, chat-first Aftergame Lounge, local rack editor, reconnect grace period and durable command pipeline. Game actions still require successful persistence before acknowledgment. Socket sessions now carry a delivery sequence, and the client uses server deadlines for both turn and reconnect clocks.

Friend activity uses mutual opt-in and in-app delivery. Web Push and delivery while BiMasa is closed remain deferred. The release candidate needs hosted staging measurements and physical-device playtests before a public rollout.

## Before and after

| Area | Before | After |
| --- | --- | --- |
| Onboarding | Hero, game chooser, eligibility check, setup form and ready check | Hero starts a UNO duel search with standard scoring and a generated guest nickname. Valid returning sessions skip eligibility. Saved quick-match settings and advanced setup remain available. |
| Matchmaking | Separate waiting and practice flows | After 25 seconds, the player can keep waiting, practice alone, or opt into continued search. The server rechecks availability before replacing a practice session with a human table. |
| UNO | Playable cards and pending visuals were already projected. Illegal interactions had generic or silent feedback. | Card inspection stays available. Contextual explanations cover off-turn play, color choice, penalties, the just-drawn card rule and unmatched cards. Turn cues follow authoritative transitions. |
| Okey | Local arrangement, tap placement and rack dragging were already supported. | Automatic arrangement uses the existing combination solver. Practice adds numbered suggestions and a replayable guide. Draw and discard restrictions have contextual copy. |
| Reconnect | The server reserved seats and could pause the active player's clock. | Server-time sampling supports the countdown. The table explains the reservation and departure outcome. A compact transport indicator distinguishes slow round trips from disconnection. |
| Aftergame | Conversation, social controls, results and rematch were already integrated. | Players see rematch readiness during conversation. Guests get a secondary nickname action after their first completed match. |
| Invitations | Copyable links bound a code to a room ID. | WhatsApp and native share use the bound link. Copy and manual selection are available. In-app invitations also carry the room ID. |
| Live lobby | Presence counts and general play routes | Anonymous summaries show connected human counts, actual vacancies and status. Public waiting rooms have a direct join action. Eligible friends can spectate with unanimous table consent. |
| PWA and notifications | Direct-message alerts existed. No service worker or manifest. | Standalone manifest, branded icons, bounded static cache and an offline screen. Install is suggested after meaningful play. Mutual opt-in enables in-app friend search notices. |

### Activation steps

| Entry | To matchmaking before | To matchmaking after | To playable hand before | To playable hand after |
| --- | ---: | ---: | ---: | ---: |
| First-time eligible guest | 5 | 3 | 6 | 4 |
| Returning guest with a valid session | 3 | 1 | 4 | 2 |

The age checkbox and confirmation count separately. The playable-hand column includes the final ready action. These are actions per player. Waiting for compatible players or a cold host adds time.

## Feature verification

| Capability | Status | Evidence and limits |
| --- | --- | --- |
| Instant play, eligibility and guest identity | Implemented and verified | Independent Chromium guests reached a human UNO match. A returning guest skipped setup and eligibility. First-time identity and staging admission remain server-enforced. |
| Standard default, chat preferences and secondary setup | Implemented but partially verified | Chromium checked the standard default and returning entry. Browser-language variants and locale-specific pool sizes still need cohort testing. |
| 25-second practice, decline, continued search and cancellation | Implemented and verified | Browser clock advances the wait. Socket tests check cancellation with the practice hand intact, acceptance of a fresh human match, and offers when both players opted into practice search. |
| Fair human transition | Implemented and verified | Fresh human deals preserve ownership and scoring of the practice deal. Mid-deal substitution was deferred because the engines tie concealed state and recovery to fixed seats. |
| Live lobby join and spectator privacy | Implemented and verified | Public summaries omit rosters, credentials and private tables. Tests cover direct admission, unanimous spectate consent, stranger exclusion and revocation. |
| Turn highlight, sound, vibration and inactive title | Already present and improved | Existing original synthesized sound and highlight use a stable turn version. Chromium checks one cue, rehydration deduplication and title restoration. Physical haptics and browser audio policies remain device checks. |
| UNO legal-card cues and invalid actions | Already present and improved | Legal IDs still come from the engine projection. Browser tests cover selected off-turn cards, legal plays, delayed confirmation and rejection. |
| Okey draw and discard cues, touch and drag | Already present and improved | Touch and drag regressions cover placement, a pending draw and discard, rejection rollback and a facedown true joker. |
| Pending state, action duplication and stale delivery | Implemented and verified | IDs and action versions are enforced in integration tests. Browser fixtures exercise delay and rejection and replay an older projection twice after the authoritative move. |
| Turn ring, reconnect countdown and seat ownership | Already present and improved | Reconnect test coverage checks paused and resumed turns, authoritative grace deadlines and the recovered private hand. The final five seconds have a stronger ring. |
| Permanent departure | Already present and improved | An expired reservation ends the interrupted deal without a winner. Survivors can vote for a fresh deal with labeled bots or return to a waiting table. Tests cover membership and changed rosters. |
| Aftergame chat, per-player readiness and replay | Already present and improved | Four independent UNO guests finish, chat, form a friendship and replay in the same room. The Okey standard-match suite verifies a complete multiplayer match and next-game selection. |
| WhatsApp, native share, copy and deep links | Implemented but partially verified | Chromium decoded the WhatsApp message and used the validated room destination across onboarding and refresh. Native share sheets and an actual WhatsApp send remain physical checks. |
| Invitation expiry, capacity and staging admission | Already present and improved | Integration checks cover invalid, expired, closed and full rooms, staging admission and blocked players. |
| Okey arrangement and meld suggestions | Implemented and verified | Local rearrangement preserves tile IDs. Practice suggestions use the engine solver with the actual indicator, duplicate tiles and true or false jokers. |
| Okey interactive beginner guide | Implemented but partially verified | Narrow touch tests check display, skip and replay. The guide advances on matching draw/discard interactions. A moderated beginner playtest remains open. |
| PWA install, offline and update safety | Implemented but partially verified | Chromium verified manifest, worker control, static-only cache, offline navigation and retry. Standalone installs on real devices and an update across mixed deployed versions remain open. |
| In-app activity consent and opt-out | Implemented and verified | Integration tests exercise mutual consent, opt-out, deduplication, blocking and stranger exclusion. Notifications are ephemeral. |
| Web Push and VAPID | Deferred | The in-app path works within the existing runtime. Background delivery needs subscription lifecycle implementation and device/provider validation. |
| Responsiveness and accessibility | Already present and improved | Chromium covers the requested widths in both themes. Axe covers a 320px eligibility dialog and desktop light mode. Device and screen-reader checks remain open. |
| Product analytics | Implemented but partially verified | The bounded existing sink records search, practice, first observed match, rematch, share intent, friendship, install acceptance and opt-in. First observed match is per browser. Hosted volume and conversion remain unmeasured. |

## Performance and reliability

The benchmarks ran on this ARM64 Mac under Node.js 22.14.0 and local Chromium. The baseline came from commit **f13cb29** in an isolated archive. The onboarding probe used five independent two-guest runs per build at 390px with reduced motion, a warm local server and no injected network delay. It timed the first CTA through both rendered hands, including the automation clicks. The baseline's first run was the slowest. With five samples, p95 is the largest observation and does not characterize production tail latency.

The existing room-load probe ran for 12.14 seconds per build with 10 simultaneous UNO rooms and 40 WebSocket clients. It used a disposable JSON snapshot on a local filesystem. Neither benchmark used the hosted PostgreSQL instance.

| Local measure | Before p50 / p95 | After p50 / p95 | Samples before / after |
| --- | ---: | ---: | ---: |
| First CTA to both playable hands | 492.4 / 1,252.1 ms | 401.1 / 476.4 ms | 5 / 5 |
| Final ready clicks to both playable hands | 54.3 / 72.8 ms | 66.5 / 70.5 ms | 5 / 5 |
| Selection event to first rendered frame with selected state | — | 16.6 / 17.8 ms | — / 40 |
| Action to socket acknowledgment | 5.58 / 10.79 ms | 4.69 / 11.73 ms | 330 / 330 |
| Action to peer receiving the newer private projection | 5.46 / 10.74 ms | 4.56 / 11.69 ms | 330 / 330 |
| Local snapshot persistence | 1.89 / 4.07 ms | 1.62 / 3.89 ms | 298 / 286 |
| Server serialization wait | 0.03 / 3.95 ms | 0.03 / 4.47 ms | 325 / 313 |

The load probe recovered 20 of 20 reconnects in both runs and observed zero command errors. It did not time reconnects individually. Peak heap was 55.85 MiB before and 54.77 MiB after. Sampled session payload volume increased from 52,209 to 52,708 bytes per room per second, about 1%. These counts are uncompressed JSON payload sizes. Median acknowledgment and peer update improved in this run. Their p95 values rose by about 1 ms.

Cold initial JavaScript moved from one 487.44 kB entry to a 285.60 kB entry plus a separately cacheable 223.22 kB React runtime. The aggregate went from 157.06 to 162.86 kB gzip. The table chunk grew from 41.73 to 43.13 kB gzip. No package was added. Mobile hardware frame rate and hosted bundle transfer remain unmeasured.

**Simulated network.** Playwright holds commands at the WebSocket boundary, including a 360 ms UNO delay, and confirms pending cards or tiles appear while the server revision is unchanged. Rejections restore the local piece, and the accepted revision eventually replaces the pending display. Browser offline and reconnect paths were also exercised. These are scenarios with configured delays, not an estimate of internet latency.

**Hosted production.** No hosted database or Render latency was sampled. The Frankfurt migration, actual mobile RTT, cold starts, and peak-hour persistence still require controlled staging traces.

## Design and product assessment

Scores are engineering assessments based on the local tests and visual review. Each score is out of 100.

| Category | Score | Evidence and remaining weakness |
| --- | ---: | --- |
| Visual design | 86 | One prominent entrance, compact public lobby and preserved BiMasa material treatment. Matchmaking options still take space on short screens. |
| Mobile UX | 85 | Verified landing sizes, touch placement and narrow rack flows. Real device keyboards and gesture interaction remain open. |
| First-session activation | 91 | Two fewer interactions per player and lower measured local median. Live wait times and cold starts remain unknown. |
| Gameplay feel | 88 | Next-frame selection and visible pending/rollback states. The test covers mouse or synthetic touch, with real device haptics pending. |
| UNO correctness | 92 | Engine tests, private projections and a complete multiplayer playtest. Randomized runs still produce different paths through long matches. |
| Okey correctness | 90 | Standard four-player match, special tile tests and local rack identity checks. Beginner understanding and unusual physical gestures remain open. |
| Multiplayer reliability | 87 | Durable failure, stale writer, restored seats, duplicate commands and 20 of 20 load-probe recoveries. Hosted deployments and mobile transport remain unmeasured. |
| Social experience | 89 | Chat stays central, votes are visible, and friends and invites preserve privacy checks. A real cohort is needed to assess retention. |
| Retention features | 79 | Rejoins, invitations, install support and consented notices are usable locally. Closed-app delivery and real retention data are pending. |
| Accessibility | 84 | Automated accessibility checks, keyboard inspection and reduced-motion paths. VoiceOver, TalkBack and touch ergonomics still need review. |
| Performance | 85 | Local p50 improved and test load had no errors. p95 rose by about 1 ms and cold entry grew by 5.8 kB gzip. |
| Security | 90 | Verified runtime grants, snapshot revisions, beta boundaries, mutual consent, invite binding and static-only caching. Hosted TLS and moderation operations still require a staging review. |

## Testing and evidence

- **Type checking, lint and build.** Ran npm run typecheck, npm run lint and npm run build. The production build serves hashed JS/CSS with the manifest, icons and service worker.
- **Unit and integration.** Ran npm test. 167 tests passed. The PostgreSQL-specific case is skipped by default and passed in a separate run against disposable PostgreSQL 17.12. Applied both existing migrations locally, exercised restricted-role SQL assertions and verified restart recovery and stale writer rejection.
- **Browser tests.** Ran the full Chromium suite with BIMASA_LARGE_E2E=1 and one retry available. All 41 tests passed on their first attempt in the final run. Earlier runs exposed fixture timing and layout issues. Focused reruns checked the corrected desktop drag path, stale projection delivery, turn cues and the Okey draw-to-discard transition.
- **Regression coverage.** Added direct guest activation, saved game-only settings, practice search transitions, public lobby consent, friend activity, stale browser projection, contextual turn feedback, touch rack, invitation and PWA cache tests. The browser fixture assigns distinct synthetic visitor addresses. An integration test asserts the production guest limit and the original abuse controls remain active.
- **Dependency audit.** Ran npm audit --omit=dev. The registry audit reported zero vulnerabilities in the runtime dependency set.
- **Visual review.** Inspected captures of the 320px landing, 390px practice and Okey racks, and desktop aftergame. The practice guide sits below the Okey controls so it leaves the drag path clear.
- **Hosted and device limits.** The first local schema check used PostgreSQL 14 and failed on the existing security-invoker view option. PostgreSQL 17 passed. The loopback fixture used plain TCP and does not verify production TLS. Browser viewports and touch events are emulated.

### Artifacts

- Playwright HTML report (`test-results/activation-upgrade/final-report/index.html`) · Browser log (`test-results/activation-upgrade/final-browser.log`) · Production build log (`test-results/activation-upgrade/build.log`) · PostgreSQL check (`test-results/activation-upgrade/postgres.log`).
- Onboarding and selection measurements (`test-results/activation-upgrade/onboarding.jsonl`) · Baseline load statistics (`test-results/activation-upgrade/load-baseline.json`) · Upgrade load statistics (`test-results/activation-upgrade/load-upgrade.json`).
- 320px landing (`test-results/activation-upgrade/screenshots/landing-mobile-tr.png`) · Desktop landing (`test-results/activation-upgrade/screenshots/landing-desktop-tr.png`) · Practice search (`test-results/activation-upgrade/screenshots/practice-search-mobile.png`).
- Mobile Okey rack (`test-results/activation-upgrade/screenshots/okey-rack-mobile.png`) · Desktop Okey table (`test-results/activation-upgrade/screenshots/okey-standard-desktop.png`) · Desktop aftergame (`test-results/activation-upgrade/screenshots/aftergame-desktop.png`) · Mobile aftergame (`test-results/activation-upgrade/screenshots/aftergame-mobile.png`).

## Deployment and rollback

No new environment variables or SQL migrations are required. Use the existing Frankfurt Render service and Frankfurt Supabase database with the restricted runtime login, verified TLS, current CA and stable signing secret. The application uses the existing **PUBLIC_ORIGIN** or Render's **RENDER_EXTERNAL_URL** for invitations. Keep staging admission and moderation enabled.

1. Review the local changes and test evidence. Commit and push the reviewed changes through the release workflow.
2. On Render, confirm Frankfurt, the Free plan, manual deploy, the build command in render.yaml, the Node start command and the **/api/ready** health check.
3. From the service's Deploys page, select **Manual Deploy → Deploy a specific commit**, enter the reviewed SHA and deploy between playtest windows. Check readiness over HTTPS. [Render deploys](https://render.com/docs/deploys)
4. On private staging, check beta admission, two independent guests, seat recovery during a turn, invite redemption, chat and an installed app. Verify database TLS with the repository's existing read-only checker. Record cold starts and steady-state game latency separately. [Render Free behavior](https://render.com/docs/free)
5. Roll back by manually deploying the previous known-good commit. Keep the same database, CA and signing secret. No schema rollback is needed. The worker serves network HTML and immutable hashed assets. If retiring the worker, deploy a cleanup worker at the same path and let it activate after open play sessions end. [Service worker lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerGlobalScope/skipWaiting)

Use HTTPS for PWA installation. Chromium can offer installation after a completed match. On compatible Safari devices, install through Add to Home Screen. Turn on friend activity under **Arkadaşlar → Arkadaşlarla oyun etkinliği**. Each friend enables it independently. The in-app path requires no push keys or provider account.

### Physical-device checklist

- Check iPhone Safari and Android Chrome in portrait and landscape, including browser controls, page scroll, safe areas and the keyboard.
- Exercise tap placement, drag, cancellation, sort, joker display, drawing, discarding and finishing in Okey.
- Send an actual WhatsApp invite, join from another device and repeat with an existing session and a full or expired room.
- Check sound after a user gesture, enabled haptics, reduced motion and tab title changes.
- Switch between mobile data and Wi-Fi during a turn. Confirm seat and hand recovery, expired-seat messaging and continued conversation.
- Install and open standalone. Test offline and reconnected launch, then a service worker update while an existing game is open.
- Check dialog focus, rack controls and readiness with VoiceOver and TalkBack.

### Release verdict

| Audience | Assessment |
| --- | --- |
| Local development | Verified for local use. |
| Private staging | Ready for manual deployment and a hosted smoke test. |
| Invited multiplayer playtest | Ready after hosted smoke and device checks. |
| Public launch | Hold pending hosted cold-start, persistence and device results and operational moderation checks. |
| Organic social growth | Ready for a small invite cohort after staging checks. Measure activation, invite redemption and repeat play before broader promotion. |
