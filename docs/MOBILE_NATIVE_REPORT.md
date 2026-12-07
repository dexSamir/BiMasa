# BiMasa mobile gameplay and activation engineering report

Historical report: local test artifacts referenced below were not retained. Their paths record the original verification locations; they are not current evidence.


Scope covers Sections 1–21 of the mobile-native specification. The starting point was the local Section 22 implementation and its 167 unit and integration passes and 46 Chromium passes. The compact gameplay header, footer behavior, Okey rack and original screenshot gallery remain the baseline.

## Executive summary

An active match now owns a recoverable `/masa` URL. Screen wake lock follows the document and match lifecycle and has a saved preference. Internal Back and the table leave control share an explicit confirmation. Browser closing and refresh still rely on the platform prompt where available and on the existing reconnect grace period.

UNO and Okey use the original board handlers for thumb-accessible actions. A direct challenge binds a link to the existing private room, checks eligibility, and assigns a seat inside the durable server command queue. Beginner tables use the existing matcher and an opt-in timing preference. Every player gets 30 additional seconds on ordinary turns, with an explicit standard-speed fallback after 25 seconds. Okey challenges keep the four-seat rules. Two friends can wait for two more people or explicitly fill the open seats with labeled bots.

The homepage demonstrates UNO and Okey with a five-second CSS sequence. Actual live tables still use the existing consent-based spectator view. Matchmaking and onboarding can overlap loading of the table shell and selected board. The PWA keeps network-first navigation and adds iOS guidance, safer standalone insets and an offline fallback for the table route.

## Feature verification

| Scope | Status | Evidence and limits |
| --- | --- | --- |
| 1–4. Audit, engineering and infrastructure | Completed | Reviewed the Section 22 working tree, previous activation work, architecture, deployment, match membership, invite and PWA contracts. Preserved the single writer, existing Frankfurt topology and restricted persistence. |
| 5. Wake lock | Completed in Chromium API tests. Physical verification pending | Tests exercise supported, unsupported and denied requests, visibility recovery, preference changes, release on leave, and a second table. Application code also releases on match completion and page hide. Low-power and operating-system policies still require device checks. |
| 6. Exit and recovery | Completed in Chromium | Back opens the table-specific dialog, cancel keeps the same room, deliberate leave follows the existing server abandonment policy, and a fresh connection recovers the reserved seat and same hidden hand. Actual swipe-back, closing, browser prompts and pull-to-refresh suppression remain platform-dependent. |
| 7. Landscape layout and orientation | Already present and improved | Section 22's two-column layout and chat drawer remain. Verified selection, room/version and chat draft across rotation. Refined the drawer to stay in the table column and keep the composer above the simulated keyboard. |
| 8. Thumb reach | Implemented and partially verified | Added rack-adjacent draw and take controls, tile deselection, larger action targets and a safe-area-aware color chooser. The main controls, stock drag handles and existing action handlers remain operational. Physical thumb reach and edge gestures still need playtesting. |
| 9. PWA | Implemented and partially verified | Simulated Safari and Chromium installation paths, install dismissal, standalone detection, deep-link/offline reopening and cache inspection. Also verified emulated safe-area insets. Verify actual installation, OS link capture and an update across two deployed versions on devices. |
| 10. Direct challenges | Completed for server and browser flow. Native sharing partially verified | An eligible guest retained the link through refresh and age confirmation, accepted without a code field, and both users entered the match. Integration verifies final-seat contention, duplicate redemption, unavailable/expired challenges, blocking, offline host and minimal preview output. WhatsApp and X URLs are generated and native share uses capability detection. Sending through real device share sheets remains open. |
| 11. Gameplay preview | Completed | Verified separate UNO and Okey demos, reduced motion, user pause and offscreen pause. The demo makes no network request. Existing consented spectator controls remain separate from the demonstration. |
| 12. Loading and preloading | Implemented and partially verified | Verified selected-only intent imports, deduplicated module requests, stale-chunk recovery and table restoration through an explicit reload. Production asset and local timings follow below. Actual Render cold starts and device parsing were outside the local test environment. |
| 13. Beginner gameplay | Completed for timing and admission. Guided-play effectiveness partially verified | Beginner and standard preferences stay separate in the same matcher. Both human players see the same extended deadline. The server rejects an early speed change and accepts an explicit fallback after waiting. Okey reuses the optional guide and meld suggestions. UNO reuses legal-card cues with a contextual next-action tip. |
| 14–15. Visual and responsive | Completed for emulated sizes. Physical review pending | The matrix covers all 11 requested phone formats, tablet and desktop. Turkish and English retain the four Section 22 layouts. Checked a simulated keyboard, notches and the rendered desktop and mobile flows. |
| 16–19. Reliability and end-to-end | Completed locally. Hosted verification pending | The regression suite includes complete multiplayer UNO and standard Okey games, Aftergame and rematch, challenge redemption, delayed and rejected actions, reconnect, stale revisions, moderation, and consented spectator privacy. The local persistence suites cover durable restart and stale writers. |
| Optional live hero stream | Deferred | The home lobby already exposes real consented spectator entry. A second automatically connected feed would add traffic and surface area to the zero-cost host without being needed to explain gameplay. |
| Real-device and hosted release evidence | Blocked in this local pass | Physical iOS/Android and a hosted staged version were unavailable in the verification environment. Production services and data were outside the authorized execution scope. |

The modern browser can revoke a screen wake lock at any point. The client reacquires on the next qualifying visibility transition. Native unload prompts may be skipped by mobile operating systems. The server's 60-second default seat reservation remains the recovery path in those cases. [Screen Wake Lock API](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API) · [React Router navigation blocking](https://api.reactrouter.com/v7/functions/react-router.useBlocker.html)

## Engineering assessment

These scores are engineering assessments on a 100-point scale, based on local tests and visual inspection.

| Category | Score | Evidence and remaining work |
| --- | ---: | --- |
| Portrait gameplay | 91 | Six phone sizes retain table and rack access, including 320 × 568. Validate real browser bars and device text scale. |
| Landscape gameplay | 92 | Five phone sizes retain both surfaces. Rotation preserves state and drafts. System gestures still need a hardware check. |
| One-handed usability | 84 | Main moves are reachable near the rack. A physical hand-reach study and left/right use still need review. |
| Touch interaction quality | 86 | Original drag, tap-to-place, cancellation and move rejection stay covered. Individual Okey cells are narrower than 44 CSS px to keep all 32 visible. |
| Accidental interruption resilience | 91 | Router confirmation, native fallback and server-reserved seats cover distinct failure modes. OS process termination cannot be prevented. |
| PWA experience | 82 | Install guidance, offline navigation and insets pass emulation. Real install, launch modes and cross-version update behavior need devices. |
| Visual polish | 89 | Compact HUD, consistent theme and motion controls, with both game previews and narrow-hand corrections verified. |
| Beginner accessibility | 86 | Shared timing, explicit fallback and existing move guidance. No moderated study yet. |
| Challenge and invitation experience | 91 | Bound links, minimal preview, guided onboarding and concurrency verification. Real external sharing and redemption rates require an invite cohort. |
| Loading experience | 81 | Earlier selected module load and explicit recovery. Local and throttled measurements vary by game and cache state. |
| Gameplay responsiveness | 89 | Board actions reuse the existing local selection and durable acknowledgment paths. Delayed/rejected-action tests passed locally. |
| Multiplayer reliability | 94 | Full multiplayer games, protected private projections, local restart, restricted PostgreSQL and stale-writer checks. Hosted latency and transport reconnection need staging. |

## Performance

The production benchmark used Node.js 22.14.0 and headless Chromium 159.0.8154.6 on the local ARM64 Mac. Both builds used the same loopback application server and synthetic guests. The baseline was built from the Section 22 working tree before Sections 1–21 edits. Each cell represents four independent matches per build, eight browser observations for UNO or 16 for Okey. The 390 × 844 runs used reduced motion. A warm run primed the observed first-party JS/CSS URLs before the application navigation. The service worker was disabled to measure the browser HTTP cache.

The local profile had no artificial network shaping. The simulated mobile profile used Chrome DevTools Protocol with 85 ms latency, 200 kB/s down and 90 kB/s up. The table-ready mark is the first rendered real waiting, ready or active table. First interaction is the first rendered frame with the private hand or rack after readiness. Both include peer matchmaking and automation interactions. This is a small local sample, with other verification tasks on the host. Tail values are descriptive only.

| Profile and game | Cache | Browser observations per build | Table ready before → after p50 / p95, ms | Interactive before → after p50 / p95, ms |
| --- | --- | ---: | ---: | ---: |
| Loopback · UNO | cold | 8 | 421 / 897 → 408 / 458 | 1248 / 1915 → 594 / 657 |
| Loopback · UNO | warm | 8 | 420 / 490 → 382 / 391 | 781 / 1768 → 744 / 953 |
| Loopback · Okey | cold | 16 | 598 / 2215 → 350 / 472 | 934 / 3635 → 660 / 1171 |
| Loopback · Okey | warm | 16 | 320 / 544 → 342 / 428 | 653 / 1235 → 592 / 1013 |
| Simulated mobile · UNO | cold | 8 | 762 / 951 → 827 / 1115 | 1206 / 1391 → 1518 / 1721 |
| Simulated mobile · UNO | warm | 8 | 422 / 639 → 445 / 514 | 886 / 1021 → 728 / 1131 |
| Simulated mobile · Okey | cold | 16 | 752 / 911 → 784 / 2171 | 1200 / 1522 → 1187 / 2605 |
| Simulated mobile · Okey | warm | 16 | 350 / 562 → 358 / 495 | 686 / 1090 → 702 / 924 |

| Production JavaScript | Section 22 raw / gzip kB | Final raw / gzip kB |
| --- | ---: | ---: |
| Initial entry plus runtime | 510.3 / 162.8 | 545.6 / 173.3 |
| Table chunk | 138.1 / 43.3 | 57.4 / 17.7 |
| UNO board chunk | Included in Table | 9.9 / 3.8 |
| Okey board chunk | Included in Table | 26.6 / 9.8 |
| Drag-and-drop runtime | Included in Table | 43.2 / 14.3 |
| Deferred socket client | Included in entry | 41.8 / 13.1 |

The chunk rows show named files. A route also retrieves its shared conversation, profile, and other dependencies. No complete game board appears in the initial static imports.

- **UNO, cold simulated mobile.** Median table JS request started 170 → 2 ms after the quick-play click. Median homepage first contentful paint was 1178 → 1314 ms.
- **Okey, cold simulated mobile.** Median table JS request started 147 → 2 ms after the quick-play click. Median homepage first contentful paint was 1176 → 1348 ms.

**What improved and what regressed.** The selected table download began 145–168 ms earlier under mobile shaping. Loopback interactive medians improved in all four cells. Under mobile shaping, warm UNO improved by 158 ms. Cold UNO was 312 ms slower, and cold Okey was 13 ms faster at the median with a wider tail. The initial gzip JS budget rose by 10.5 kB and cold first paint rose by 136–172 ms in the shaped runs. A separate cold UNO recheck ran after the regression suite, with four matches and eight observations per build under the same network profile. Median table readiness was 859 → 869 ms, first interactive was 1416 → 1427 ms, and homepage first paint was 1102 → 1188 ms. The isolated run still showed a cold UNO slowdown at the median, with a smaller difference. These results support earlier asset loading and leave end-to-end cold performance open for staged and physical-device validation. Isolated cold UNO probe (`test-results/mobile-native/benchmark-cold-uno-recheck.jsonl`)

The landing preview animates transforms and opacity in CSS, pauses outside the viewport or in a hidden document, and renders a static state with reduced motion. There is no per-frame React update or preview traffic. No hand or rack operation introduced a database write. Orientation and screen wake changes are browser-local.

The primary remaining bottlenecks are the first request to a sleeping host, the socket and peer-readiness steps, and deployed mobile transfer and parse costs. The benchmark does not measure Frankfurt database latency, shipping-device responsiveness, production queue wait, or a real Render cold start.

## Testing and artifacts

- **Type checking and lint.** Ran `npm run typecheck`, `npm run lint` and `git diff --check` successfully.
- **Unit and integration.** Ran `npm test`. 169 passed, including the 167 baseline tests and two added integration cases. The opt-in database case is skipped in the default run.
- **Separate PostgreSQL 17 run.** Initialized disposable PostgreSQL 17.12 on loopback, applied both existing migrations in order, ran `supabase/tests/private_runtime_snapshot.sql`, and ran `BIMASA_TEST_DATABASE_URL=… npm test -- supabase/tests/private-runtime.test.ts` with a restricted login. One test passed. It verified restart recovery and stale-writer rejection. The local transport does not validate hosted TLS.
- **Production build and dependencies.** Ran `npm run build` and `npm audit --omit=dev`. The build emitted the split assets and the runtime audit returned zero vulnerabilities.
- **Browser regression.** Ran `BIMASA_LARGE_E2E=1 npm run test:browser -- --retries=1` without the benchmarks running. All 60 tests passed on their first attempt in 4.7 minutes, including all 46 baseline tests and 14 additions. Playwright HTML report (`test-results/mobile-native/verification-report/index.html`) · Run log (`test-results/mobile-native/verification-browser.log`)
- **New browser scenarios.** Wake lock and preference, Back and refresh, direct challenge onboarding, both demos and reduced motion, selected preload and fallback, beginner waiting and consent, real actions in both orientations, two viewport matrices, unsupported wake lock with seat recovery, landscape chat keyboard/safe areas, Safari and native install behavior, and offline/reopen cache policy.
- **Earlier failures investigated.** The new matrix found a clipped 320 px UNO hand and a desktop hand near the fold. The landscape keyboard simulation found a clipped composer. CSS was corrected and focused reruns passed. A beginner test had advanced its browser clock before table hydration. It now follows the server deadline and passed the focused rerun. The concurrent diagnostic runs also recorded a Chromium screenshot stream error and an existing randomized UNO bot case that passed on retry.

- Screenshot gallery (`test-results/mobile-native/gallery.html`)
- Section 22 Turkish/English comparisons (`test-results/mobile-gameplay/comparison.html`)
- Production load benchmark (`test-results/mobile-native/benchmark-complete.jsonl`)
- PostgreSQL 17 environment and output (`test-results/mobile-native/postgres.log`)

Physical checks remain for iOS Safari and Android Chrome with normal browser controls and installed mode. Exercise OS low-power and sleep settings, swipe-back and pull-to-refresh, actual virtual keyboards in both orientations, VoiceOver/TalkBack, rotation during drag, link capture and native sharing, network changes, and an installed worker update with a different version open.

## Changed files and release operation

- Client lifecycle, routing and loading in `App.tsx`, `main.tsx`, `api.ts`, `wake-lock.ts`, and `table-loading.tsx`.
- Board and ergonomics in `Table.tsx`, `GameBoards.tsx`, `OkeyBoard.tsx`, and `mobile-gameplay.css`.
- Activation, sharing and guidance in `Landing.tsx`, `Lobby.tsx`, `GameplayPreview.tsx`, `gameplay-preview.css`, `ChallengeAccept.tsx`, `RoomInviteActions.tsx`, `room-invite.ts`, `quick-play.ts`, `i18n.ts`, and `styles.css`.
- Standalone entry and caching in `apps/web/index.html`, `InstallSuggestion.tsx`, `apps/web/public/sw.js`, and `offline.html`. Reused the existing manifest and app icons.
- Server admission, timing and route headers in `rooms.ts`, `game-room.ts`, `protocol.ts`, `server.ts`, and `packages/shared/src/index.ts`.
- Verification in `tests/rooms.test.ts`, `tests/browser/mobile-native.e2e.ts`, `tests/browser/mobile-moves.e2e.ts`, and `tests/browser/pwa.e2e.ts`. The prior regression assertions remained in place.

No new dependencies, environment variables, SQL migrations, services or recurring costs. Old snapshots without the optional room fields retain the standard timing and ordinary invitation behavior. Existing profiles, signing keys, access policies and durable revision handling are preserved. No production records or infrastructure were changed.

1. After code review, use the existing release workflow to select the reviewed revision for a manual deployment of the single Frankfurt Render Free service. Keep the existing Frankfurt Supabase runtime role, verified TLS, signing key, beta gate and readiness check.
2. Schedule the deployment between playtest windows. Verify the HTTPS readiness route, two independent sessions, one direct challenge, seat recovery, and a beginner fallback. Measure the first request after a natural idle period separately from steady-state operation.
3. Serve revalidated HTML and immutable hashed assets. The service worker waits naturally for older controlled tabs to close. A stale game chunk offers an explicit reload, with the server retaining eligible seats under the normal policy. [Vite deployment chunk recovery](https://vite.dev/guide/build.html) · [Apple Home Screen app guidance](https://support.apple.com/en-az/guide/iphone/iphea86e5236/26/ios/26)
4. To roll back, manually redeploy the previous known-good revision and keep the same database and signing key. No schema rollback is required. Recheck the installed app after closing old controlled tabs.

No commits, pushes, deployment or keep-alive traffic were initiated.

## Release verdict

| Audience | Assessment |
| --- | --- |
| Local development | Ready with the documented verification. |
| Mobile browser gameplay | Ready for a limited device playtest. Actual gestures, haptics and keyboard behavior still need confirmation. |
| Installed PWA gameplay | Ready for installation testing. Release sign-off requires physical iOS and Android runs and a staged worker update. |
| Private staging | Ready for a manual smoke deploy using the existing infrastructure. |
| Invited multiplayer playtests | Ready after staging and device smoke checks. |
| Public launch | Hold for physical-device, hosted cold-start, staged update and moderation operational checks. |
| Organic social growth | Ready for a small invite cohort after staging approval. Measure challenge redemption and repeat matches before broad promotion. |
