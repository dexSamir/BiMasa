# Audit resolution matrix

Unchanged rows carry forward the previous phase evidence. Changes below reflect the local 2.1 verification boundary.

| Finding | Planned change | Status | Regression and evidence |
|---|---|---|---|
| UI-01 | Seat players on the felt and label partners | Implemented | 48-view matrix and Okey partnership probe |
| UI-02 | Animate accepted local moves and deals, identify opponent actions | Local implementation | State-driven Renk and Okey trajectories, public plays and anonymous concealed draws. Chromium motion checks. Physical polish pending. |
| UI-03 | Explicit counts, expanded hand, rack movement and grouping | Local implementation | Existing large Renk hand fixture, compact cards and expanded selection. Okey two-row rack captures and real touch pending. |
| UI-04 | Show elapsed wait and alternate routes | Implemented | Matchmaking captures |
| UI-05 | Show turn in chat, compact replies and optional fold | Local implementation | Active mobile turn and social navigation covered in Chromium. Physical keyboard pending. |
| UI-06 | Expand mobile actions and reduce truncation | Partial | Compact viewport fits, reduced motion and targeted axe checks. Assistive technology, phone keyboard and safe areas require devices. |
| UI-07 | Expose low-pressure Table Connection in Aftergame | Implemented | Aftergame captures and mutual consent path |
| UI-08 | Play distinct optional sounds after acknowledgment | Implemented | Confirmed-action source. Hardware sound quality unverified |
| UI-09 | Provide social context and clarify safety actions | Local implementation | Shared social workspace, mobile navigation, retained draft and table, friends and inbox. |
| UI-10 | Shareable invite, feedback and manual fallback | Implemented | Real privately coded join in extra-state browser probe |
| RULE-01 | Draw Okey hands after 32 discard-only turns | Implemented | Engine tests and game-rules.md |
| RULE-02 | Show validated terminal groups and deductions | Implemented | Four-browser Okey reveal probe and screenshots |
| RULE-03 | Reserve server-timed declaration and catch window | Implemented locally | Declaration-window and engine tests. WAN playtest open |
| RULE-04 | Disclose quick and countdown variant before matchmaking | Implemented | Localized setup copy and lobby captures |
| MP-01 | Pause reserved turn and retain survivors for a consensual new deal or replacement table | Implemented locally | Clock/resume, abandonment and casual restart regressions. No retroactive scoring |
| MP-02 | Synchronize clock projection and enforce stable deadlines | Implemented locally | Expired turn and reconnect clock regressions. WAN clock study pending |
| MP-03 | Retry durable action IDs and separate gameplay pending state | Implemented locally | Dropped receipt regression and browser gameplay |
| MP-04 | Buffer telemetry and time serialized work | Partial | Ordered adjacent game actions share a durable save. Writes remain globally serialized. |
| MP-05 | Coalesce presence and target timer changes | Partial | Repeated tiers and a 75-second churn run. Representative WAN and capacity tails unverified. |
| QA-01 | Await all private boards at the same version | Implemented | Repeated unit/integration runs |
| SEC-01 | Named moderator accounts, restricted evidence and attributable operations | Local implementation | Named admin required in staging. Browser moderator revocation returns to login. |
| SEC-02 | Account-scoped restriction, beta gate and escalation plan | Partial | Staging fails closed, invite expiry and rotation tested. Hosted linking and human staffing pending. |
| SEC-03 | Sign out, revocation and deletion with limited retention exceptions | Local implementation | Actual invited browser guest deletes account and loses the session. Hosted provider deletion pending. |
| SEC-04 | Unresolved-first cursor agenda with status and assignee | Implemented | Moderator integration tests |
| SEC-05 | Bound feedback and prune older session/history state | Partial | Validated and deduplicated optional survey. Long-term compaction, restore retention and report storage review remain. |
| SEC-06 | Minimize and restrict report context and record accesses | Implemented | Moderator role and evidence tests |
| PERF-01 | Batch visitor telemetry and use asynchronous file I/O | Partial | Bounded group commit preserves ordered durable acknowledgments. Full snapshot and noisy 100-room tail remain. |
| PERF-02 | Coalesce presence and limit timer broadcasts | Partial | Inbound friend requests indexed by recipient. Full projections and retained storage growth still matter. |
| PERF-03 | Capture cold Chromium traces and publish actual sample limits | Measured locally | Before/after LCP and CLS. No field attribution |
| SOC-01 | Add visible reciprocal Table Connection | Implemented | Aftergame capture and four-guest consent path |
| SOC-02 | Personal skip, host-only clear, attached prompt | Implemented | Shared question socket regression |
| SOC-03 | Neutral second chance with team consensus | Implemented | Localized Aftergame capture and nomination permissions |
| SOC-04 | Independent turn and chat controls with visible cue | Implemented in Chromium | Browser chat switching and independent pending lanes |
| SOC-05 | Track independent funnel events with no chat content | Local implementation | Private funnel and survey. Real-user metrics unmeasured. |
| SOC-06 | Differentiate hide, remove and block | Implemented | DM capture and block enforcement regression |

[Prior baseline](../v2/AUDIT_RESOLUTION_MATRIX.md) · [2.1 verification and scores](IMPLEMENTATION_REPORT.md)
