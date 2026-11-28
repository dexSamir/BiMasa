create table bimasa_private.player_profiles (
  id uuid primary key,
  nickname text not null check (char_length(nickname) between 2 and 24),
  avatar text not null check (avatar in ('fox', 'panda', 'owl', 'cat', 'bear', 'rabbit')),
  language text not null check (language in ('tr', 'az', 'en')),
  recent_allowed boolean
);

create table bimasa_private.auth_identities (
  identity text primary key check (char_length(identity) between 1 and 128),
  player_id uuid not null references bimasa_private.player_profiles(id) on delete cascade
);
create index auth_identities_player_idx on bimasa_private.auth_identities(player_id);

create table bimasa_private.friendships (
  first_id uuid not null references bimasa_private.player_profiles(id) on delete cascade,
  second_id uuid not null references bimasa_private.player_profiles(id) on delete cascade,
  first_position integer not null check (first_position >= 0),
  second_position integer not null check (second_position >= 0),
  primary key (first_id, second_id),
  check (first_id < second_id)
);
create index friendships_second_idx on bimasa_private.friendships(second_id);

create table bimasa_private.blocks (
  blocker_id uuid not null references bimasa_private.player_profiles(id) on delete cascade,
  blocked_id uuid not null references bimasa_private.player_profiles(id) on delete cascade,
  position integer not null check (position >= 0),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on bimasa_private.blocks(blocked_id);

do $migration$
declare
  relation text;
  api_role text;
begin
  foreach relation in array array['player_profiles', 'auth_identities', 'friendships', 'blocks'] loop
    execute format('revoke all on bimasa_private.%I from public', relation);
    foreach api_role in array array['anon', 'authenticated', 'service_role', 'authenticator'] loop
      if exists (select 1 from pg_catalog.pg_roles where rolname = api_role) then
        execute format('revoke all on bimasa_private.%I from %I', relation, api_role);
      end if;
    end loop;
    execute format('alter table bimasa_private.%I enable row level security', relation);
    execute format('alter table bimasa_private.%I force row level security', relation);
    execute format('create policy runtime_access on bimasa_private.%I for all to bimasa_runtime using (true) with check (true)', relation);
    execute format('grant select, insert, update, delete on bimasa_private.%I to bimasa_runtime', relation);
  end loop;
end
$migration$;

-- The app migrates a version 1 snapshot to normalized rows on its next save.
-- The revision, new snapshot, and corresponding rows are committed together.
