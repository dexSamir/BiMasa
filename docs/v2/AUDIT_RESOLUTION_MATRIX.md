# Audit resolution matrix

This is the execution ledger. Status and evidence refer to the current repository.

| Finding | Planned change | Status | Regression and evidence |
|---|---|---|---|
| UI-01 | Seat players on the felt and label partners | Implemented | 48-view matrix and Okey partnership probe |
| UI-02 | Animate accepted local moves and deals, identify opponent actions | Partial | Browser captures and source. Opponent trajectories remain text cues |
| UI-03 | Explicit counts, expanded hand, rack movement and grouping | Implemented in Chromium | 14/20/22 cards and seven viewport widths |
| UI-04 | Show elapsed wait and alternate routes | Implemented | Matchmaking captures |
| UI-05 | Show turn in chat, compact replies and optional fold | Implemented in Chromium | Mobile chat captures. Physical keyboards unverified |
| UI-06 | Expand mobile actions and reduce truncation | Partial | Screenshot and layout checks. No exhaustive touch target or AT pass |
| UI-07 | Expose low-pressure Table Connection in Aftergame | Implemented | Aftergame captures and mutual consent path |
| UI-08 | Play distinct optional sounds after acknowledgment | Implemented | Confirmed-action source. Hardware sound quality unverified |
| UI-09 | Provide social context and clarify safety actions | Partial | Friends/DM captures. Dialog-based navigation remains |
| UI-10 | Shareable invite, feedback and manual fallback | Implemented | Real privately coded join in extra-state browser probe |
| RULE-01 | Draw Okey hands after 32 discard-only turns | Implemented | Engine tests and game-rules.md |
| RULE-02 | Show validated terminal groups and deductions | Implemented | Four-browser Okey reveal probe and screenshots |
| RULE-03 | Reserve server-timed declaration and catch window | Implemented locally | Declaration-window and engine tests. WAN playtest open |
| RULE-04 | Disclose quick and countdown variant before matchmaking | Implemented | Localized setup copy and lobby captures |
| MP-01 | Pause reserved turn and retain survivors for a consensual new deal or replacement table | Implemented locally | Clock/resume, abandonment and casual restart regressions. No retroactive scoring |
| MP-02 | Synchronize clock projection and enforce stable deadlines | Implemented locally | Expired turn and reconnect clock regressions. WAN clock study pending |
| MP-03 | Retry durable action IDs and separate gameplay pending state | Implemented locally | Dropped receipt regression and browser gameplay |
| MP-04 | Buffer telemetry and time serialized work | Partial | Load probe. Durable actions still cross one queue |
| MP-05 | Coalesce presence and target timer changes | Partial | Instrumented loopback workload. Full sessions still appear on selected fan-out paths |
| QA-01 | Await all private boards at the same version | Implemented | Repeated unit/integration runs |
| SEC-01 | Named moderator accounts, restricted evidence and attributable operations | Implemented locally | Role, login, rotation and revocation tests and dashboard capture |
| SEC-02 | Account-scoped restriction, beta gate and escalation plan | Partial | Distinct-case threshold and admission tests. Hosted linking and staffing unverified |
| SEC-03 | Sign out, revocation and deletion with limited retention exceptions | Implemented locally | Player ownership and deletion tests. Hosted behavior open |
| SEC-04 | Unresolved-first cursor agenda with status and assignee | Implemented | Moderator integration tests |
| SEC-05 | Bound feedback and prune older session/history state | Partial | Retention logic and bounded soak. Long-term compaction open |
| SEC-06 | Minimize and restrict report context and record accesses | Implemented | Moderator role and evidence tests |
| PERF-01 | Batch visitor telemetry and use asynchronous file I/O | Partial | Queue/persistence timing. Serial snapshot costs remain |
| PERF-02 | Coalesce presence and limit timer broadcasts | Partial | Repeated room load evidence. Inbound friend-request scans and full projections remain |
| PERF-03 | Capture cold Chromium traces and publish actual sample limits | Measured locally | Before/after LCP and CLS. No field attribution |
| SOC-01 | Add visible reciprocal Table Connection | Implemented | Aftergame capture and four-guest consent path |
| SOC-02 | Personal skip, host-only clear, attached prompt | Implemented | Shared question socket regression |
| SOC-03 | Neutral second chance with team consensus | Implemented | Localized Aftergame capture and nomination permissions |
| SOC-04 | Independent turn and chat controls with visible cue | Implemented in Chromium | Browser chat switching and independent pending lanes |
| SOC-05 | Track independent funnel events with no chat content | Implemented locally | Private analytics query. No real participant data |
| SOC-06 | Differentiate hide, remove and block | Implemented | DM capture and block enforcement regression |

[Verification and rescoring](IMPLEMENTATION_REPORT.md) · [Visual captures](BEFORE_AFTER_COMPARISON.md) · [Load and soak](PERFORMANCE_REPORT.md) · [Security](SECURITY_REPORT.md)
