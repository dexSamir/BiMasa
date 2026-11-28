\set ON_ERROR_STOP on

-- Run as the migration owner on a fresh disposable database.
begin;

do $test$
declare
  api_role text;
  relation text;
begin
  foreach api_role in array array['anon', 'authenticated', 'service_role', 'authenticator'] loop
    if not exists (select 1 from pg_catalog.pg_roles where rolname = api_role) then
      raise exception 'Missing API role % in test database', api_role;
    end if;

    if has_schema_privilege(api_role, 'bimasa_private', 'USAGE')
      or has_table_privilege(api_role, 'bimasa_private.runtime_snapshot', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
      or has_table_privilege(api_role, 'bimasa_private.analytics_events', 'SELECT')
    then
      raise exception '% has access to the private schema', api_role;
    end if;

    foreach relation in array array['player_profiles', 'auth_identities', 'friendships', 'blocks'] loop
      if has_table_privilege(api_role, 'bimasa_private.' || relation, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') then
        raise exception '% has access to %', api_role, relation;
      end if;
    end loop;
  end loop;

  foreach relation in array array['runtime_snapshot', 'player_profiles', 'auth_identities', 'friendships', 'blocks'] loop
    if not exists (
      select 1 from pg_catalog.pg_class
      where oid = ('bimasa_private.' || relation)::regclass and relrowsecurity and relforcerowsecurity
    ) then
      raise exception '% must enforce RLS', relation;
    end if;
  end loop;

  if has_table_privilege('bimasa_runtime', 'bimasa_private.runtime_snapshot', 'DELETE,TRUNCATE,REFERENCES')
    or has_schema_privilege('bimasa_runtime', 'bimasa_private', 'CREATE')
  then
    raise exception 'Runtime role has unnecessary privileges';
  end if;
end
$test$;

set local role anon;
do $test$
begin
  begin
    perform payload from bimasa_private.runtime_snapshot;
    raise exception 'Anonymous sessions can read private state';
  exception when insufficient_privilege then null;
  end;
end
$test$;

reset role;
set local role authenticated;
do $test$
begin
  begin
    insert into bimasa_private.runtime_snapshot(singleton, format_version, revision, payload)
    values (true, 1, 1, '{}');
    raise exception 'Authenticated sessions can replace private state';
  exception when insufficient_privilege then null;
  end;
end
$test$;

reset role;
set local role bimasa_runtime;
insert into bimasa_private.runtime_snapshot(singleton, format_version, revision, payload)
values (true, 1, 1, '{"dm":{"test":["PRIVATE"]},"analytics":[{"name":"match_completed","time":1760000000000,"match":"match-a"}]}');

update bimasa_private.runtime_snapshot
set revision = revision + 1
where singleton and revision = 1;

do $test$
begin
  if not exists (select 1 from bimasa_private.runtime_snapshot where singleton and revision = 2) then
    raise exception 'Runtime role cannot read or update its snapshot';
  end if;

  if not exists (select 1 from bimasa_private.analytics_events where name = 'match_completed' and match_id = 'match-a') then
    raise exception 'The analytics projection did not expose the event';
  end if;

  if exists (select 1 from bimasa_private.analytics_events where to_jsonb(analytics_events)::text like '%PRIVATE%') then
    raise exception 'The analytics projection exposed private data';
  end if;
end
$test$;

insert into bimasa_private.player_profiles (id, nickname, avatar, language)
values ('00000000-0000-0000-0000-000000000001', 'Kahveli Ayı', 'bear', 'tr'),
       ('00000000-0000-0000-0000-000000000002', 'Gece Kuşu', 'owl', 'tr');
insert into bimasa_private.auth_identities (identity, player_id)
values ('test-identity', '00000000-0000-0000-0000-000000000001');
insert into bimasa_private.friendships (first_id, second_id, first_position, second_position)
values ('00000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 0, 0);
insert into bimasa_private.blocks (blocker_id, blocked_id, position)
values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 0);

do $test$
begin
  begin
    insert into bimasa_private.auth_identities (identity, player_id)
    values ('invalid-identity', '00000000-0000-0000-0000-000000000003');
    raise exception 'The database accepted an identity for a missing profile';
  exception when foreign_key_violation then null;
  end;

  delete from bimasa_private.player_profiles where id = '00000000-0000-0000-0000-000000000001';
  if exists (select 1 from bimasa_private.auth_identities)
    or exists (select 1 from bimasa_private.friendships)
    or exists (select 1 from bimasa_private.blocks)
  then
    raise exception 'Deleting a profile retained a dangling social record';
  end if;
end
$test$;

rollback;
