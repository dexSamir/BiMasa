# BiMasa game refinement — local acceptance evidence

Implemented in the existing application and ordered room/action persistence path. No commit, push, deployment, or feature activation was performed. Test fixtures live under `tests/product-refinement/` and use the normal web `main.tsx` and `App`, with loopback-only synthetic rooms and no real accounts or external services.

## Okey teaching

The exact screenshot text is `okeyChooseFinishTile` in `apps/web/src/game-polish-copy.ts`, rendered by the `section.okey-finish-help` inside `OkeyBoard.tsx`. This checkout already guarded that section with `canDiscard && teaching`; its remaining default-on path came from `teachingEnabled()` treating an unset preference and an # BIMASA — ÇİZGİ ZİNCİRİ V1 POLISH & DRAWING TOOLKIT

Act as a Senior Product Engineer, Multiplayer Game Engineer and Senior UI/UX Designer.

Read `docs/game-refinement/README.md` and inspect the current implementation before making changes.

The existing game is functional. Improve its drawing experience, visual quality and performance without rebuilding its architecture.

Use the attached screenshots as references.

## 1. Required skills

Selectively use:

- Andrej Karpathy Guidelines
- Graphify
- Superpowers
- Matt Pocock Skills
- Everything Claude Code (ECC)
- Apple-like Design
- UI/UX Pro Max
- Framer Motion

Use Playwright and Chrome DevTools MCP for focused verification.

Do not perform another general repository audit.

---

## 2. Expand the drawing toolkit

Preserve all existing drawing functionality and add:

### Drawing tools

- Pencil.
- Eraser.
- Straight line.
- Square.
- Rectangle.
- Circle.
- Ellipse.
- Triangle.
- Color picker.
- Undo and redo.
- Clear canvas with confirmation.

Add a bounded bucket-fill tool only if it can be implemented reliably within the existing deterministic rendering and payload architecture.

### Shape styles

All closed geometric shapes must support:

- Outline only — `İçi boş`.
- Solid fill — `İçi dolu`.

Use the currently selected color and brush thickness.

### Shape interaction

- Pointer down establishes the starting point.
- Pointer movement displays a live shape preview.
- Pointer up commits the shape.
- Support dragging in every direction.
- Preserve perfect proportions for squares and circles.
- Support mouse, touch and stylus.
- Support Shift-based aspect-ratio locking on desktop where appropriate.
- Do not create a history entry for every pointer movement.
- Each completed shape must support undo and redo.

Render shapes using compact normalized geometry rather than converting them into hundreds of individual stroke points.

Ensure consistent rendering across:

- Drawing canvas.
- Guessing phase.
- Final reveal.
- Reconnection.
- Saved drafts.
- Consented PNG exports.
- Moderation evidence.

Preserve compatibility with existing stroke-only drawings.

---

## 3. Expand the color palette

Provide 24 accessible preset colors.

Use the following initial palette:

`#000000`, `#555555`, `#AAAAAA`, `#FFFFFF`

`#8B1C24`, `#E53935`, `#FF7597`, `#FF7043`

`#FF9800`, `#FFD54F`, `#FFFF00`, `#795548`

`#D7A574`, `#F2D3B1`, `#827717`, `#8BC34A`

`#2E7D32`, `#009688`, `#00BCD4`, `#81D4FA`

`#1976D2`, `#283593`, `#8E44AD`, `#E040FB`

Requirements:

- Retain custom color selection.
- Provide clear selected-color feedback.
- Give white and light colors visible borders.
- Provide accessible color names.
- Remember the player's current color during the match.
- Add a compact recent-color section if useful.

Do not display all controls in an excessively large mobile toolbar.

---

## 4. Redesign the drawing workspace

The current screenshots show a functional but visually basic drawing interface.

Make it feel like a polished creative party game rather than a generic form containing a canvas.

### Desktop

- Maximize the drawing area.
- Remove duplicated phase headings.
- Create a compact, organized toolbar.
- Group drawing tools, shapes, colors and history controls.
- Keep the current sentence clearly visible.
- Provide a prominent submit action.
- Preserve table chat.
- Avoid toolbar wrapping that leaves isolated buttons.

### Mobile

- Prioritize canvas space.
- Use a compact two-row toolbar or expandable tool groups.
- Open shapes and extended colors through lightweight popovers.
- Keep brush settings accessible.
- Keep the submit action easy to reach.
- Preserve drawing space when the keyboard or chat opens.
- Support portrait and landscape.
- Prevent accidental scrolling during drawing.
- Preserve accessible touch targets.

### Visual details

- Replace generic native-looking sliders with consistent BiMasa controls.
- Improve selected-tool indicators.
- Use an actual brush-size preview.
- Ensure the accessibility skip link is visible when keyboard-focused but hidden in the ordinary unfocused state.
- Preserve light and dark themes.
- Keep the canvas background consistent across themes.

Use Framer Motion for meaningful tool selection and phase transitions.

Never animate individual drawing points through React or Framer Motion.

---

## 5. Improve timer and participant feedback

The current timer and submitted-player indicators are too subtle.

Add:

- Clear countdown with a compact progress indicator.
- Appropriate visual emphasis during the final ten seconds.
- Submitted-player check indicators.
- A distinction between the local player's submitted and editing states.
- Clear waiting feedback after submission.
- Meaningful phase transitions.

Do not introduce artificial waiting periods.

Preserve immediate advancement once all eligible submissions are committed.

Respect reduced-motion settings.

---

## 6. Improve the Hikâyeler reveal

The final reveal should be the most memorable part of the game.

Preserve the existing controlled playback, chronological order, attribution and reporting.

Improve:

- Story-owner navigation using compact avatars.
- Clear current-chain and current-step progress.
- Drawing and caption presentation.
- Previous and next controls.
- Automatic playback controls.
- Reaction animations.
- Final story completion feedback.

At the end of each chain, provide a compact comparison between the original sentence and the final interpretation.

Add an optional chronological story-overview view so players can understand the entire transformation without repeatedly clicking through every entry.

Do not force autoplay or synchronize everyone's browsing position unnecessarily.

Preserve explicit contributor consent for local image exports.

Do not create public galleries or automatic sharing.

---

## 7. Optimize drawing payloads and reveal projections

The current report measured:

- Typical drawing action: 17.9 KB.
- Dense drawing action: 35.2 KB.
- Dense ten-player completed state: approximately 1.77 MB.
- Dense full reveal projection: approximately 1.77 MB per participant.

This is a potential scaling concern, especially with the existing global durable queue and whole-runtime snapshot.

### Requirements

Inspect actual serialization, projection and persistence costs.

- Use compact geometry for standard shapes.
- Preserve strict drawing payload validation.
- Preserve the existing 48 KB cap unless measurements justify an alternative.
- Bound the total number of strokes, shapes and points.
- Avoid sending entire drawing histories on unrelated readiness or reaction updates.
- Separate lightweight reveal metadata from large drawing content where compatible with the existing architecture.
- Consider authorized, on-demand chain loading and bounded client caching.
- Avoid retransmitting unchanged drawing data.
- Preserve reconnect recovery and private projections.
- Preserve commit-before-acknowledgment ordering.

Do not expose drawings before their authorized reveal phase.

Do not introduce paid services, a second storage backend or Persistence V2.

Do not implement a major persistence redesign solely for this task.

### Performance measurements

Compare before and after:

- Typical and dense drawing payload sizes.
- Completed room snapshot size.
- Initial reveal response size.
- Repeated reaction/readiness update size.
- Drawing interaction responsiveness.
- Synthetic action queue and persistence timings.

Distinguish raw JSON size from actual compressed transport size.

Report measured results rather than claiming unverified production speed improvements.

---

## 8. Preserve completed functionality

Do not regress:

- Okey teaching mode being opt-in.
- The exact Okey instructional banner regression.
- Kelime Savaşı being disabled for new matches.
- Historical Kelime statistics and saved-match compatibility.
- Goygoy immediate intermediate-round readiness.
- Goygoy final winner timing.
- Renk stacking and final 0/7 wins.
- Friends and DM receipt behavior.

Preserve all existing feature controls, eligibility restrictions, moderation, authorization, privacy and deployment configuration.

Keep Çizgi Zinciri unavailable on the restricted hosted service until authorized acceptance.

---

## 9. Focused verification

Test:

- Every geometric shape.
- Filled and outlined styles.
- Reverse-direction dragging.
- Undo and redo.
- Erasing shapes and strokes.
- Mixed drawing primitives.
- Old stroke-only drawing compatibility.
- Canvas resizing.
- Refresh and reconnect recovery.
- Payload validation.
- Unauthorized drawing access rejection.
- Mobile touch interaction.
- Final reveal rendering.
- Consent-controlled exports.
- Reduced-motion behavior.
- Light and dark themes.

Use isolated synthetic participants and the normal application components.

Run focused tests, one terminating full test suite, lint, typecheck and production build.

Do not repeat unrelated historical audits.

---

## 10. Final delivery

Return a concise report containing:

1. Implemented drawing tools and shapes.
2. New color palette.
3. Desktop and mobile UI evidence.
4. Improved Hikâyeler reveal evidence.
5. Before/after payload measurements.
6. Actual test results.
7. Genuine remaining acceptance blockers.

Do not add unrelated games or features.

Do not create another standalone preview application.

Do not commit, push, deploy or activate restricted features automatically.

Implement directly.undismissed legacy guide as enabled. Teaching now requires an explicit `on` or `true` preference. Missing and legacy guide state do not enable it.

The browser regression first enables teaching and proves the exact Turkish text is visible, then disables it and proves the text and entire section are absent. It checks initialization, refresh, reconnect, a real engine-completed rematch, practice, multiplayer, and switching to another game and back. Manually opened help, connection information, and actual invalid-finish feedback remain available.

The screenshot alone does not establish the stored preference or deployed bundle version. An explicit `off` value did not reproduce the banner in the initial local checkout. Public staging inspection was unavailable; the deployed symptom has not been independently verified or changed.

## Portfolio controls

`BIMASA_FEATURE_KELIME` gates the entire preserved Kelime product. It defaults off in every environment and is independent of the narrower Parti and Daily Seven flags. New queue entries, rooms, practice, challenges, starts/rematches, game switching, and Daily Seven starts are rejected when disabled. Existing matches can reconnect and finish; engines, catalogs, rule versions, tests, and historical statistics remain intact.

Discovery, setup choices, saved Quick Play fallback, favorites selection, public navigation, sitemap, and metadata use the revised availability policy. The old public guide URL remains a working informational page explaining temporary closure.

`BIMASA_FEATURE_CIZGI` also defaults off everywhere. The synthetic fixture explicitly enables it for testing; production configuration was not activated.

## Çizgi Zinciri

- One independent chain per participant; 3–10 frozen participants, deterministic circular rotation, one visit per chain per player, and alternating text/drawing phases. Classic length equals the starting roster size.
- Private projections expose only the preceding entry until reveal. No spectator delivery or public drawing asset endpoint was added.
- Default timers: write 40 s, draw 75 s, guess 35 s; three pace presets. Final eligible submissions advance immediately. Expiry fills missing entries deterministically; reconnect does not reset phase deadlines. Disconnected participants remain in the frozen roster during play.
- Versioned, idempotent commands use the existing durable ordering. Captions use existing moderation; individual captions/drawings can be reported with bounded evidence in the restricted moderation system. Blocked/muted contributions are redacted from projections, and drawing evidence can be rendered by authorized moderators.
- Mouse/touch/stylus Pointer Events, high-DPI canvas, normalized strokes, simplification, pencil/eraser, colors/custom color, brush size, undo/redo, and confirmed clearing. Drafts survive resizing, ordinary updates and refresh, and are cleared at reveal. Pointer movements remain local.
- Hikâyeler shows author/participant attribution, chronological steps, previous/next, replay, optional playback, reduced-motion entrances/transitions/reactions, chat, and readiness into Aftergame. Consent remains changeable from Aftergame.
- Export is a local vertical PNG and requires explicit consent from every contributor to the selected chain. Nothing is automatically published.
- Completed matches are recorded without competitive wins, draws, losses, weekly rankings, or changes to competitive winning streaks. Idle reveals enter the existing room-retention lifecycle after 30 minutes.

## Payload and storage measurements

Run `node --import tsx scripts/measure-cizgi.ts`. Full measurements are in [payload-measurements.json](payload-measurements.json).

| Synthetic fixture | Drawing JSON | Complete action | Completed ten-player state |
| --- | ---: | ---: | ---: |
| Typical: 24 strokes, 1,200 points | 17,701 B | 17,887 B | 899,620 B |
| Dense: 40 strokes, 2,400 points | 35,043 B | 35,229 B | 1,766,720 B |

Server limits: 48,000 drawing bytes, 120 strokes, 180 points per stroke and 2,400 total points. Coordinates, tools, hex colors, and brush widths are validated. Drawing data stays in bounded private room state; no storage service or image uploads were introduced. Full dense reveal projections measure 1,766,996 B per participant; this is the measured upper-density fixture cost, not a production latency claim.

## Goygoy readiness

The delay was the server's `goygoyReadyAt`/`resultsMinimum` gate, which the client also used to disable its action. Intermediate results now permit readiness at their authoritative results commit, without clock advancement or animation callbacks. Old intermediate snapshots no longer retain a readiness delay. Final winner timing stays separate. Cancellation remains available until the next phase commits, and scoring remains idempotent.

## Verification

- `npm test`: **453 passed, 2 skipped**, 63 passing files and 2 skipped files. The full suite terminated normally.
- `npx playwright test --config tests/product-refinement/playwright.config.ts`: **5 passed** through actual application components and the normal entry point. Includes Okey's exact screenshot text, real rematch/practice, local canvas drafts, touch/portrait/landscape, chronological reveal, consent/export including Aftergame, release visibility, and immediate Goygoy readiness.
- Scoped mobile WCAG 2 A/AA accessibility scan: **0 violations**.
- `npm run lint`, `npm run typecheck`, and `npm run build`: **passed**. Build emits bundle-size warnings.
- Chrome DevTools independently observed a 1,628 × 1,017 backing canvas for an 814 CSS-pixel width, `touch-action: none`, and no document overflow.
- `git diff --check`: **passed**.

The full suite retains the existing Kelime engine coverage. Timing tests were updated to assert immediate intermediate readiness; legacy Daily Seven durability tests explicitly enable their isolated product fixture. A random opening-penalty case in an existing durable-batch test now selects its legal accept action instead of an illegal draw.

## Screenshots and export

All displayed content and participants are synthetic.

- [Desktop drawing, dark](cizgi-desktop-dark.png)
- [Mobile drawing, light](cizgi-mobile-light.png)
- [Landscape drawing, light](cizgi-landscape-light.png)
- [Desktop drawing reveal](cizgi-reveal-drawing-desktop.png)
- [Desktop caption reveal](cizgi-reveal-caption-desktop.png)
- [Mobile reveal, light](cizgi-reveal-mobile-light.png)
- [Okey with teaching disabled](okey-teaching-off.png)
- [Consented local chain export](synthetic-chain-export.png)

## Remaining acceptance

No known local implementation/test failure remains. Authorized product acceptance and real deployment verification are still outstanding; Çizgi stays disabled until that acceptance. Physical-stylus hardware and live production/network conditions were not exercised by the synthetic checks. Existing access and deployment restrictions were preserved.
