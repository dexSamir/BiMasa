# Database and persistence

BiMasa runs locally with an atomically replaced JSON state file in `BIMASA_DATA_DIR`. A persistent deployment can instead set `DATABASE_URL` to use PostgreSQL 15 or newer. Both adapters preserve guest profiles, private rooms, match state and action IDs, chat, friendships, blocks, moderation records and bounded analytics. Supabase Auth credentials and the PostgreSQL connection string are configured independently.

## Apply the migration

1. Create a dedicated PostgreSQL database or choose the intended Supabase project. Confirm the target before applying changes. Back up the target first if it already contains data.
2. Apply the SQL files in [supabase/migrations](../supabase/migrations) in filename order. Use a migration owner with schema and role creation permissions. For a project managed by the Supabase CLI, review the migrations on a development branch before promoting them. For plain PostgreSQL or a fresh Supabase project managed with `psql`, apply each file once and record its filename in your release log.

   ```bash
   for migration in supabase/migrations/*.sql; do
     psql "$BIMASA_MIGRATION_DATABASE_URL" -X -v ON_ERROR_STOP=1 --single-transaction \
       -f "$migration" || exit 1
   done
   ```

3. Create a dedicated login as the database administrator and enter its password at the interactive prompt.

   ```sql
   create role bimasa_app login in role bimasa_runtime;
   \password bimasa_app
   ```

4. Set `DATABASE_URL` in the server's secret environment. Use the runtime login and either a direct connection or the Supabase session pooler. For hosted TLS, use `sslmode=verify-full` and trust the database's certificate chain. The runtime login is a database credential. Keep it and the migration credential out of frontend variables, logs and source control. [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres) · [Supabase database roles](https://supabase.com/docs/guides/database/postgres/roles)
5. Start one application instance for this database. Keep `SESSION_SECRET` stable across restarts to preserve signed browser sessions. The first use of an empty database begins with empty state. Changing backends does not automatically import a local JSON file.

## Storage and access

- `bimasa_private.runtime_snapshot` stores authoritative rooms, game state, chat, reports and short-lived social data as one versioned JSONB document. `player_profiles`, `auth_identities`, `friendships` and `blocks` are private relations with foreign keys. A friendship occupies one unordered pair row. A block is directional.
- One transaction advances the snapshot revision and updates normalized rows as needed. Old version 1 snapshots remain readable after both migrations. On the next successful save, the server writes the four stable collections to their tables and advances the snapshot to version 2. Stop the old app instance before upgrading. A stale writer fails instead of overwriting a newer snapshot. A failed save makes the server report unhealthy until it restarts from the last committed state.
- The runtime login inherits schema usage and the permissions required to maintain state. RLS is forced. The API roles and PUBLIC have no grants to the schema or its objects. Keep `bimasa_private` out of the Supabase Data API exposed-schema list. The browser obtains only the authenticated room and conversation projections from the application server.
- `bimasa_private.analytics_events` is a read-only, security-invoker view with event name, timestamp and match ID. It exposes no profile fields, hand data or message content.
- Room history is capped at 200 messages and expires with the room. Direct history is capped at 300 messages per conversation and pruned after 30 days. Hiding a direct conversation marks a boundary for that person's view. Reports retain the referenced message and report metadata for up to 90 days. Apply compatible retention and access controls to any backups.
- Snapshot writes and room coordination assume a single active node. Before adding replicas, move to coordinated room ownership with per-room revisions and separate append-only events. Move durable chat and analytics into indexed relations as their volume grows.

## Measure aftergame participation

Run this with the backend database login, or route the aggregate through an internal reporting job. The event window is bounded by the latest 10,000 recorded events.

```sql
with completed as (
  select match_id, min(occurred_at) as finished_at
  from bimasa_private.analytics_events
  where name = 'match_completed' and match_id is not null
  group by match_id
), continued as (
  select c.match_id
  from completed c
  where exists (
    select 1
    from bimasa_private.analytics_events e
    where e.match_id = c.match_id
      and e.occurred_at >= c.finished_at
      and e.name in ('aftergame_conversation_started', 'mutual_match', 'rematch_accepted')
  )
)
select
  count(*) as completed_matches,
  count(continued.match_id) as continued_matches,
  round(100.0 * count(continued.match_id) / nullif(count(*), 0), 1) as continued_percent
from completed
left join continued using (match_id);
```

## Verify on a disposable database

Local verification status (**2026-12-07**): all three migrations, the SQL security policy suite and the account-free real adapter test passed on a disposable Homebrew PostgreSQL **17.12** cluster using the restricted runtime login. The instance and synthetic data were removed. Docker remains unavailable but is not required. See [verification evidence and remaining gates](POSTGRESQL_VERIFICATION.md).

The PostgreSQL tests are opt-in: `BIMASA_TEST_DATABASE_URL` is intentionally unset in ordinary local runs. Never copy `DATABASE_URL` into it. The existing `private-runtime.test.ts` starts the account service and submits its 18+ confirmation; that flow was not run in the quality audit. Its coverage is legacy guest/profile/card-game recovery and stale-writer rejection, not complete coverage of the product update.

Use a new, disposable local PostgreSQL cluster with **no production mount, credentials, dump, or external network connection**. Native PostgreSQL 15+ server tools are also supported: create a private temporary directory outside the repository with `mktemp -d`, initialize a new data subdirectory with `initdb`, and start it with `pg_ctl -D "$temporary_data_directory" -o "-h 127.0.0.1 -p $unused_port -k ''" -w start`. Use fixture-only SCRAM credentials, a sanitized environment without inherited database URLs/PG connection settings, and the exact database name `bimasa_quality_test` in this unique cluster. Never start or reuse a Homebrew service or an existing data directory. Create the fixture roles below through explicit `psql -X -h 127.0.0.1 -p "$unused_port" -U postgres -d bimasa_quality_test` arguments, apply migrations with the procedure above, then run the same SQL and restricted-login adapter tests below. Stop only that data directory with `pg_ctl -D "$temporary_data_directory" -m fast -w stop` before removing its enclosing temporary directory. Confirm the disposable port is closed.

The following alternative is for a developer with Docker and `psql` already installed. It creates no persistent volume and binds only to loopback. The password below is a disposable local fixture value.

```bash
docker run --rm --name bimasa-quality-pg \
  -e POSTGRES_DB=bimasa_quality_test -e POSTGRES_PASSWORD=local-fixture-only \
  -p 127.0.0.1:55439:5432 postgres:15
```

In a separate shell, wait until `docker exec bimasa-quality-pg pg_isready -U postgres -d bimasa_quality_test` succeeds. Keep all database commands inside that named container so inherited production URLs cannot select a target:

```bash
docker exec -i bimasa-quality-pg psql -X -U postgres -d bimasa_quality_test -v ON_ERROR_STOP=1 <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role authenticator nologin;
create role service_role nologin;
SQL
for migration in supabase/migrations/*.sql; do
  docker exec -i bimasa-quality-pg psql -X -U postgres -d bimasa_quality_test \
    -v ON_ERROR_STOP=1 --single-transaction < "$migration" || exit 1
done
docker exec -i bimasa-quality-pg psql -X -U postgres -d bimasa_quality_test -v ON_ERROR_STOP=1 <<'SQL'
create role bimasa_quality_app login password 'local-runtime-fixture-only' in role bimasa_runtime;
SQL
docker exec -i bimasa-quality-pg psql -X -U postgres -d bimasa_quality_test \
  -v ON_ERROR_STOP=1 < supabase/tests/private_runtime_snapshot.sql
```

The SQL policy test rolls back its rows. Run the account-free adapter test with the restricted runtime login, never the migration owner:

```bash
env -u DATABASE_URL -u BIMASA_MIGRATION_DATABASE_URL \
  BIMASA_TEST_DATABASE_DISPOSABLE=yes \
  BIMASA_TEST_DATABASE_URL=postgresql://bimasa_quality_app:local-runtime-fixture-only@127.0.0.1:55439/bimasa_quality_test \
  npx vitest run supabase/tests/quality-runtime.test.ts
```

This test refuses non-loopback URLs, a different database name, missing disposable acknowledgement, or populated snapshot/profile tables. It also asserts that the runtime login has no superuser, BYPASSRLS, role/database creation, private-schema creation or destructive snapshot permissions. It tests synthetic Parti jury votes/frozen rarity/deadline/pending joins, caption state, daily deadlines, private public-profile claims, rarity telemetry, push receipts, normalized profiles and stale writers. It opens no account or HTTP service. It **passed against PostgreSQL 17.12 on 2026-12-07**; an unset URL still skips it. The legacy service integration remains a separate, age-gated verification gap.

Stop the container with `docker stop bimasa-quality-pg`; `--rm` removes it. Start a fresh container before another run because the adapter test deliberately leaves committed synthetic state behind. Do not delete rows or reset schemas in an existing database to make a test pass. Do not load production backups into this fixture. A separate hosted project would need independently verified project identity, credentials and isolation; the local-only test intentionally rejects it.

## Closed beta engagement funnel

Use event counts and, where present, distinct match IDs. The first rows describe events, not unique persons. Query the protected analytics view only. Synthetic tests must use a separate database or local fixture and are excluded by deployment separation rather than by interpreting their content.

```sql
select name, count(*) as events, count(distinct match_id) as tables
from bimasa_private.analytics_events
where name in (
  'first_visit', 'landing_visit', 'game_selected', 'matchmaking_started', 'match_found',
  'match_completed', 'first_message_sent', 'aftergame_participation',
  'aftergame_conversation_started', 'rematch_accepted', 'mutual_match',
  'repeat_play_another_day', 'voluntary_referral_redeemed'
)
group by name;
```

A repeat-play event uses a bounded previous UTC play day kept in private runtime state. It exports neither the player identifier nor message content. The referral event counts successful join-link redemptions, not clipboard copies, unique recipients or acquired users.
