# BiMasa 2.1 implementation report

**Release assessment.** BiMasa is ready for a private staging rehearsal. Admission to a real cohort depends on hosted proxy and recovery verification, physical-device acceptance and named moderator coverage. No public deployment or real participant testing took place.

Renk and Okey now use public authoritative move records for spatial piece motion. The responsive social workspace keeps the table and direct-message draft active. The Aftergame keeps chat, optional prompts, consent and rematch available around the same result, with an optional six-question survey. The server groups ordered gameplay saves, indexes inbound friend requests and fails closed when required staging configuration is absent.

## Reassessment using the original criteria

| Category | 2.0 → 2.1 | Points by original criterion | Evidence and gap |
|---|---:|---|---|
| Visual and gameplay | 80 → 86 | Identity 17/20, entry and waits 16/20, table feedback 22/25, mobile and access 17/20, social continuity 14/15 | Piece trajectories, concealed draws, game and workspace accessibility checks. Physical interaction and assistive technology remain open. |
| Game rules | 93 → 93 | Renk 15/24/19/19/17 (94), Okey 14/24/18/19/17 (92), both out of 15/25/20/20/20 | No rule changes. Four clients completed standard Okey in Chromium. |
| Multiplayer | 84 → 87 | Seat transitions 24/25, turn integrity and privacy 24/25, recovery 21/25, contention feedback 11/15, scale 7/10 | Four-client completion and game switching, delayed move while chatting, refresh, duplicate action IDs and durable batch ordering. Hosted failover remains open. |
| Social experience | 75 → 82 | First conversation 16/20, aftergame 18/20, consent and DMs 19/20, prompts and teams 17/20, safety comfort 12/20 | Direct-message drafts survive navigation during play. Private consent and survey eligibility covered locally. No evidence yet of real-user comfort or referrals. |
| Security and operations | 72 → 79 | Identity and sessions 18/20, authorization 18/20, moderation 16/20, storage and privacy 16/20, abuse resistance 11/20 | Fail-closed staging config, session revocation, isolated database policy and restore rehearsal. Live provider and staffing remain open. |
| Performance | 72 → 76 | Entry 23/25, live sessions 16/25, storage and loop 17/25, capacity 20/25 | Measured reduction in 100-room median ACK with variable tails. The 25-room sustained and second 100-room trials missed their p95 objectives. |

## Evidence and release gates

- Local commands passed strict TypeScript, lint, the production build, 103 default Vitest tests and 16 Playwright cases. The opt-in PostgreSQL 17 test passed separately after migration, policy assertions and a disposable database restore.
- Chromium captures cover responsive themes, active gameplay and chat, Aftergame, Okey rack and the mobile social workspace. A short Renk recording shows the deal and subsequent live table. The device checklist addresses Safari, Android Chrome and physical input.
- Before cohort admission, verify TLS, secure cookies, WebSocket proxy, identity settings, graceful drain, backup recovery and moderation staffing. Keep Google OAuth disabled pending hosted verification and report synthetic and actual participant activity separately.
- For capacity planning, use measured worst-case tails and validate the initial cohort on the intended staging configuration. The local heap observations are insufficient to clear sustained growth.

[Audit ledger](AUDIT_RESOLUTION_MATRIX.md) · [Gameplay](GAMEPLAY_POLISH_REPORT.md) · [Performance](PERFORMANCE_REPORT.md) · [Security](SECURITY_VERIFICATION.md) · [Staging](STAGING_DEPLOYMENT.md) · [Devices](PHYSICAL_DEVICE_CHECKLIST.md) · [Closed beta and private analytics](CLOSED_BETA_PLAN.md)
