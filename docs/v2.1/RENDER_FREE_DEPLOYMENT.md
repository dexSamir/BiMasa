# BiMasa on Render Free and Supabase Free

Deploy for invited staging. The Render URL is internet reachable. The beta invite protects admission, named moderator login protects the review console, and Google OAuth remains disabled.

## 1. Confirm the $0 limits

- Create or use a **Render Hobby workspace without a payment method**. Verify **Free** compute before confirming. One service gets 512 MB RAM and 0.1 CPU. The workspace includes 750 free instance hours, 5 GB outbound bandwidth and 500 Starter build minutes per month. With no payment method, exceeding bandwidth suspends service and exceeding build minutes pauses new builds. External database traffic and outbound WebSocket messages use bandwidth. A free service can sleep after 15 minutes idle, take about a minute to wake, and restart without notice. [Free services](https://render.com/docs/free) · [Billing FAQ](https://render.com/docs/faq) · [Outbound bandwidth](https://render.com/docs/outbound-bandwidth) · [Build minutes](https://render.com/docs/build-pipeline)
- Create a project in a **Supabase Free organization**. The plan includes two active projects, a 500 MB database limit per project and 5 GB of uncached egress. Low activity over a week can pause a Free project. Use manual logical backups and keep usage below quota. In the two dashboards, review Billing and Usage before inviting more players. [Supabase pricing](https://supabase.com/pricing) · [Project pausing](https://supabase.com/docs/guides/platform/free-project-pausing) · [Backups](https://supabase.com/docs/guides/platform/backups)
- Use the default `.onrender.com` URL with managed HTTPS. The Blueprint provisions one free web service in Frankfurt. Choose a nearby Supabase Free region if available. Skip paid add-ons, keep-alive services, preview services and custom domains. Begin with one invited table and observe CPU, memory, reconnects, database size and usage before expanding the cohort. [Render compute](https://render.com/docs/compute-plans) · [WebSockets](https://render.com/docs/websocket)

## 2. Prepare Supabase before starting Render

In Supabase, open **Connect → Session pooler**, copy the host and project reference, and download the CA from **Database Settings → SSL Configuration**. Enable SSL enforcement. Use port `5432` and the shared session pooler for IPv4. The admin login is `postgres.<PROJECT_REF>` and the app login will be `bimasa_app.<PROJECT_REF>`. Copy the actual pooler hostname, including its index, from the dashboard. Keep `bimasa_private` out of the Data API exposed-schema list. [Connection modes and custom logins](https://supabase.com/docs/guides/database/connecting-to-postgres) · [SSL enforcement](https://supabase.com/docs/guides/platform/ssl-enforcement)

On your machine, put the administrator connection string in `BIMASA_MIGRATION_DATABASE_URL` for the session using your password manager. Include `sslmode=verify-full&sslrootcert=/absolute/path/to/the-downloaded-ca.cer` and percent-encode reserved URL characters. Keep the administrator URI in your terminal environment only while operating the database, and out of Render and Git. Never paste it into a command history, chat or issue.

Run these from the project root against the intended **empty staging project**, one time. Check the project reference and PostgreSQL major version before applying SQL. The local compatibility check used PostgreSQL 17. Use version 15 or newer. The SQL assertions roll back their fixture writes. If a migration fails, stop and inspect the error without adding privileges to the runtime role or API roles.

```bash
(
set -e
psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -c 'show server_version_num' -c 'select current_user, current_database()'
for migration in supabase/migrations/*.sql; do
  psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 -1 -f "$migration"
done
psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -f supabase/tests/private_runtime_snapshot.sql
)
```

After both migrations and assertions pass, open `psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1` and provision the app login in the interactive client.

```sql
create role bimasa_app login inherit nocreatedb nocreaterole nobypassrls in role bimasa_runtime;
\password bimasa_app
```

Generate a different strong password for that login and enter it at the prompt. Verify its privileges through the session pooler by connecting as `bimasa_app.<PROJECT_REF>` with verified TLS. Run `select current_user, count(*) from bimasa_private.runtime_snapshot;` and expect a successful query. Keep the existing migrations in Git and record which files were applied. [Database design and policies](../database.md)

## 3. Push to a private GitHub repository and deploy

1. Sign in to GitHub and open the configured [BiMasa repository](https://github.com/dexSamir/BiMasa). Verify its visibility is **Private**. Create an empty private repository if it does not exist. If the remote already has commits, fetch and integrate them before pushing. From the project root, review `git status --short --ignored`, run `git add --all` after reviewing the changes, and inspect `git diff --cached --stat` and `git ls-files`. Confirm the index excludes local state, credential outputs, backups and environment files other than the template. Run `git commit -m "Prepare BiMasa for invite-only staging"` and `git push -u origin HEAD`.
2. Generate a random session signing secret of at least 32 characters and a separate random invitation of 24–256 characters in your password manager. Generate a named moderator admin entry locally by piping its password from your password manager into `npm exec -- tsx scripts/moderator-credential.ts operator-id "Display name" admin`. Store the resulting entry in the `MODERATOR_ACCOUNTS` JSON array. [Moderator provisioning](../v2/MODERATION_OPERATIONS.md#provision-and-rotate-moderator-access)
3. In [Render](https://dashboard.render.com/) choose **New → Blueprint**, authorize the GitHub integration for this private repository, select the reviewed branch, and use `render.yaml`. Confirm the preview shows exactly one **Free** web service. Enter the environment values below and deploy. Use the single-line Base64 CA value below to avoid dashboard newline conversion. The assigned URL supplies the exact allowed origin. [Render Blueprint spec](https://render.com/docs/blueprint-spec) · [Environment variables](https://render.com/docs/environment-variables)
4. Keep automatic deployment off and keep one writer. Render's ordinary redeploy can overlap old and new processes. Schedule downtime, finish active games and stop the old writer before starting a replacement. For Free, use the dashboard suspend/resume controls where available and confirm the old process is stopped before an update. The database revision check rejects stale saves if a replacement overlaps. Keep the signing secret stable across ordinary restarts. [Render deploy lifecycle](https://render.com/docs/deploys)

### Environment values

| Set by | Variable | Value |
|---|---|---|
| You in Render | `DATABASE_URL` | `postgresql://bimasa_app.<PROJECT_REF>:<URL_ENCODED_RUNTIME_PASSWORD>@<SESSION_POOLER_HOST>:5432/postgres?sslmode=verify-full` |
| You in Render | `DATABASE_CA_CERT_BASE64` | Single-line Base64 encoding of the entire downloaded Supabase CA PEM |
| You in Render | `SESSION_SECRET` | Stable random signing secret |
| You in Render | `BETA_INVITE` | Separate random invite |
| You in Render | `MODERATOR_ACCOUNTS` | JSON array containing at least one named admin |
| Blueprint | `NODE_ENV`, `HOST` | `production`, `0.0.0.0` |
| Blueprint | `NODE_VERSION`, `SKIP_INSTALL_DEPS` | `>=22.13.0 <23.0.0`, `true` |
| Blueprint | `NODE_OPTIONS` | `--max-old-space-size=320` to leave headroom for native memory and buffers |
| Blueprint | `BETA_FEEDBACK`, `SUPABASE_GOOGLE`, `BETA_RISK_VERIFY` | `true`, `false`, `false` |
| Render | `PORT`, `RENDER`, `RENDER_EXTERNAL_URL` | Platform port, platform marker and assigned HTTPS origin |
| Your local terminal | `BIMASA_MIGRATION_DATABASE_URL` | Admin URI for SQL and backup operations only |

On macOS, copy the encoded CA to your clipboard and paste it into `DATABASE_CA_CERT_BASE64`:

```zsh
base64 < "$HOME/Downloads/Bimasa_certificate.crt" | tr -d '\r\n' | pbcopy
```

For an existing Render service, remove the old `DATABASE_CA_CERT` entry when setting `DATABASE_CA_CERT_BASE64`. Use either variable exclusively. Raw PEM with real or literal escaped line breaks still works in `DATABASE_CA_CERT`. The `DATABASE_URL` can retain `?sslmode=verify-full`. Leave any local `sslrootcert` file path out of that URL. Use the exact DNS hostname shown in the Supabase Session pooler panel. The driver uses the validated CA and checks the hostname.

Leave `PUBLIC_ORIGIN` unset to use the Render URL. Leave `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `GOOGLE_OAUTH_VERIFIED` unset for guest-only staging. Leave `TRUST_PROXY` unset to keep the conservative proxy default. Verify invite and guest throttling through the hosted proxy before opening the cohort, since anonymous requests can share the proxy IP bucket. Leave `BIMASA_DATA_DIR`, `WEB_ROOT`, `TURN_MS` and `RECONNECT_GRACE_MS` unset to use the existing defaults. Production startup requires PostgreSQL and renders the static build, API and Socket.IO from the same origin. The database adapter uses one connection and authenticated TLS. No durable data is written to Render's filesystem.

## 4. Verify staging using synthetic guests

- Confirm HTTPS and the certificate in a real browser. Check `GET /api/health` and `GET /api/ready` return HTTP 200. Check a clean browser cannot create a guest before using an invite. Verify the beta and session cookies are Secure and HttpOnly and the invite never appears in a URL.
- With separate browser contexts, start a private game and record the table, board version and an accepted turn. In DevTools confirm the same-origin `wss` connection upgrades with status 101. Take one browser offline briefly and restore it. Then restart the hosted service in a maintenance window, reconnect and verify persisted profile, room, accepted moves and private hands. Record any cold start or case that exceeds the reconnect grace period.
- Sign in as the named moderator at `/moderation.html`, test revocation with a synthetic account, and submit optional feedback after an eligible completed match. Rotate the test invitation before onboarding anyone. Inspect only redacted logs.
- Run an encrypted local backup and restore drill before sharing invitations. Use a protected directory outside Git. Restore to a disposable local database with the prerequisite roles, or to a separate available Free project after confirming the target is empty and under your two-project allowance. Never restore over active staging during the drill.

```bash
umask 077
pg_dump --schema=bimasa_private --format=custom --file="$BIMASA_BACKUP_FILE" "$BIMASA_MIGRATION_DATABASE_URL"
pg_restore --exit-on-error --single-transaction --dbname="$BIMASA_RESTORE_DATABASE_URL" "$BIMASA_BACKUP_FILE"
```

Set `BIMASA_BACKUP_FILE` to a protected absolute path and `BIMASA_RESTORE_DATABASE_URL` to a separate administrative connection. On the restore target, verify restricted grants, the latest snapshot revision and expected profile count, then start an isolated app against its dedicated runtime login and test recovery. These backups contain private game, chat and moderation state. Keep only encrypted copies and apply the retention policy. [Retention and recovery](../database.md)

Hosted checks require your GitHub and Render authorization, Supabase project and dashboard secrets. Keep access limited to synthetic guests until the hosted checks and existing physical-device and moderation gates pass. [Closed beta plan](CLOSED_BETA_PLAN.md) · [Physical device checklist](PHYSICAL_DEVICE_CHECKLIST.md)

## Local preflight

Lint, strict TypeScript, the production build, 104 Vitest cases and 16 Playwright cases passed. Both migrations and SQL policy checks passed on disposable PostgreSQL 17. A restricted login restored a persisted synthetic profile from a logical backup. The Render-style process served the frontend and both health routes, required an invite and issued a Secure, HttpOnly invite cookie. The database client rejected a certificate hostname mismatch. Local YAML checks passed. Render's provider-side Blueprint validator requires an authenticated workspace.
