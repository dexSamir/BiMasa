# Prioritized improvement roadmap

Audit only. This document specifies proposed work and acceptance evidence for a separate implementation phase.

| Order | Scope | Address | Exit evidence |
|---|---|---|---|
| 1 · P1 | Make strangers safe to host | SEC-01, SEC-02, SEC-04, SEC-06, SOC-06 | Named operator access, attributed record, rehearsed report triage and repeat-abuse policy. Run consent, revocation, privacy and response drills with synthetic accounts. Designate a staffed escalation path. |
| 2 · P1 | Keep long matches worth starting | MP-01, QA-01 and relevant rules findings | Agree on explicit departure/forfeit mode. Explain it before queueing. Verify the same result for four peers under interruption, expiry, rejoin and restart, with a way for eligible survivors to play again. |
| 3 · P1 | Establish capacity boundaries | PERF-01, PERF-02, SEC-05 | Measure cold load, active-room move acknowledgment percentiles, queue depth, serialized I/O and heap after churn. Run representative multi-room load and publish reproducible budgets before broadening invitations. |
| 4 · P2 | Make the tabletop feel responsive | UI-01 through UI-06, MP-02 through MP-05, RULE-01 through RULE-03 | Test playable affordance, deal/play feedback, discard and undo clarity, winner explanation, player orientation, turn pressure and chat switching on actual iOS and Android devices. Validate large racks and hands, reduced motion, touch and keyboard. |
| 5 · P2 | Improve the social conversion | SOC-01 through SOC-05 | Test one low-pressure aftergame invitation, scoped prompt dismissal, prompt-aware reply and a legible rematch vote. Separate friendly chat, repeat play, mutual match and opt-in referrals in measurement. |
| 6 · P2/P3 | Resolve release-proof gaps | SEC-03, PERF-03, remaining P2/P3 rules and visual findings | Run production OAuth/HTTPS and revocation checks, repeated throttled traces and a manually audited keyboard and screen-reader pass. Publish a beta release checklist with verified limits. |

## Product decision gate

Invite small cohorts only after orders 1–3 reach their exit evidence. Have first-time players try both games without coaching. Ask whether they understood the turn, felt comfortable chatting, knew how to leave/block, and would voluntarily invite someone. Combine those responses with actual rematches, mutual connections, report resolution and opt-in shares. Do not count a playtest instruction to share as a referral.

## Evidence index

[Product](PRODUCT_AUDIT.md) · [UI and gameplay](UI_UX_AUDIT.md) · [Rules](GAME_RULES_AUDIT.md) · [Multiplayer](MULTIPLAYER_AUDIT.md) · [Security and performance](SECURITY_AUDIT.md)
