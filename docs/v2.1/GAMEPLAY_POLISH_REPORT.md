# Gameplay polish report

## Renk

Accepted moves carry a public presentation record alongside the projected table. Initial distribution and replenishment use concealed backs. Plays animate the public face toward discard. Reverse, skip, penalty draws, wild color, last card and completion have cues tied to the authoritative move or round state. The sender and observers resolve their own seat geometry. A missing or stale move falls back to the current board. It never blocks the game command or a following turn.

## Okey

Stock draws move a concealed tile to the acting seat. A previous-discard pickup and a discard move use the public tile. The existing two-row local rack preserves rearrangement independently of game state, supports touch/pointer movement and exposes a legal tap route. The winning reveal derives from the terminal hand groups. Motion respects reduced-motion preferences.

## Verification and gaps

Playwright checks authoritative card movement, concealed identities, refresh, reduced motion and small viewport layouts. Four independent clients finished a standard multiplayer Okey match and switched to Renk together. One delayed game action overlapped a chat send. The suite also covers mobile active-table navigation, a 20-card expanded Renk hand, Okey rack editing and personal aftergame consent. The 320 px seat layout allocates more width to the name and count. Longer names can still truncate. The accessibility check exercised Renk, Okey and the mobile social workspace and surfaced stock-count and penalty-symbol accessible-name mismatches. They were corrected to include the visible content.

Physical drag, multi-touch, mobile keyboard, screen-reader, sound and safe-area observations need the device pass. Automated accessibility coverage samples gameplay and social states. It cannot establish every screen reader interaction or a comprehensive WCAG conformance claim. Professional quality and social comfort require participant observation. [Physical checklist](PHYSICAL_DEVICE_CHECKLIST.md) · [Browser specs](../../tests/browser) · [Captures](screenshots)

[Wide Okey table](screenshots/okey-standard-table-desktop-dark.png) · [Okey Aftergame](screenshots/okey-standard-aftergame-desktop-dark.png) · [20-card Renk hand at 320 px](screenshots/renk-expanded-20-card-mobile-dark.png) · [Renk deal and reconnect recording](screenshots/renk-deal-and-recovery.webm)
