-- The authoritative room and social state is saved together by one application node.
create schema bimasa_private;
revoke all on schema bimasa_private from public;

do $migration$
declare
  api_role text;
begin
  if not exists (select 1 from pg_catalog.pg_roles where rolname = 'bimasa_runtime') then
    create role bimasa_runtime nologin;
  elsif exists (
    select 1 from pg_catalog.pg_roles
    where rolname = 'bimasa_runtime' and (rolcanlogin or rolsuper or rolbypassrls or rolcreatedb or rolcreaterole)
  ) then
    raise exception 'The existing bimasa_runtime role has incompatible privileges';
  end if;

  foreach api_role in array array['anon', 'authenticated', 'service_role', 'authenticator'] loop
    if exists (select 1 from pg_catalog.pg_roles where rolname = api_role) then
      if pg_has_role(api_role, 'bimasa_runtime', 'MEMBER') then
        raise exception 'API role % must not be a member of bimasa_runtime', api_role;
      end if;
      execute format('revoke all on schema bimasa_private from %I', api_role);
    end if;
  end loop;
end
$migration$;

create table bimasa_private.runtime_snapshot (
  singleton boolean primary key default true check (singleton),
  format_version smallint not null check (format_version > 0),
  revision bigint not null check (revision > 0),
  payload jsonb not null check (jsonb_typeof(payload) = 'object'),
  saved_at timestamptz not null default now(),
  check (not (payload ? 'analytics') or jsonb_typeof(payload->'analytics') = 'array')
);

alter table bimasa_private.runtime_snapshot enable row level security;
alter table bimasa_private.runtime_snapshot force row level security;

create policy runtime_select on bimasa_private.runtime_snapshot
  for select to bimasa_runtime using (singleton);

create policy runtime_insert on bimasa_private.runtime_snapshot
  for insert to bimasa_runtime with check (singleton);

create policy runtime_update on bimasa_private.runtime_snapshot
  for update to bimasa_runtime using (singleton) with check (singleton);

create view bimasa_private.analytics_events with (security_invoker = true) as
select event.name, to_timestamp(event.time / 1000.0) as occurred_at, event.match as match_id
from bimasa_private.runtime_snapshot as snapshot
cross join lateral jsonb_to_recordset(coalesce(snapshot.payload->'analytics', '[]'::jsonb))
  as event(name text, time bigint, match text)
where event.name is not null and event.time is not null;

revoke all on all tables in schema bimasa_private from public;

do $migration$
declare
  api_role text;
begin
  foreach api_role in array array['anon', 'authenticated', 'service_role', 'authenticator'] loop
    if exists (select 1 from pg_catalog.pg_roles where rolname = api_role) then
      execute format('revoke all on all tables in schema bimasa_private from %I', api_role);
    end if;
  end loop;
end
$migration$;

grant usage on schema bimasa_private to bimasa_runtime;
grant select, insert, update on bimasa_private.runtime_snapshot to bimasa_runtime;
grant select on bimasa_private.analytics_events to bimasa_runtime;
