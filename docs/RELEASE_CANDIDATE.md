# BiMasa release candidate checkpoint — 2026-12-07

**Prepared for manual Git checkpoint and restricted adult acceptance; not approved for public release.** All existing implementation work was preserved. This preparation changes documentation only; no features, refactoring, Persistence V2, installation, database connection, service account access, commit, push or deployment occurred.

Current branch: `master`. Base HEAD: `19b0d0eb1c092e36a2d25865fc521a5bac5fe2b5`. Git is 2.15.0; the staging command below passes an explicit argument list because this installation lacks `git add --pathspec-from-file`.

## Manifest and acceptance

- [Release manifest](RELEASE_MANIFEST.md): supported game/content identifiers, storage format, environment contract and rollback constraints.
- [Acceptance checklist](ACCEPTANCE_CHECKLIST.md): pending real multiplayer, native devices, moderation operations and human gameplay checks, owned by authorized eligible adult testers.
- [PostgreSQL evidence](POSTGRESQL_VERIFICATION.md): two successful isolated 17.12 runs, reused unchanged. No third verification run was performed.

## Final validation

| Check | Actual checkpoint result |
| --- | --- |
| `npm run lint` | Passed, exit 0. |
| `npm run typecheck` | Passed, exit 0. |
| `npm run build` | Passed, exit 0; built matching web/server artifacts under ignored `dist/`. |
| Focused account-free tests | 15 passed, 0 skipped, 0 failed across five files: release controls, curated compatibility, caption engine, Daily Seven and archive exclusions. |
| PostgreSQL migrations / RLS / adapter | Reused two successful 17.12 isolated runs; no relevant code changes. |
| Git safety | `git diff --check` passed; 95 candidate paths passed exclusions/credential-pattern checks; index empty. Runtime/generated-file ignore probes passed. |
| Documentation | `npm run check:docs` passed: 48 Markdown documents, local links verified. |
| Source archive | 1,479 allowlisted files; member verification passed. Final archive content scan and hash manifest retained with local evidence. |

The focused command was `node_modules/.bin/vitest run tests/release-features.test.ts packages/game-kelime/src/curated.test.ts packages/game-goygoy/src/writing.test.ts tests/daily-kelime.test.ts tests/archive.test.ts` in an allowlisted environment without inherited database/provider credentials. The secure server-factory check read only public configuration with in-process injection. It created no account, submitted no eligibility confirmation and opened no gated-service session. Full historical service/browser suites and the legacy gated PostgreSQL test were deliberately not run.

Earlier account-free multiplayer/component evidence remains as qualified in [release readiness](RELEASE_READINESS.md). Historical product/browser results are not new acceptance evidence. Local tools/dependencies were reused; build success is not an install-from-scratch or production-provider certification.

## Repository safety and evidence

The complete tracked delta and all nonignored untracked candidates were inventoried, including prior implementation, dependency/lockfile changes, tests, scripts and historical reports. No working implementation file was changed by this preparation. The manifest includes the existing Persistence V2 **proposal document only**, not an implementation.

The real Git index was empty at inspection and remains untouched. Candidate path/symlink/binary checks, bounded high-confidence credential-pattern scanning and runtime/generated-file ignore probes were performed without opening ignored runtime files. No sensitive runtime file, credential, private-user-data file or generated artifact was identified in the proposed staging set. This is a bounded source check, not exhaustive personal-data/secret detection.

Four historical logs are already tracked in HEAD: `docs/audit/multiplayer-probe.log`, `docs/v2/load-final-100.log`, `docs/v2/load-final-25.log`, `docs/v2/multiplayer-regression.log`. They contain historical test summaries, are unchanged, are not part of the staging delta and are excluded from source archives. They were preserved; this pass does not claim the entire repository has never tracked an artifact.

Sanitized logs, candidate inventory/hashes, initial/final status, preservation results, safety script and final source archive (`source-final.tar.gz`) are retained outside the repository at `/tmp/bimasa-release-candidate-b114vshe`. All 1,479 original file hashes were checked: only `PRODUCT_UPDATE.md`, `QUALITY_AUDIT.md` and `RELEASE_READINESS.md` changed, to clarify current status. Four release documents/path lists were added. The prior PostgreSQL evidence remains at the locations linked in its report. Temporary evidence paths are machine-local and not a durable CI artifact store.

## Manual staging and commit

The exact reviewed path list is [RELEASE_CANDIDATE_FILES.txt](RELEASE_CANDIDATE_FILES.txt). It intentionally includes the complete existing product implementation plus these checkpoint documents. No wildcard directory staging or force-add is needed. Recheck if any source changes after this checkpoint.

Run only after manual approval, from the repository root:

```sh
cd /Users/samirhebibov/Documents/BiMasa
git status --short
python3 -c 'from pathlib import Path; import subprocess; subprocess.run(["git","--literal-pathspecs","add","--",*Path("docs/RELEASE_CANDIDATE_FILES.txt").read_text().splitlines()],check=True)'
git diff --cached --check
python3 /tmp/bimasa-release-candidate-b114vshe/check-safety.py --index
git diff --cached --stat
git diff --cached --name-status
git diff --cached
git commit -m "chore(release): checkpoint product update for restricted acceptance"
```

Run these sequentially; stop on any failed check or unexpected staged content before the commit. The safety script checks index blob contents and exact membership in the reviewed list. Review the staged diff locally; do not paste credentials into shared logs. No push, tag or deployment is included. The proposed commit is a source checkpoint, not approval to enable production features.

## Release decision and rollback

Keep all five production controls off. Pending acceptance covers the real authenticated multiplayer stack, native mobile input/accessibility/performance, moderation operations and human discoverability/fairness/pacing. Actual push delivery and hosted crawlers remain unverified; keep those surfaces disabled unless their required acceptance passes.

Rollback requires a compatible reader for `kelime-2`, `goygoy-3` and `curated-1-*`, current moderation controls, snapshot formats and frozen Daily Seven state. Otherwise drain affected matches and preserve the daily resolver through its Istanbul reset, then validate remaining saved collections with the intended older reader. Stop the current writer before switching; preserve `SESSION_SECRET`, role/TLS configuration, matching assets and protected backups. Restoring an old backup loses accepted activity and requires a separate incident decision. See the [full rollback constraints](RELEASE_MANIFEST.md#rollback-constraints).

## Exact Git status

The final status is **45 modified tracked files, 50 untracked files, 0 staged files** (95 candidate paths). It is recorded exactly below; no paths are staged.

```text
 M .env.example
 M .gitignore
 M README.md
 M apps/server/src/accounts.ts
 M apps/server/src/game-room.ts
 M apps/server/src/index.ts
 M apps/server/src/moderation.ts
 M apps/server/src/performance-metrics.ts
 M apps/server/src/protocol.ts
 M apps/server/src/retention.ts
 M apps/server/src/rooms.ts
 M apps/server/src/server.ts
 M apps/server/src/social.ts
 M apps/server/src/store.ts
 M apps/web/index.html
 M apps/web/public/moderation.js
 M apps/web/public/sw.js
 M apps/web/src/App.tsx
 M apps/web/src/Conversation.tsx
 M apps/web/src/GoygoyBoard.tsx
 M apps/web/src/KelimeBoard.tsx
 M apps/web/src/Landing.tsx
 M apps/web/src/Lobby.tsx
 M apps/web/src/PlayerProfile.tsx
 M apps/web/src/ResultShare.tsx
 M apps/web/src/Table.tsx
 M apps/web/src/goygoy-copy.ts
 M apps/web/src/goygoy.css
 M apps/web/src/kelime-copy.ts
 M apps/web/src/kelime.css
 M apps/web/src/profile-copy.ts
 M apps/web/src/profile.css
 M apps/web/src/quick-play.ts
 M docs/ACTIVATION_UPGRADE_REPORT.md
 M docs/MOBILE_NATIVE_REPORT.md
 M docs/database.md
 M package-lock.json
 M package.json
 M packages/game-core/src/index.ts
 M packages/game-goygoy/src/index.ts
 M packages/game-kelime/src/index.ts
 M packages/shared/src/index.ts
 M tests/goygoy-staging.test.ts
 M tests/moderation.test.ts
 M tests/rooms.test.ts
?? apps/server/src/daily-kelime.ts
?? apps/server/src/kelime-telemetry.ts
?? apps/server/src/private-images.ts
?? apps/server/src/public-profile-actions.ts
?? apps/server/src/public-profiles.ts
?? apps/server/src/push.ts
?? apps/server/src/release-features.ts
?? apps/web/src/CardTower.tsx
?? apps/web/src/DailyKelime.tsx
?? apps/web/src/PublicProfile.tsx
?? apps/web/src/PublicProfileMenu.tsx
?? apps/web/src/PushSettings.tsx
?? apps/web/src/daily-kelime.css
?? apps/web/src/moment-card.ts
?? docs/ACCEPTANCE_CHECKLIST.md
?? docs/PERSISTENCE_V2_PROPOSAL.md
?? docs/POSTGRESQL_VERIFICATION.md
?? docs/PRODUCT_UPDATE.md
?? docs/QUALITY_AUDIT.md
?? docs/RELEASE_CANDIDATE.md
?? docs/RELEASE_CANDIDATE_FILES.txt
?? docs/RELEASE_MANIFEST.md
?? docs/RELEASE_READINESS.md
?? packages/game-goygoy/src/writing.test.ts
?? packages/game-kelime/src/curated.test.ts
?? packages/game-kelime/src/curated.ts
?? packages/game-kelime/src/normalize.ts
?? packages/game-kelime/src/party.test.ts
?? packages/game-kelime/src/party.ts
?? packages/game-kelime/src/rarity.ts
?? scripts/audit-kelime-quality.ts
?? scripts/benchmark-isolated-network.ts
?? scripts/benchmark-party.ts
?? scripts/check-doc-links.mjs
?? scripts/source-archive.py
?? supabase/tests/quality-runtime.test.ts
?? tests/archive.test.ts
?? tests/browser/product-update.e2e.ts
?? tests/daily-durability.test.ts
?? tests/daily-kelime.test.ts
?? tests/helpers/
?? tests/isolated-multiplayer.test.ts
?? tests/kelime-telemetry.test.ts
?? tests/party-integration.test.ts
?? tests/private-images.test.ts
?? tests/public-profile-actions.test.ts
?? tests/public-profiles.test.ts
?? tests/push.test.ts
?? tests/quality-audit-regressions.test.ts
?? tests/release-features.test.ts
```
