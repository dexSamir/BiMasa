# BiMasa independent product audit

**Verdict.** BiMasa is functional and recognizably its own product. The illustrations, familiar rules, and shared Aftergame offer a credible reason to try it. The current evidence supports a moderated playtest with invited groups. Reliability under departure, visible safety controls, discovery of mutual matching, and actual stranger-to-stranger engagement need work before an open recommendation campaign on X.

## Scores and method

Scores are audit judgments, not user satisfaction percentages. Each domain awards points for evidenced behavior, partial credit for gaps or incomplete validation, and zero where a requirement is absent. The external comparison is based on published product material. This audit used synthetic adult guests and did not measure stranger sentiment.

| Domain | Score | Criteria and evidence |
|---|---:|---|
| Visual and game experience | 64/100 | Hierarchy, accessibility, responsive control, tactile feedback and identity. [UI/UX audit](UI_UX_AUDIT.md) |
| Rules | 87/100 | Reference fidelity, validation, scoring, edge cases, variants and rule communication. [Rules audit](GAME_RULES_AUDIT.md) |
| Multiplayer | 73/100 | Authority, four-client play, synchronization and recovery, disruption handling, social continuity. [Multiplayer audit](MULTIPLAYER_AUDIT.md) |
| Social experience | 60/100 | First conversation 13/20, aftergame 14/20, mutual consent and DMs 16/20, prompts and teams 11/20, safety comfort 6/20. |
| Security and operations | 58/100 | Auth, authorization, moderation, privacy and abuse controls. [Security audit](SECURITY_AUDIT.md) |
| Performance | 67/100 | Entry rendering, live-session efficiency, storage isolation and capacity evidence. [Security and performance audit](SECURITY_AUDIT.md) |

**Priority** P0 is a verified critical breach or a widespread complete blocker. P1 blocks a safe, credible wider release. P2 materially erodes trust, ease or fairness. P3 is a bounded polish or clarity issue. **Complexity** S is a localized change, M crosses components or requires meaningful regression work, and L spans architecture, policy or operations. No P0 is asserted for behavior that was not verified.

## What worked

- A first conversation can begin in the same room before and during a match. The captured message carries into Aftergame. Quick phrases reduce composition effort. [Mobile table chat](screenshots/in-game-chat-mobile-dark.png) · [Aftergame](screenshots/aftergame-mobile-light.png)
- Both parties can privately indicate interest before a mutual connection grants a direct channel. A working DM was sent and captured with synthetic guests. The Friends and DM surfaces can be opened without leaving Aftergame. [Friends](screenshots/friends-desktop-dark.png) · [Direct messages](screenshots/direct-messages-desktop-light.png) · [Social rules](../../apps/server/src/social.ts#L169)
- Winner, loser and team cases have distinct prompt permissions. Two losing teammates must agree before nominating a representative. The mechanism has a clear consent intent. Whether users welcome its language or use it naturally remains untested. [Table.tsx](../../apps/web/src/Table.tsx#L182) · [Social rules](../../apps/server/src/social.ts#L297)

## Social findings

| ID · priority | Description and evidence | User impact | Recommended solution | Complexity |
|---|---|---|---|---|
| SOC-01 · P2 | Aftergame gives **Play again** a primary button, while liking a player lives in that player's overflow menu and the result surface has no equally obvious consent cue. [Screenshot](screenshots/aftergame-mobile-light.png) · [Table.tsx](../../apps/web/src/Table.tsx#L155) | Players may leave without noticing the most distinctive social action. | Add a quiet per-player “play together again sometime” affordance after a shared positive interaction, with explicit private and optional framing. | M |
| SOC-02 · P2 | **Skip** invokes a server action that clears the room prompt for everyone. **Reply** opens chat without attaching the prompt. [Table.tsx](../../apps/web/src/Table.tsx#L138) · [social.ts](../../apps/server/src/social.ts#L294) | Turning down a prompt for oneself can interrupt other players. A later answer may lack context. | Keep personal dismiss local. Require host or group intent for clearing shared prompts. Attach prompt context when replying. | M |
| SOC-03 · P2 | **Loser’s revenge** is prominent even when nobody has asked for a social prompt. For teams the two-party vote can hold the action until consensus, while the same screen already asks whether to rematch, chat or leave. [Screenshot](screenshots/aftergame-mobile-light.png) · [Table.tsx](../../apps/web/src/Table.tsx#L182) | Potential status pressure and choice overload. This is a design inference, not measured user discomfort. | Use a neutral, optional second-chance question. Test nomination language and whether either team understands when and how to use it. | M |
| SOC-04 · P2 | On the narrow viewport, the fixed chat sheet competes with the hand. It provides usable text entry but overlays part of the active table. [Screenshot](screenshots/in-game-chat-mobile-dark.png) · [table.css](../../apps/web/src/table.css) | A player may need to switch repeatedly between reading, typing and acting. Hardware keyboard impact remains unverified. | Prefer a low-height quick-reply path and retain a glanceable turn cue while the sheet is expanded. Verify with native keyboards. | M |
| SOC-05 · P2 | The success query groups together a voluntary aftergame message, accepted rematch and mutual match. It cannot distinguish a short polite message from a later, sustained relationship. [Analytics query](../database.md#measure-aftergame-participation) · [Event emission](../../apps/server/src/social.ts#L145) | A superficially healthy conversion rate may hide weak friendship or recommendation value. | Track the funnel separately and add consent-preserving repeat-play and voluntary referral outcomes. Validate via interviews and behavior. | M |
| SOC-06 · P2 | Remove friend, hide conversation and block appear together at the bottom of DM, with no inline explanation of their different effects. [Screenshot](screenshots/direct-messages-desktop-light.png) · [DirectConversation.tsx](../../apps/web/src/DirectConversation.tsx#L80) · [Block handler](../../apps/server/src/social.ts#L212) | Players can confuse personal visibility with removing a connection or preventing future contact. | Separate reversible conversation visibility from relationship and safety actions. Explain consequences where the user decides. | S–M |
| QA-01 · P2 | The four-player Okey regression waits for the first client only, then assumes all room boards are present. The first audit run failed on a null board, and a later run passed. [Test](../../tests/rooms.test.ts#L219) | Flakiness obscures meaningful synchronization regressions. | Await each client’s versioned board and report client-specific failures. | S |

## Verification and limits

Desktop and emulated mobile were captured fresh in both themes, using isolated fixtures. See [screenshots](screenshots), [capture record](visual-evidence.json) and the focused audit documents. A first full test run returned 68 passing, one failed, one skipped. The failing Okey test waited for one client's board and dereferenced all four. The subsequent run returned 73 passing and one skipped after independent exploratory tests had been added. The first failure remains evidence of a brittle test assertion and does not alone establish a production synchronization defect. [Test source](../../tests/rooms.test.ts#L219)

No field load, hosted OAuth, physical mobile keyboard behavior, abuse rate, qualitative stranger cohort, or organic sharing on X was measured. Functional coverage cannot establish delight or production readiness.
