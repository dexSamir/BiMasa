# Before and after

## Evidence protocol

Baseline files under [screenshots/baseline](screenshots/baseline) include the original 48-view audit set and two freshly captured pre-change landing views. Compare equivalent screen, viewport, theme and locale. Dynamic names, card faces, turns and timestamps can differ naturally because each browser run creates independent guests and real games. Where a supplemental fixture constructs a particular terminal or hand layout, use it only as evidence of rendering that state.

| Surface | Baseline issue | 2.0 change to verify |
|---|---|---|
| Game table | Seats above the board read as a dashboard | Seat each participant around the playing surface, anchor the local view and label partners and reconnecting players |
| Renk | Flat rail and low discoverability of clipped cards | Visible hand counts and overflow, expanded access, state-driven move feedback |
| Okey | Local arrangement has no undo or grouping and terminal result loses the winning rack | Local undo and grouping, retained public arrangement from validated finish |
| Queue and invitations | A static wait state and room-code-only workflow | Elapsed wait, alternate actions and copy feedback for join links |
| Chat | Sheet competes with the player's turn, skipped prompt disappears for everyone | Turn-aware mobile chat with scoped dismissal and prompt replies |
| Aftergame | Immediate rematch dominates; mutual interest is hidden in a menu | Visible, private Table Connection action and a shared next step |
| Moderation | Shared review credential and a flat report list | Named login, role checks, attributable actions and cursor-based report review |

Browser emulation can establish layout, pointer interaction and rendered states. It cannot verify a physical keyboard's behavior, real touch ergonomics, field performance or emotional response.

## Frontend results

The 12-screen Playwright matrix is saved under [screenshots](screenshots), with [per-capture metrics](visual-evidence.json) and the [capture runner](capture-visual.ts). The independently authenticated browser fixtures exercised the eligibility gate, queue, room, live turn, chat, Aftergame, mutual interest and DM.

| View | Previous | Current |
|---|---|---|
| Okey mobile table | [Before](../audit/screenshots/okey-table-mobile-dark.png) | [After](screenshots/okey-table-mobile-dark.png) |
| Renk desktop table | [Before](../audit/screenshots/renk-table-desktop-light.png) | [After](screenshots/renk-table-desktop-light.png) |
| Matchmaking | [Before](../audit/screenshots/matchmaking-desktop-dark.png) | [After](screenshots/matchmaking-desktop-dark.png) |
| In-game mobile chat | [Before](../audit/screenshots/in-game-chat-mobile-dark.png) | [After](screenshots/in-game-chat-mobile-dark.png) |
| Aftergame and Table Connection | [Before](../audit/screenshots/aftergame-mobile-light.png) | [After](screenshots/aftergame-mobile-light.png) |
| Direct-message safety copy | [Before](../audit/screenshots/direct-messages-desktop-light.png) | [After](screenshots/direct-messages-desktop-light.png) |

The [extra state runner](capture-table-extras.ts) verifies a real 20-card Renk hand, exposes all 20 in the expanded representation, joins a private table with a real invite link and observes the partner's disconnect and rejoin. A deliberate departure then presents an explicit fresh-match vote, followed by labeled bots only after the remaining player agrees. [Compact hand](screenshots/renk-20-card-hand-mobile-dark.png) · [Expanded hand](screenshots/renk-20-card-expanded-mobile-dark.png) · [Reconnect](screenshots/reconnecting-player-mobile-dark.png) · [Continuation consent](screenshots/continuation-consent-mobile-dark.png) · [Casual restart](screenshots/casual-restart-bot-mobile-dark.png)

| UX rubric | Baseline | Current | Basis |
|---|---:|---:|---|
| Visual identity, typography and hierarchy | 16/20 | 17/20 | Felt-oriented seats, team labels and a quieter lounge, with some continued use of utility controls. |
| Entry, lobby and waiting | 12/20 | 17/20 | Live elapsed search time, practice, invites, mode changes, cancellation and private links. Browser join verified. |
| Table ergonomics, feedback and pacing | 13/25 | 19/25 | Natural seat positions, opponent action cues, confirmed motion and sounds, local rack undo/grouping and winning groups. Some opponent motions remain summarized by a cue. |
| Mobile usability and accessibility | 14/20 | 16/20 | Verified through Chromium emulation, including expanded hands and visible turn in chat. Real touch, operating-system keyboard and assistive technology remain unverified. |
| Social continuity and presentation | 9/15 | 11/15 | Visible Table Connection and restrained rematch hierarchy, plus shared-room continuation. Friends and DM navigation still rely on dialogs. |
| **Total** | **64/100** | **80/100** | Reuses the original audit rubric. |

Social rubric **60 → 75/100**. First conversation 16/20, Aftergame 17/20, mutual consent and DMs 17/20, prompts and teams 15/20, safety comfort 10/20. Personal dismissal and prompt replies lower friction. The UI distinguishes the effects of hide, remove and block. Human retention, comfort, and sustained conversation were not measured.
