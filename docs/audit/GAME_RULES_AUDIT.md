# Game rules audit

28 November 2026. The audit compared the documented rules, external references and current source, then ran five new exploratory checks. It did not edit either engine.

## Ratings

Weights are inventory and opening setup (15), legal moves and turn order (25), special mechanics (20), scoring and partnership (20), termination and explainability (20). Full credit needs aligned source and executed or independently traceable evidence. Deductions reflect a confirmed discrepancy, a meaningful completion gap, or missing verification.

| Game | Setup | Moves | Special | Scores | Completion | Total |
|---|---:|---:|---:|---:|---:|---:|
| Renk | 15 | 24 | 18 | 19 | 14 | **90/100** |
| Okey | 14 | 23 | 17 | 19 | 10 | **83/100** |

Overall game rules score **87/100** after rounding the equally weighted game ratings. This rating covers correctness and the player’s ability to verify outcomes. See the separate UI audit for interaction quality.

## Evidence

Run `npm test -- docs/audit/exploratory-rules.test.ts`. Five passed on 28 November. These tests were written for the audit. The documented cycle and indicator probe assert observed behavior so that a future rule decision can change the expectation deliberately.

| Check | Result |
|---|---|
| Renk standard partnership end-to-end deterministic simulation with decisions made from each active projection | Reached the 500-point target with two partner winners and conserved all 108 physical cards at each checked transition. |
| Renk target attempts to put another card on a pending Wild Draw Four | Rejected. Accept settled four cards to the target. |
| Okey legal draw-from-discard sequence repeated 48 times | A single physical tile circulated repeatedly. The stock stayed the same and there was no terminal result. |
| Okey indicator claim after the opening discard, before the holder's first draw | Accepted. Both player-indexed scores for the opposing partnership dropped by one, while the claiming partnership remained unchanged. |
| Okey completion on a conserved 106-tile fixture | With black 13 as indicator, the false joker represented black 1 in a run. Finishing with physical black 1 debited the opposing partnership four points and ended the 20-point match. The opponent received its own rack and the revealed winning rack, with no other opponent rack in the reveal. |

## Reference reconciliation

- Renk's deck, seven-card deal, matching by color/rank/action, Draw Two skip, initial action behavior, drawn-card-only continuation, two-player reverse, partnership scoring and 500-point progression align on source review. The digital rulebook documents random initial dealer selection, public challenge ruling in place of hand inspection, and the selected edition's colored-card predicate. The linked 42001PR PDF text layer is badly encoded. G7942 supplied the readable English comparison. Its rule distinguishing a bluff from a legal Wild Draw Four is particularly relevant. [Local rules](../game-rules.md) · [Mattel 42001PR](https://service.mattel.com/instruction_sheets/42001pr.pdf) · [Mattel G7942](https://service.mattel.com/instruction_sheets/g7942-0720.pdf)
- Okey's 106 physical tiles, four seats, counterclockwise order, 15/14 opening hands, effective and true joker faces, exact-cover search, draws from immediate predecessors, private discard history, ordinary and joker finish scoring, and exhausted-stock choice align on source review. The product substitutes blue for Pagat's green suit and uses a simplified shuffle instead of table stack selection. These do not change the matching relationships. The engine correctly requires distinct suits in equal-rank groups and treats 1 as low or high at the end of a run. [Pagat rules](https://www.pagat.com/rummy/okey.html)
- Standard Okey's product-specific top-score placement and combined pair/joker debit are disclosed variants. Pagat's main description instead calls the top two winners and enumerates 2/4/4 without a separate combined case. Opposite-seat partnership is a recognized variation with separately published online scoring. Customers should see the selected variant before queueing. [Pagat scoring](https://www.pagat.com/rummy/okey.html#scoring) · [Online scoring variant](https://chat.org.tr/okey-puan-hesaplama) · [Partnership variant](https://sanliurfa.com/oyun/esli-okey)
- Pagat first describes showing an eligible indicator counterpart before opening play, then defines the scoring cutoff using the holder's first draw. BiMasa explicitly chooses the latter for nonstarters. This is a documented interpretation, rather than a confirmed scoring defect. [Pagat play and scoring](https://www.pagat.com/rummy/okey.html#play) · [Local indicator interpretation](../game-rules.md)

## Findings

### RULE-01 · P2 · Okey can repeat a legal cycle indefinitely

- **Description and evidence.** Four players can repeatedly take and rediscard the same physical tile. A fresh seeded fixture ran 48 such turns without stock or result progression. The server refreshes turn time after actions, and the general idle expiry excludes active games. This is a bounded completion gap in the online policy. The reference does not clearly prohibit rediscarding the taken tile.
- **Impact.** A non-progressing table has no move-count or repetition resolution. One player can break this particular cycle by drawing stock, so this is not a unilateral forced stall.
- **Source.** [Okey draw and discard](../../packages/game-okey/src/index.ts#L131) · [Game deadline](../../apps/server/src/game-room.ts#L154) · [Idle expiry](../../apps/server/src/rooms.ts#L327) · [Exploratory check](exploratory-rules.test.ts)
- **Recommended solution.** Choose and disclose a bounded online repetition or match-duration policy. Prefer an explicit drawn-hand outcome or a forced stock decision after a defined number of non-progressing cycles. Preserve the intended exhausted-stock behavior.
- **Complexity.** Medium. Requires per-hand progress tracking, timeout semantics, a player-facing explanation and regression tests. Engine evidence applies, no screenshot is necessary.

### RULE-02 · P2 · Terminal Okey hands lose the winning reveal in the browser

- **Description and evidence.** Independent terminal fixture confirmed the projection contains exactly the winning 14-tile rack. Aftergame replaces the board that renders the reveal. The final lounge shows scores and winner copy and never renders the rack. This applies to quick hands and the final hand of a standard match.
- **Impact.** Players cannot verify a surprising win, learn which hand finished, or understand a joker finish from the terminal screen. Intermediate standard rounds use a different rendering branch.
- **Source.** [Engine reveal](../../packages/game-okey/src/index.ts#L222) · [Board reveal](../../apps/web/src/GameBoards.tsx#L675) · [Aftergame branch](../../apps/web/src/Table.tsx#L282) · [Aftergame result UI](../../apps/web/src/Table.tsx#L195)
- **Recommended solution.** Display the already authorized winning tiles and finish type in a compact terminal reveal. A structured, verified meld layout would further help new players. Keep other racks private.
- **Complexity.** Small for tile display, medium for an authoritative annotated partition. Source and projection verified. No browser screenshot claimed for this particular finish fixture.

### RULE-03 · P2 · Renk’s post-play call and catch opportunity depends on transport timing

- **Description and evidence.** The engine opens a vulnerability window after an unannounced penultimate card, then accepts an immediate pending penalty settlement that clears the window. The server schedules bot actions roughly 550 ms after a move update. That code path gives human players only the time before the next accepted action. It does not guarantee a perceptible opportunity on slow or mobile connections. The paper rules also tie the window to the next action, so this is an online fairness and feedback gap. Latency impact was inferred from source and not measured here.
- **Impact.** A player may see the declaration or catch affordance too late to act, especially around automated penalty acceptance. This makes outcomes harder to understand even when server ordering is correct.
- **Source.** [Vulnerability creation and settlement](../../packages/game-renk/src/index.ts#L207) · [Call and catch validation](../../packages/game-renk/src/index.ts#L277) · [Bot scheduling](../../apps/server/src/game-room.ts#L168)
- **Recommended solution.** Test on representative latency and decide whether a short documented declaration grace window is warranted. Display why the window opened or closed. Preserve declaration on the same action.
- **Complexity.** Medium. Changes timing policy and needs cross-client tests. No screenshot claimed.

### RULE-04 · P3 · Okey uses a distinct scoring variant under the generic “classic” label

- **Description and evidence.** The repository guide documents shared top placement and an eight-point combined seven-pair true-joker finish. Pagat's main scoring specifies top-two winners and does not enumerate combined eight. The engine follows the repository's selected variant. Lobby mode controls present mode and length, and do not identify these particular scoring choices.
- **Impact.** Experienced Okey players can predict a different match result using a familiar regional rule set, even when implementation follows the versioned spec.
- **Source.** [Rule variants](../game-rules.md) · [Okey scores](../../packages/game-okey/src/index.ts#L88) · [Finish debit](../../packages/game-okey/src/index.ts#L173) · [Setup](../../apps/web/src/Lobby.tsx#L11)
- **Recommended solution.** Summarize the countdown, top-score placement and combined bonus in the setup’s rules details and keep the rule version available on results.
- **Complexity.** Small. Localized copy and a setup affordance. [Screenshot inventory](screenshots/)
