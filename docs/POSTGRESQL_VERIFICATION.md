# Isolated PostgreSQL verification — 2026-12-07

**Result: the PostgreSQL adapter/security verification gap is closed on PostgreSQL 17.12. Public release remains on hold for the other acceptance gates.** No application account or gated service was accessed.

## 1. Available local tooling

- PATH supplies Homebrew `psql`, `postgres`, `initdb`, `pg_ctl` and `pg_isready` from PostgreSQL **14.19**, below the required server minimum.
- Complete Homebrew server installations exist at `/opt/homebrew/Cellar/postgresql@17/17.12/bin` and `/opt/homebrew/Cellar/postgresql@18/18.3/bin`. Both server binaries executed their version checks successfully. Version 17.12 was selected explicitly, without changing PATH links or Homebrew services.
- `/Library/PostgreSQL/17` also exists; no server binary was found there during discovery. Its existing directories were left untouched. Postgres.app, Docker.app and OrbStack.app were absent.
- `/usr/local/bin/docker` remains a broken symlink to a missing Docker.app executable. Docker, Podman, Colima, nerdctl, Lima and Orb were not executable on PATH. No working container runtime was found or needed.

## 2. Selected method and isolation

Created a fresh, mode-0700 temporary cluster at `/tmp/bimasa-quality-pg-5th19n2l/data`. An unused port was selected by an OS-assigned loopback socket before startup. The server bound only to `127.0.0.1:54362`; Unix sockets were disabled. Explicit connection arguments and a sanitized environment prevented inherited production URLs, PG service files, passfiles or Supabase settings from selecting another database. Authentication used SCRAM and local synthetic fixture passwords only.

The database was named **`bimasa_quality_test`**, uniquely isolated by this fresh cluster and port. The test's exact name, loopback, empty-table and `BIMASA_TEST_DATABASE_DISPOSABLE=yes` safeguards remained intact. No existing database, cluster, runtime directory, credential or backup was used. The sandbox initially denied a loopback bind before initialization; the same authorized verification ran with approved local execution permissions. That empty first-attempt directory was also removed.

## 3. Actual PostgreSQL version

`SELECT version()` returned **PostgreSQL 17.12 (Homebrew), aarch64-apple-darwin25.6.0, 64-bit**. SQL confirmed database `bimasa_quality_test`, server address `127.0.0.1`, port `54362`, `listen_addresses=127.0.0.1` and empty `unix_socket_directories`.

## 4. Migration results

Created synthetic NOLOGIN roles `anon`, `authenticated`, `authenticator` and `service_role`. Applied the documented filename-order migration procedure with `psql -X -v ON_ERROR_STOP=1 --single-transaction`, one transaction per file:

| Migration | Result |
| --- | --- |
| `20261128124909_private_runtime_snapshot.sql` | Passed, exit 0 |
| `20261128125540_normalize_profiles_and_connections.sql` | Passed, exit 0 |
| `20261202000100_expand_avatar_catalog.sql` | Passed, exit 0 |

Created `bimasa_quality_app` as a LOGIN inheriting only the existing `bimasa_runtime` role. The application adapter never used the migration owner.

## 5. RLS/security policy results

`supabase/tests/private_runtime_snapshot.sql` **passed, exit 0**. It verified API-role denial of private relations, forced RLS, restricted runtime privileges, permitted runtime snapshot access, analytics projection/privacy, foreign keys and cascading cleanup. Its fixture transaction rolled back before the adapter test.

The adapter test additionally checked the actual runtime login: no superuser, BYPASSRLS, CREATEDB, CREATEROLE, private-schema CREATE, or snapshot DELETE/TRUNCATE/REFERENCES privileges, and membership in `bimasa_runtime`. These assertions passed without changing grants or policies.

## 6. Runtime recovery results

`vitest run supabase/tests/quality-runtime.test.ts` ran against the real adapter and restricted login: **1 test passed, 0 skipped, 0 failed**. No account or HTTP service was started.

| Required state/guarantee | Evidence |
| --- | --- |
| Committed recovery | Independent adapter reload deeply equaled the complete saved synthetic snapshot. |
| Stale writers | A writer opened before the commit was rejected with the existing fencing error. |
| Parti state and frozen rarity | Restored active game, versioned state and frozen rarity equaled the committed values. |
| Jury votes and deadlines | One actual eligible vote was saved with the jury still pending; vote submission preserved its deadline, and both survived recovery. |
| Pending late joins | Fourth player remained pending after recovery. |
| Caption state | Submitted caption state survived full snapshot equality; restored game retained `goygoy-3`. |
| Daily Seven | Started synthetic attempt and frozen definition/deadline survived full snapshot equality. |
| Public-profile claims | Private profile configuration and username claim survived full snapshot equality. |
| Rarity telemetry | Synthetic statistics survived full snapshot equality. |
| Push receipts | Synthetic receipt survived full snapshot equality; no provider was contacted. |
| Normalized profiles | Direct SQL verified all eight profile rows; format 2 snapshot payload excluded `profiles`. |
| Restricted permissions | Login privilege assertions and SQL security suite passed. |

Post-test SQL independently observed snapshot **format 2, revision 1, eight normalized profiles**. This is committed logical recovery, not a crash/power-loss, load, or hosted-provider certification.

## 7. Confirmed defects and changes

No implementation defect was found. The previous blocker was incomplete local-tool discovery: compatible native server tools were already installed despite Docker being unavailable.

Focused test coverage now saves a real partial jury vote and directly asserts login privileges and normalized profile storage. Production adapter code, persistence guarantees, safeguards and migrations were unchanged. Documentation now records the actual result and native-server option. Focused ESLint and repository TypeScript checking passed.

## 8. Remaining skipped checks

- Legacy `private-runtime.test.ts`, which starts the age-gated account service: unrun; reserved for authorized eligible testers.
- Real authenticated service acceptance, native mobile input/performance, human content/difficulty/pacing and moderation operations: still required as documented in [release readiness](RELEASE_READINESS.md).
- Actual Web Push provider delivery: unverified, optional and disabled by default.
- PostgreSQL 15/16/18, hosted Supabase/TLS and production deployment: not tested in this run. No general audit or full historical test campaign was repeated.

## 9. Cleanup and retained evidence

`pg_ctl -D` targeting only the new data directory stopped the disposable server successfully (exit 0). Its enclosing temporary directory and synthetic database were removed. A loopback connection probe confirmed the port closed. No existing cluster or runtime directory was stopped or removed.

Sanitized command results are retained outside the repository in `/tmp/bimasa-pg-verification-20261207`: `results.json`, version/isolation output, individual migration logs, `rls-security.log`, `runtime-recovery.log`, committed-state output and stop log. `verify.py` records the exact local orchestration with fixture-only credentials; it creates a new cluster on each invocation. Initial dirty-file hashes and snapshots of the three edited pre-existing files are retained there to verify preservation. Logs contain only synthetic test data; no production credentials were read or exported.

## 10. Updated release recommendation

The isolated PostgreSQL migration, security-policy and account-free adapter requirements **passed on PostgreSQL 17.12**. Continue restricted acceptance planning while keeping production feature controls off. Public release remains on hold until the separate eligible-tester, real-device, content and moderation gates pass. Persistence V2 was not implemented. No commit, push, deployment, installation, global symlink repair, credential rotation or production change occurred.

## Independent fresh-cluster rerun — 2026-12-07

Reconfirmed the installed PATH tools are 14.19 and the explicit Homebrew 17.12 and 18.3 server binaries execute. Used **17.12** again, with a newly initialized cluster at `/tmp/bimasa-quality-pg-3asj9jry/data`, loopback-only port **54764**, disabled Unix sockets, SCRAM fixture credentials and an allowlisted environment. The database name remained `bimasa_quality_test`; no existing cluster, production URL or Supabase connection was used. The sandbox initially blocked port allocation before initialization; approved local execution allowed the isolated run. The empty failed-attempt directory was removed separately.

- **Migrations:** all three files listed above passed in filename order, each with `ON_ERROR_STOP` and its own transaction.
- **RLS/security:** `private_runtime_snapshot.sql` passed and rolled back its fixtures.
- **Runtime recovery:** the unchanged `quality-runtime.test.ts` executed against the real adapter as `bimasa_quality_app`: **1 passed, 0 skipped, 0 failed**. Its existing assertions verified every state/permission item in section 6, including the partial jury vote, deadlines, frozen rarity and stale-writer rejection. Independent SQL observed format **2**, revision **1**, and **8** normalized profiles.
- **Defects:** none found; no application, migration, grant, policy or test changes were needed.
- **Cleanup:** `pg_ctl` stopped only the new cluster (exit 0); its directory and synthetic data were removed, and its port was confirmed closed.
- **Preservation:** hashes of all **1,479** source files and Git status were unchanged before this report-only addition. All pre-existing uncommitted work was preserved.

Sanitized rerun logs, orchestration, initial hashes and results are retained at [/tmp/bimasa-pg-reverification-20261207-0pqbyaky](/tmp/bimasa-pg-reverification-20261207-0pqbyaky), including [results.json](/tmp/bimasa-pg-reverification-20261207-0pqbyaky/results.json), [SQL policy output](/tmp/bimasa-pg-reverification-20261207-0pqbyaky/rls-security.log) and [adapter test output](/tmp/bimasa-pg-reverification-20261207-0pqbyaky/runtime-recovery.log). The separate skipped checks and release recommendation in sections 8 and 10 remain unchanged. No gated service was entered.
