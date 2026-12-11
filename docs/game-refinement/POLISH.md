# Çizgi Zinciri V1 toolkit acceptance — 11 December 2026

Implemented directly in the normal application. No commit, push, deployment or restricted-feature activation was performed. The existing release and eligibility controls remain in place.

## Drawing and workspace

- Pencil, eraser, line, square, rectangle, circle, ellipse, triangle, eyedropper, undo/redo and confirmed clear. Closed shapes support `İçi boş` and `İçi dolu`, selected ink and thickness. Reverse drags, perfect squares/circles and desktop Shift constraints use compact normalized geometry; one completed gesture creates one history entry.
- All 24 requested preset values, translated accessible color names, selected-color feedback, visible light swatch boundaries and custom colors. Color, tool, fill and size persist for the current match in session storage.
- Grouped tools, shape/color/brush popovers, an accurately scaled brush preview, two-row narrow-screen layout, prominent submit action and preserved chat. One phase heading, keyboard-focused skip link, fixed paper color in both themes, countdown ring, final-ten-second emphasis and submitted/editing feedback.
- Motion selection, phase and reveal transitions respect reduced motion. Pointer previews stay in canvas/RAF code; completed marks are cached in a backing canvas rather than redrawn on every move.
- A shared deterministic renderer serves the workspace, previews, old stroke-only drawings, private loaded content, PNG exports and moderation evidence. Export preserves the canonical 8:5 drawing ratio.

Bucket fill was deliberately omitted: reliable arbitrary fill needs a bounded mask or another payload representation beyond the existing vector primitives.

## Hikâyeler and private content

Avatar story navigation, chain/step progress, local controlled playback, attribution/reporting, animated reactions, completion comparison and an optional chronological overview are implemented. Autoplay remains opt-in. PNG export rechecks contributor consent on a fresh server read.

Socket projections now contain lightweight drawing references. The private content endpoint checks membership, match, frozen participation, phase/assignment, blocks/mutes, suspension and pending seats inside the existing serialized read barrier. Before reveal, only the assigned previous drawing is readable during guessing. Export additionally checks contributor consent. Responses are private/no-store; client content uses an identity-scoped memory cache capped at 12 drawings, pruned on metadata changes and cleared when the view ends.

The 48,000-byte drawing cap remains unchanged, with strict validation, at most 120 combined marks, 180 points per freehand stroke and 2,400 freehand points total. Reaction/readiness changes retain immutable drawing history references. Existing durable commit-before-ack ordering and whole-runtime persistence remain intact.

## UI evidence

Screenshots use isolated synthetic participants and the normal application entry/components:

| Workspace | Reveal |
| --- | --- |
| [Desktop dark](polish-desktop-dark.png) | [Story playback](polish-reveal-desktop.png) |
| [Desktop palette](polish-palette-desktop.png) | [Beginning/end comparison](polish-comparison-desktop.png) |
| [Mobile light](polish-mobile-light.png) | [Desktop overview](polish-overview-desktop.png) |
| [Mobile palette](polish-palette-mobile-light.png) | [Mobile overview](polish-overview-mobile.png) |
| [Landscape light](polish-landscape-light.png) | [Consented PNG](polish-chain-export.png) |

## Payload and transport measurements

Raw bytes, decimal KB/MB. Mixed fixtures replace half the freehand marks with geometric shapes; this is an example workload, not a promise that arbitrary freehand content compresses by the same amount.

| Drawing action fixture | Stroke-only | Half shapes |
| --- | ---: | ---: |
| Typical, 24 marks | 17,887 B | 10,118 B |
| Dense, 40 marks | 35,229 B | 19,502 B |

The matched ten-participant replay uses 12 concurrent reaction/readiness commands and one observing Socket.IO client. Its reconstructed baseline restores full-history projections/action cloning. It uses the existing Store JSON/write/rename path and temporary local data.

| Dense replay measure | Baseline full history | Current metadata |
| --- | ---: | ---: |
| Completed runtime snapshot, same freehand content | 1,774,082 B | 1,774,082 B |
| Initial reveal session JSON | 1,772,727 B | 21,377 B |
| Initial reveal WebSocket wire, uncompressed | 1,772,758 B | 21,402 B |
| Repeated update JSON | 1,773,027 B | 21,677 B |
| Repeated update wire, uncompressed | 1,773,083 B | 21,727 B |
| Initial wire, experimental permessage-deflate | 412,056 B | 1,533 B |
| Repeated wire, experimental permessage-deflate | 411,429 B | 312 B |

Metadata figures exclude subsequent authorized drawing fetches: opening content still transfers that drawing. Previously loaded unchanged drawings are reused within the bounded cache. Compression was enabled only in the experimental replay; production transport configuration was unchanged. Gzip/Brotli values in the raw results are reference calculations, not deployed HTTP transport measurements.

The half-shape dense runtime snapshot is 987,732 B. Freehand snapshots remain large; this change does not redesign persistence.

## Queue and interaction measurements

Local uncompressed replay, milliseconds, p50 / p95; 12 commands per condition:

| Stage | Baseline | Current, same freehand content | Current, half shapes |
| --- | ---: | ---: | ---: |
| Queue wait | 993.676 / 1865.173 | 117.173 / 211.294 | 57.563 / 108.433 |
| Mutation | 55.741 / 82.209 | 0.091 / 0.200 | 0.049 / 0.082 |
| Persistence | 37.932 / 57.829 | 18.603 / 20.252 | 9.436 / 11.643 |
| Projection/emit | 73.830 / 89.234 | 0.287 / 0.328 | 0.187 / 0.243 |
| Acknowledgment | 1259.874 / 2043.507 | 136.727 / 229.783 | 78.483 / 118.542 |

No acknowledgment preceded persistence in the replay. These small synthetic samples on a local filesystem are not production latency forecasts.

The 40-iteration interleaved renderer microbenchmark uses the same 2,400 points, 1000×625 canvas and forced one-pixel readback. Original full rendering measured 5.4 / 5.9 ms; shared full rendering 5.5 / 5.8 ms; cached live preview 0.4 / 0.6 ms. Thirteen actual mouse events to the next animation-frame callback measured 0.1 / 24.4 ms. The latter is a small browser scheduling sample, not INP or physical-device input latency.

Raw data: [payload/queue replay](polish-performance.json), [interaction](polish-interaction.json), [export parity](polish-export-parity.json). PNG comparison found 13 channel values differing by one level (0.0008125% of channels); geometry and appearance match within the recorded browser rounding tolerance.

## Verification

- Focused Vitest: **23 passed** (`tests/cizgi.test.ts`, `tests/cizgi-toolkit.test.ts`). Covers shape geometry, strict bounds, legacy mixed rendering, private reads, queued authorization checks, consent and immutable metadata updates.
- One terminating full test suite: **464 passed, 2 skipped** across **64 passing files, 2 skipped files**, 19.27 seconds. Subsequent small fixes were covered by the final focused tests and browser run; the full suite was not repeated.
- Final Playwright run: **9 passed**, 36.5 seconds. Includes every shape/style, reverse drags, history, erasing, palette/settings/draft recovery, actual CDP touch and pen events, resize, light/dark, reduced motion, chat, countdown, reveal/cache, consented PNG and moderation renderer parity. Existing Okey banner/teaching, Kelime discovery flag and Goygoy round readiness regressions passed.
- Playwright MCP and Chrome DevTools MCP inspected the normal isolated app. Chrome verified a single phase h1, no horizontal overflow, 24 swatches and mobile targets of at least 44 px. Palette accessibility scan found zero violations in the tested state.
- **Lint, typecheck, production build and diff whitespace checks passed.** The emitted moderation renderer matches the canonical source byte-for-byte. Build retains a greater-than-500-KB chunk warning; no build failure.

## Remaining acceptance

Restricted hosted acceptance remains pending explicit authorization; the feature stays disabled there. Real-device native keyboard, touch and physical stylus acceptance also remains outstanding: the completed checks use browser emulation and trusted CDP inputs. No real accounts or hosted restricted game were used. Whole-runtime snapshots/global queue remain scalability limits for dense freehand sessions.

## Final source checkpoint — 11 December 2026

The final source, including the small fixes after the earlier full run, passed a fresh terminating `npm test`: **464 passed, 2 skipped**, **64 passing files and 2 skipped files**, 14.13 seconds. The checkpoint first passed in 11.29 seconds; staging then exposed one trailing space in a newly added file, which was removed before the exact final-source run. The two existing PostgreSQL integration skips remain unchanged; no skips were added. Lint, typecheck and production build passed again on that final source. Both staged and working-tree diff whitespace checks passed after the correction. No behavioral implementation changes were made during this checkpoint.

The intended commit includes source, tests, benchmark scripts and these synthetic measurement records. Generated screenshots/PNG exports, unrelated evidence, private runtime data, credentials and temporary artifacts are excluded and preserved locally. Screenshot links above refer to those local acceptance artifacts. `render.yaml` and restricted-feature defaults are unchanged; deployment and feature activation are outside this checkpoint.
