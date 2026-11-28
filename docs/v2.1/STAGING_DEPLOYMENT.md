# Private staging deployment

Use a single Node 22.13+ server behind a TLS proxy and a dedicated PostgreSQL 17 database. Provision a private DNS name and certificate, allow inbound HTTPS and bind Node to loopback if proxy and application share a host. Restrict PostgreSQL to the application and migration operators. Keep the private schema outside any exposed Data API list. No staging host was deployed during this phase. Local smoke checks confirmed healthy and ready responses and a fail-closed production startup with the public origin missing.

## Install and migrate

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
for migration in supabase/migrations/*.sql; do
  psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction -f "$migration" || exit 1
done
```

Follow the [database guide](../database.md#apply-the-migration) for roles. Create a login that inherits `bimasa_runtime` and set its password through the database client. Use a trusted database certificate chain and `sslmode=verify-full` over the network. Provision the named moderator using the [operator procedure](../v2/MODERATION_OPERATIONS.md).

The process supervisor supplies `NODE_ENV=production`, `HOST=127.0.0.1`, `PORT=3001`, `PUBLIC_ORIGIN` as the exact HTTPS origin without a trailing slash, `TRUST_PROXY=127.0.0.1` when applicable, `DATABASE_URL`, `SESSION_SECRET`, `BETA_INVITE` and `MODERATOR_ACCOUNTS`. Use at least 32 characters for the session secret and 24–256 for the invite. Generate the secrets in the approved secret store and keep the session secret stable across a normal restart. Enable `BETA_FEEDBACK=true` for the cohort if approved and leave `SUPABASE_GOOGLE=false` and `BETA_RISK_VERIFY=false` for guest-only admission. Run `npm start` from the deployment root. [Environment template](../../.env.example)

## Proxy and startup validation

An nginx upstream location needs HTTP/1.1, preserved host and forwarded protocol, and the upgrade headers. Define the following map in the nginx HTTP context and put the location inside the HTTPS server block.

```nginx
map $http_upgrade $connection_upgrade {
  default upgrade;
  '' close;
}
location / {
  proxy_pass http://127.0.0.1:3001;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection $connection_upgrade;
  proxy_read_timeout 75s;
}
```

Supply DNS, the certificate and TLS policy separately. Check `/api/health` and `/api/ready` over TLS. Confirm a synthetic invited guest receives a secure session cookie, the upgrade returns 101, reconnect preserves the session, and the moderation console requires authorized login. Rotate the synthetic invite and verify the retired value. Check application and proxy log samples for session, invite, authorization and content exposure before allowing real traffic. Keep redaction and access controls on both log sources. Configure graceful service termination with SIGTERM and enough supervisor time to close connections and finish pending writes. Remove a draining instance from routing when readiness fails.

## Backup and rollback

```bash
pg_dump -Fc --file=bimasa.backup "$BIMASA_MIGRATION_DATABASE_URL"
pg_restore --exit-on-error --dbname="$BIMASA_RESTORE_DATABASE_URL" bimasa.backup
```

Re-create the required roles in the isolated restore target first and verify policy, restart and state continuity there. Encrypt backup material and align retention with moderation evidence and deletion policy. Stop admission and the active writer before a database rollback. Use the prior build with its compatible snapshot or restore the pre-upgrade backup with explicit acceptance of data loss since the backup. Verify health, readiness, room recovery and authorized admission before re-enabling invites. Hosted TLS, cookies, OAuth, proxy behavior and restore remain acceptance checks for the project owner.
