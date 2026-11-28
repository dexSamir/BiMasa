# Closed beta plan

Recruit an invited, staffed cohort first. Share the invite privately and rotate it after the cohort. Start each session by explaining community expectations and where to report a problem. Give participants a natural choice to use chat, play silently, continue a conversation, rematch, switch games, or leave.

## Feedback

The optional match survey appears only after completed human gameplay when beta feedback is enabled. It asks about learning the game, using the controls, chatting while playing, meeting people, replaying, and recommending BiMasa. Each answer and the written field may be skipped. The UI does not open the survey while a turn is underway.

A response is associated with an eligible completed result for submission validation and deduplication. Limit open-ended collection to useful product observations and remind participants to leave contact and payment details out. Treat an omitted answer as missing, never as a negative response. Local browser fixtures and load probes do not represent participant feedback.

## Measurement

Run analytics through the private runtime analytics view and the protected operator process. Do not copy messages, nicknames or player identifiers into the analytics report. Use the event-specific funnel in the [database guide](../database.md#closed-beta-engagement-funnel). Report game completion, first voluntary messages, Aftergame participation, accepted rematches, mutual connections, return visits, repeat play and redeemed invite links separately. An invitation redemption is a referral signal and does not establish why the recipient joined.

Use real participant sessions and exclude non-production data by environment isolation. Pair counts with participant interview notes and sample size. A synthetic match or a favorable lab run provides no evidence of player comfort, long-term retention or actual recommendations.

## Operational gate

Before enrolling guests, verify HTTPS and the staging proxy with real cookies and WebSockets, backup restoration, device testing and named moderator staffing. Define response ownership before each session. Assign an on-call lead with access to stop admission, a named review owner for evidence and decisions, and a participant contact for notices and appeals. See [moderator operations](../v2/MODERATION_OPERATIONS.md) and the 2.1 staging and physical-device checklists.

## Private analytics report template

Use this report for each cohort with an explicit UTC window and a count of accepted invites. Current real-cohort measurements are unavailable.

| Metric | Aggregate | Current real cohort |
|---|---|---|
| Game completion | Distinct completed match IDs by game and mode when available | Unmeasured |
| Voluntary messages | Match IDs with a first voluntary message | Unmeasured |
| Aftergame participation | Match IDs with an aftergame participation or conversation event | Unmeasured |
| Rematches | Accepted rematch count | Unmeasured |
| Mutual connections | Reciprocal connection event count | Unmeasured |
| Repeat visits | Return and repeat-day events using the available first-visit and repeat-play signals | Unmeasured |
| Voluntary referrals | Redeemed referral link events | Unmeasured |
| Survey | Eligible results, submissions and per-question answer counts. Free text stays in the private review channel. | Unmeasured |
