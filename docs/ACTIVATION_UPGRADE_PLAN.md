# BiMasa activation and retention upgrade

## Initial audit

- The hero opened a game chooser, then the age gate for a new guest, then table settings. The server already creates a guest nickname and persists eligible sessions.
- Quick play normally creates a code-free waiting room immediately. The separate queue is used when ready players are requeued. Practice already deals a real game against labeled bots.
- Room commands are serialized. Gameplay actions are versioned, persisted before acknowledgment, and published as recipient-specific views. Disconnects reserve named seats and pause the active player's deadline.
- UNO projects legal actions and card IDs. Okey already has local rack layout, drag and touch controls, and an engine-backed combination solver. The current Aftergame Lounge centers the conversation.
- Private invite links already bind a code to a room ID and survive onboarding. Spectator access requires mutual friendship and consent from every human at the table.
- Deployment uses one Frankfurt Render instance, a restricted PostgreSQL role, and verified TLS. The two existing migrations separate profiles and connections from versioned runtime snapshots.
- The local baseline passed type checking, linting, the production build and 160 unit/integration tests. PostgreSQL integration was skipped in the default command pending a disposable database. Baseline browser tests run through a local production-style fixture.

## Implementation order

1. Route the hero directly to a default UNO search. Retain the age gate, configured preferences and advanced setup. Verify new and returning guests in independent Chromium sessions.
2. Offer explicit practice and continued search after 25 seconds in both waiting states. Only transition between matches on player request. Publish anonymous public summaries and reuse authorized spectator views.
3. Use existing legal-action projections, pending-commit visuals and deadline components. Add actionable explanations, deduplicated turn cues and transport-status feedback. Exercise delay and reconnect paths.
4. Preserve the conversation layout and display individual rematch readiness. Add WhatsApp, native sharing where available and copy fallback to existing validated invitations.
5. Verify Okey tap, drag and local sorting, then provide contextual guidance and practice-only combination help using existing game rules.
6. Add a static-only PWA cache and consented in-app friend activity. Review privacy, mobile layouts, local performance and release readiness with fresh test runs.
