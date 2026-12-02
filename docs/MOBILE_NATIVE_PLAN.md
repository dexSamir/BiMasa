# Mobile gameplay and activation implementation plan

1. Add a document-scoped wake lock with a stored preference. Verify visibility, release, denial and cleanup. Put active matches on a recoverable route and guard deliberate exit through the same room-leave command. Verify router Back, cancellation, refresh and seat retention.
2. Keep the Section 22 table and rack layout. Add thumb-accessible actions backed by existing board handlers and test the requested viewports, rotation and keyboard.
3. Share the table-loading promise across entry points. Load game-specific boards by intent, handle stale chunks with an explicit recoverable refresh and measure the production bundles and local click paths.
4. Extend bound room invitations with explicit challenge creation and acceptance. Verify replay, onboarding, final-seat contention, unavailable links and privacy.
5. Add a table-wide beginner timing preference to the existing matcher and snapshots. Reuse practice assistance and require consent for a standard-speed fallback. Verify matching, timing and restart compatibility.
6. Add a motion-aware homepage demonstration and preserve consent-based live spectating. Extend the installation surface for iOS and retain the static-only service worker policy.
7. Run the baseline and new regression tests, a disposable PostgreSQL 17 run and production-build benchmarks. Record evidence, deployment steps and physical-device limits in the engineering report.
