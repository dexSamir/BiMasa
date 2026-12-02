import postgres, { type TransactionSql } from 'postgres';
import type { Profile } from '../../../packages/shared/src/index';
import type { SocialData } from './store';
import { verifiedDatabaseCa } from './database-ca';
import {recordPerformance, type PerformanceObserver} from './performance-metrics';

const formatVersion = 2;
const postgresOids = { bigint: 20, smallint: 21, text: 25 } as const;

type ProfilePreferences = Pick<Profile, 'avatarStyle' | 'chatTheme'>;
type StableProfile = Omit<Profile, keyof ProfilePreferences>;
type StableData = Pick<SocialData, 'authUsers' | 'friends' | 'blocks'> & {profiles: Record<string, StableProfile>};
type RuntimeData = Partial<SocialData> & {profilePreferences?: Record<string, ProfilePreferences>};
type ProfileRow = Omit<StableProfile, 'recentAllowed'> & { recent_allowed: boolean | null };
type AuthRow = { identity: string; player_id: string };
type FriendshipRow = { first_id: string; second_id: string; first_position: number; second_position: number };
type BlockRow = { blocker_id: string; blocked_id: string; position: number };
type StableRows = { profiles: ProfileRow[]; identities: AuthRow[]; friendships: FriendshipRow[]; blocks: BlockRow[] };
type Snapshot = StableRows & {
  format_version: number;
  revision: string;
  payload: Partial<SocialData>;
};

export type PostgresStore = {
  load(): Promise<Partial<SocialData> | undefined>;
  save(data: SocialData): Promise<void>;
  close(): Promise<void>;
};

function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[0-9A-Z_]{2,32}$/.test(code) ? code : undefined;
}

function startupError(error: unknown): Error {
  const code = errorCode(error);
  if (code === '42P01' || code === '3F000' || code === '42703') {
    return new Error('BiMasa database schema is missing or out of date. Apply the migrations in supabase/migrations.');
  }
  if (code === '42501') {
    return new Error('BiMasa database login needs the bimasa_runtime role.');
  }
  if (code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
    return new Error('Database TLS hostname verification failed. Use the exact session pooler hostname from Supabase Connect.');
  }
  if (code && ['SELF_SIGNED_CERT_IN_CHAIN', 'DEPTH_ZERO_SELF_SIGNED_CERT', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
    'UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID'].includes(code)) {
    return new Error(`Database TLS certificate verification failed (${code}). Check the pooler hostname and use the current CA downloaded from that Supabase project.`);
  }
  const diagnostic = code ? ` (${code})` : '';
  return new Error(`BiMasa could not open its database${diagnostic}. Check DATABASE_URL and database availability.`);
}

function stableRows(data: StableData): StableRows {
  const profiles = Object.values(data.profiles).map(({ recentAllowed, ...profile }) => ({
    ...profile, recent_allowed: recentAllowed ?? null,
  }));
  const identities = Object.entries(data.authUsers).map(([identity, player_id]) => ({ identity, player_id }));
  const friendships: FriendshipRow[] = [];
  for (const [player, friends] of Object.entries(data.friends)) {
    for (const [position, friend] of friends.entries()) {
      const partnerPosition = data.friends[friend]?.indexOf(player) ?? -1;
      if (player === friend || partnerPosition < 0) {
        throw new Error('BiMasa cannot save a friendship without two consenting participants.');
      }
      if (player < friend) {
        friendships.push({ first_id: player, second_id: friend, first_position: position, second_position: partnerPosition });
      }
    }
  }
  const blocks = Object.entries(data.blocks).flatMap(([blocker_id, players]) =>
    players.map((blocked_id, position) => ({ blocker_id, blocked_id, position })),
  );
  return { profiles, identities, friendships, blocks };
}

function stableData(rows: StableRows): StableData {
  const profiles = Object.fromEntries(rows.profiles.map(({ recent_allowed, ...profile }) => [
    profile.id, { ...profile, ...(recent_allowed === null ? {} : { recentAllowed: recent_allowed }) },
  ]));
  const authUsers = Object.fromEntries(rows.identities.map(row => [row.identity, row.player_id]));
  const orderedFriends = new Map<string, { player: string; position: number }[]>();
  const add = (id: string, player: string, position: number) => {
    const existing = orderedFriends.get(id) ?? [];
    existing.push({ player, position });
    orderedFriends.set(id, existing);
  };
  for (const { first_id, second_id, first_position, second_position } of rows.friendships) {
    add(first_id, second_id, first_position);
    add(second_id, first_id, second_position);
  }
  const friends = Object.fromEntries(Array.from(orderedFriends, ([id, entries]) => [
    id, entries.sort((a, b) => a.position - b.position).map(entry => entry.player),
  ]));
  const blocks: StableData['blocks'] = {};
  for (const row of [...rows.blocks].sort((a, b) => a.position - b.position)) {
    (blocks[row.blocker_id] ??= []).push(row.blocked_id);
  }
  return { profiles, authUsers, friends, blocks };
}

async function syncStableRows(tx: TransactionSql, rows: StableRows) {
  // The removed and incoming sets are disjoint. Constraints enforce valid edges to existing profiles.
  await tx`
    with incoming as materialized (
      select * from jsonb_populate_recordset(null::bimasa_private.player_profiles, ${JSON.stringify(rows.profiles)}::text::jsonb)
    ), removed as (
      delete from bimasa_private.player_profiles p
      where not exists (select from incoming i where i.id = p.id)
    )
    insert into bimasa_private.player_profiles as p (id, nickname, avatar, language, recent_allowed)
    select id, nickname, avatar, language, recent_allowed from incoming
    on conflict (id) do update
    set nickname = excluded.nickname, avatar = excluded.avatar, language = excluded.language, recent_allowed = excluded.recent_allowed
    where (p.nickname, p.avatar, p.language, p.recent_allowed) is distinct from
          (excluded.nickname, excluded.avatar, excluded.language, excluded.recent_allowed)
  `;
  await tx`
    with incoming as materialized (
      select * from jsonb_populate_recordset(null::bimasa_private.auth_identities, ${JSON.stringify(rows.identities)}::text::jsonb)
    ), removed as (
      delete from bimasa_private.auth_identities a
      where not exists (select from incoming i where i.identity = a.identity)
    )
    insert into bimasa_private.auth_identities as a (identity, player_id)
    select identity, player_id from incoming
    on conflict (identity) do update set player_id = excluded.player_id
    where a.player_id is distinct from excluded.player_id
  `;
  await tx`
    with incoming as materialized (
      select * from jsonb_populate_recordset(null::bimasa_private.friendships, ${JSON.stringify(rows.friendships)}::text::jsonb)
    ), removed as (
      delete from bimasa_private.friendships f
      where not exists (select from incoming i where i.first_id = f.first_id and i.second_id = f.second_id)
    )
    insert into bimasa_private.friendships as f (first_id, second_id, first_position, second_position)
    select first_id, second_id, first_position, second_position from incoming
    on conflict (first_id, second_id) do update
    set first_position = excluded.first_position, second_position = excluded.second_position
    where (f.first_position, f.second_position) is distinct from (excluded.first_position, excluded.second_position)
  `;
  await tx`
    with incoming as materialized (
      select * from jsonb_populate_recordset(null::bimasa_private.blocks, ${JSON.stringify(rows.blocks)}::text::jsonb)
    ), removed as (
      delete from bimasa_private.blocks b
      where not exists (select from incoming i where i.blocker_id = b.blocker_id and i.blocked_id = b.blocked_id)
    )
    insert into bimasa_private.blocks as b (blocker_id, blocked_id, position)
    select blocker_id, blocked_id, position from incoming
    on conflict (blocker_id, blocked_id) do update set position = excluded.position
    where b.position is distinct from excluded.position
  `;
}

export async function openPostgres(url: string, ca?: string, observe?: PerformanceObserver): Promise<PostgresStore> {
  let protocol: string;
  try {
    protocol = new URL(url).protocol;
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }
  if (protocol !== 'postgresql:' && protocol !== 'postgres:') {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  }

  const trustedCas = ca === undefined ? undefined : verifiedDatabaseCa(ca);
  let sql: ReturnType<typeof postgres>;
  try {
    sql = postgres(url, {
      ssl: trustedCas ? {ca: trustedCas, rejectUnauthorized: true} : undefined,
      max: 1,
      prepare: false,
      idle_timeout: 30,
      connect_timeout: 6,
      query_timeout: 10,
    });
  } catch {
    throw new Error('Database connection configuration is invalid. Check DATABASE_URL and remove local certificate file paths from the Render URL.');
  }

  let snapshot: Snapshot | undefined;
  try {
    [snapshot] = await sql<Snapshot[]>`
      select format_version, revision::text, payload,
        coalesce((select jsonb_agg(p order by p.id) from bimasa_private.player_profiles p), '[]') as profiles,
        coalesce((select jsonb_agg(a order by a.identity) from bimasa_private.auth_identities a), '[]') as identities,
        coalesce((select jsonb_agg(f order by f.first_id, f.second_id) from bimasa_private.friendships f), '[]') as friendships,
        coalesce((select jsonb_agg(b order by b.blocker_id, b.position) from bimasa_private.blocks b), '[]') as blocks
      from bimasa_private.runtime_snapshot
      where singleton
    `;
  } catch (error) {
    await sql.end({ timeout: 1 });
    throw startupError(error);
  }

  if (snapshot && snapshot.format_version !== 1 && snapshot.format_version !== formatVersion) {
    await sql.end({ timeout: 1 });
    throw new Error(`BiMasa cannot read database snapshot format ${snapshot.format_version}; expected 1 or ${formatVersion}.`);
  }

  let revision = snapshot?.revision;
  let runtimePayload = snapshot && JSON.stringify(snapshot.payload);
  let connections = snapshot?.format_version === formatVersion ? JSON.stringify(stableData(snapshot)) : undefined;
  let pending = Promise.resolve();
  let closing: Promise<void> | undefined;

  async function writeSnapshot(connection: typeof sql | TransactionSql, encoded: string) {
    // Known parameter types avoid a separate describe round trip with prepare: false.
    const format = connection.typed(formatVersion, postgresOids.smallint);
    const payload = connection.typed(encoded, postgresOids.text);
    const [updated] = revision === undefined
      ? await connection<{ revision: string }[]>`
          insert into bimasa_private.runtime_snapshot (format_version, revision, payload)
          values (${format}, 1, ${payload}::jsonb)
          on conflict (singleton) do nothing
          returning revision::text
        `
      : await connection<{ revision: string }[]>`
          update bimasa_private.runtime_snapshot
          set revision = revision + 1, format_version = ${format}, payload = ${payload}::jsonb, saved_at = now()
          where singleton and revision = ${connection.typed(revision, postgresOids.bigint)} and format_version in (1, ${format})
          returning revision::text
        `;
    return updated;
  }

  async function commit(encoded: string, stable: string) {
    let saved: { revision: string } | undefined;
    const rows = connections === stable ? undefined : stableRows(JSON.parse(stable) as StableData);
    const started = observe && performance.now();
    try {
      // A snapshot-only write commits in its implicit PostgreSQL transaction.
      // Changes to normalized rows still commit atomically with the snapshot.
      saved = rows
        ? await sql.begin(async tx => {
            const updated = await writeSnapshot(tx, encoded);
            if (updated) await syncStableRows(tx, rows);
            return updated;
          })
        : await writeSnapshot(sql, encoded);
    } catch (error) {
      const code = errorCode(error);
      // Database error details may contain the entire snapshot.
      throw new Error(`BiMasa could not save its database snapshot${code ? ` (${code})` : ''}.`);
    } finally {
      if (observe && started !== undefined) recordPerformance(observe, {kind: 'database', ms: performance.now() - started});
    }

    if (!saved) {
      throw new Error('BiMasa database snapshot was changed by another process. Stop the extra writer and restart from the saved snapshot.');
    }
    revision = saved.revision;
    runtimePayload = encoded;
    connections = stable;
  }

  return {
    async load() {
      await pending;
      if (runtimePayload === undefined) return undefined;
      const {profilePreferences, ...runtime} = JSON.parse(runtimePayload) as RuntimeData;
      if (connections === undefined) return runtime;
      const stable = JSON.parse(connections) as StableData;
      const profiles = Object.fromEntries(Object.entries(stable.profiles).map(([id, profile]) => [
        id, {...profile, ...profilePreferences?.[id]},
      ]));
      return {...runtime, ...stable, profiles};
    },

    async save(data) {
      if (closing) throw new Error('BiMasa database is closing.');
      const started = observe && performance.now();
      const { profiles, authUsers, friends, blocks, ...runtime } = data;
      const stableProfiles: StableData['profiles'] = {};
      const profilePreferences: NonNullable<RuntimeData['profilePreferences']> = {};
      for (const [id, {avatarStyle, chatTheme, ...profile}] of Object.entries(profiles)) {
        stableProfiles[id] = profile;
        if (avatarStyle || chatTheme) profilePreferences[id] = {avatarStyle, chatTheme};
      }
      const encoded = JSON.stringify({...runtime, ...(Object.keys(profilePreferences).length && {profilePreferences})});
      const stable = JSON.stringify({ profiles:stableProfiles, authUsers, friends, blocks });
      if (observe && started !== undefined) {
        recordPerformance(observe, {kind: 'serialize', ms: performance.now() - started, bytes: Buffer.byteLength(encoded)});
      }
      const writing = pending.then(() => commit(encoded, stable));
      pending = writing.catch(() => undefined);
      await writing;
    },

    close() {
      closing ??= pending.then(() => sql.end({ timeout: 5 }));
      return closing;
    },
  };
}
