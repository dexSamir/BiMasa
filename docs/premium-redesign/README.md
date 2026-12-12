# BiMasa premium workspace redesign

Implemented in the existing React application from checkpoint `0690ab4`. No commit, push, deployment, production configuration, game engine, durable queue, or database change was made. Pre-existing untracked evidence was preserved.

## Delivered behavior

- **Friends:** two-column desktop workspace; search; Conversations / Friends / Requests navigation; chronological previews and unread indicators; alphabetic friend view; existing notification/privacy disclosures. Mobile switches between list and conversation. Conversation identity, existing drafts, replies, reactions, receipts, moderation and pagination are retained. Clicking the conversation identity opens an authorized profile popover without replacing the conversation.
- **Discovery:** illustrated hero; quick play, private table creation, Friends and supported bot practice; server-controlled game categories; available-seat, capacity and room-status filters; grid/list presentation; illustrated cards with real occupancy and eligibility. The secondary panel uses existing friends. Empty states offer real actions. Disabled games remain excluded.
- **Results:** editorial title, game artwork, actual winner avatars, team/tied winner support, draw/abandoned/noncompetitive branches, roster count, mode and recorded round. Existing scores and detailed game results remain available through the existing results action. Story completion retains Hikâyeler, without a podium.
- **Aftergame:** initial results/chat split; explicit expand/show-results control; compact result strip and retained game/home controls. Expanded mobile chat occupies the visual viewport with safe-area padding. The same conversation stays mounted. Layout is client-local; drafts, reply target, reactions and reading position are retained. The default BiMasa chat palette now uses forest surfaces and lime outgoing bubbles; custom themes remain supported.

## Reference comparison

Rendered captures were inspected against the eight supplied references. This is not a claim of pixel-perfect parity.

| Reference | Implementation / intentional difference |
| --- | --- |
| 1 — old Friends | Replaced utility presentation with a larger messaging workspace and illustrated empty state. |
| 2 — desktop Friends | Cream active segment, avatar rows, quiet forest surfaces and lime outgoing messages. Navigation and threads share one sidebar; profile appears on demand. No permanent four-column layout. |
| 3 — mobile Friends | Compact header, back navigation, rounded bubbles and stable composer. Search/tabs leave the conversation view. Existing site navigation is retained. No call or upload controls. |
| 4 — detailed discovery | Filters use authorized game, capacity, status and seat data. Unsupported room modes and personal discovery filters are omitted. |
| 5 — action-led discovery | Main/secondary composition, four action cards, illustrated game identity and table cards. Existing SVG artwork replaces the mockup's bespoke 3D objects. No invented recommended players. |
| 6 — mobile discovery | Two-column actions, scrolling categories and horizontal table cards. Friends/daily content follows tables. No phone frame or duplicated navigation. |
| 7 — desktop results | Results/lounge split, winner treatment, summary and replay hierarchy. Only actual winners appear; unrecorded podium places, point totals and highlights are omitted. Lounge border is muted, with no neon or glow. |
| 8 — mobile results | Outcome and actions precede lounge. Explicit expansion opens a viewport-sized chat workspace with a return-to-results action. No table-chat delivery/read marks. |

## Screenshot evidence

All identities and messages are synthetic. Populated discovery and the main competitive result come from real local sessions and game commands. Team, draw and story-completion captures are explicitly **renderer fixtures**, injected only at the test browser's socket boundary through the normal app entry. They do not create server results or change production access settings. They supplement engine/integration coverage; they are not end-to-end proof of those three game lifecycles.

| Surface | Desktop | Mobile |
| --- | --- | --- |
| Friends | [Conversation](friends-desktop.png), [profile popover](friends-profile.png), [light](friends-desktop-light.png) | [List](friends-mobile-list.png), [conversation](friends-mobile-conversation.png), [reduced viewport/composer](friends-mobile-composer.png), [light](friends-mobile-light.png) |
| Discovery | [Tables](discovery-populated-desktop.png), [empty](discovery-empty-desktop.png), [filters](discovery-filters.png) | [Tables](discovery-populated-mobile.png), [empty](discovery-empty-mobile.png), [light](discovery-mobile-light.png) |
| Results | [Competitive](results-desktop.png), [team fixture](results-synthetic-team.png), [draw fixture](results-synthetic-draw.png), [story fixture](results-synthetic-cizgi.png) | [Result](results-mobile.png), [light](results-mobile-light.png) |
| Lounge | [Expanded](lounge-desktop-expanded.png) | [Full-height](lounge-mobile-expanded.png) |

## Verification

- Automated layout checks: 1280 × 800, 1440 × 900 and 1920 × 1080 desktop viewports; 360, 390 and 430 mobile widths; tablet 768; landscape 844 × 390. Composer and overflow assertions cover the relevant states.
- Playwright MCP and Chrome DevTools MCP inspected the normal local app. DevTools confirmed four discovery actions, no horizontal overflow and exclusion of disabled categories.
- Focused browser regression set: **10 passed** across workspace, social discovery, message interactions and rules/social regression files. Covers replies/reactions, touch holds, palettes, receipt privacy, blocking, drafts, profile popover, room links, game setup, Okey behavior and lounge identity/local layout.
- Complete terminating Vitest suite: **473 passed, 2 existing skips**, 66 files, 8.25 seconds. An intervening concurrent build/test run had one multiplayer timing failure; the standalone full rerun passed without changing that test or any game logic.
- Extended workspace rerun also passed reply-target, reaction and scroll preservation through expansion/collapse.
- Typecheck, lint and `git diff --check`: passed.
- `NODE_OPTIONS=--max-old-space-size=320 npm run build`: passed. Existing Zod annotation and Vite chunk-size warnings remain. Direct Lucide resolution, lazy game boundaries and compression configuration were preserved.

## Constraints and remaining limits

No voice/video/audio calling, new upload capability, fabricated production players/tables/rankings/statistics, decorative-only functional controls, new games, access-rule changes, permanent profile column, or neon lounge border/glow was introduced. Expanded chat works through local presentation state.

Artwork intentionally reuses existing lightweight illustrations; it is less detailed than the reference renders. The public table contract has no participant avatar list or game-mode field, so table cards do not invent those values. There is no recorded match-duration/highlight payload; those cards are omitted. Real iOS/Android keyboard testing remains outstanding: browser coverage uses visual viewport resizing and focused composer checks. Team/draw/story screenshots are renderer fixtures as described above. Historical drawing contributions and real team/draw lifecycles remain covered by the existing engine/integration suite rather than new browser completion scenarios.

Applied guidance: Karpathy Guidelines, Graphify's targeted-lookup/no-unnecessary-rebuild guidance, Matt Pocock codebase-design, Apple Design and UI/UX Pro Max. No BiMasa Graphify output was found, so no graph was regenerated. Superpowers, ECC and a dedicated Framer Motion skill were unavailable in the installed skill directories; existing `motion/react` was used directly. No unavailable skill is claimed as used.
