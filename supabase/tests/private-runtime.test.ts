import { describe, expect, it } from 'vitest';
import postgres from 'postgres';
import {io} from 'socket.io-client';
import { openPostgres } from '../../apps/server/src/postgres';
import { createServer } from '../../apps/server/src/server';
import type {Ack, Command, SessionView} from '../../packages/shared/src';

const url = process.env.BIMASA_TEST_DATABASE_URL;
const secret = 'isolated-postgres-integration-test-signing-secret';

describe.skipIf(!url)('PostgreSQL runtime persistence', () => {
  it('restores a real guest across server restarts and rejects a stale writer', async () => {
    const database = await openPostgres(url!);
    const stale = await openPostgres(url!);
    try {
      expect(await database.load()).toBeUndefined();
      const app = await createServer({ database, secret });
      let cookie: string;
      let guestId: string;
      let roomId: string;
      let hand: string[];
      const avatarStyle = {background:'ocean',expression:'wink'};
      const chatTheme = {preset:'lavender',pattern:'dots',accent:'#663399'};
      try {
        const response = await app.inject({ method: 'POST', url: '/api/guest', payload: { adult: true } });
        expect(response.statusCode).toBe(200);
        const sessionCookie = response.cookies[0]!;
        cookie = `${sessionCookie.name}=${sessionCookie.value}`;
        guestId = response.json().profile.id;
        const updated = await app.inject({
          method: 'POST', url: '/api/profile', headers: { cookie },
          payload: { nickname: 'Kahveli Baykuş', avatar: 'robot', avatarStyle, language: 'tr' },
        });
        expect(updated.statusCode).toBe(200);
        const theme = await app.inject({method:'POST',url:'/api/profile/chat-theme',headers:{cookie},payload:chatTheme});
        expect(theme.statusCode).toBe(200);
        const origin = await app.listen({host:'127.0.0.1', port:0});
        const socket = io(origin,{transports:['websocket'],extraHeaders:{cookie},forceNew:true});
        const command: Command = {type:'room.practice',game:'goygoy',mode:'trio',chat:false,language:'tr',length:'quick'};
        try {
          await new Promise<void>((resolve,reject) => {
            socket.once('session', () => resolve());
            socket.once('connect_error', reject);
          });
          const firstHand = new Promise<SessionView>(resolve => socket.once('session', resolve));
          expect(await socket.timeout(3000).emitWithAck('command',command) as Ack).toEqual({ok:true});
          const room = (await firstHand).room;
          if (room?.board?.kind !== 'goygoy') throw new Error('Expected a Goygoy board');
          roomId = room.id;
          hand = room.board.hand.map(card => card.id);
          expect(hand).toHaveLength(7);
        } finally {
          socket.disconnect();
        }
      } finally {
        await app.close();
      }

      const inspect = postgres(url!, { max: 1 });
      try {
        const [row] = await inspect`
          select format_version, payload ?| array['profiles', 'authUsers', 'friends', 'blocks'] as has_stable,
            (select nickname from bimasa_private.player_profiles where id = ${guestId}::uuid) as nickname
          from bimasa_private.runtime_snapshot where singleton
        `;
        expect(row).toMatchObject({ format_version: 2, has_stable: false, nickname: 'Kahveli Baykuş' });
      } finally {
        await inspect.end();
      }

      const restored = await openPostgres(url!);
      const restarted = await createServer({ database: restored, secret });
      try {
        const response = await restarted.inject({ method: 'GET', url: '/api/session', headers: { cookie } });
        expect(response.json().profile).toMatchObject({ id: guestId, nickname: 'Kahveli Baykuş', avatar:'robot', avatarStyle, chatTheme });
        const origin = await restarted.listen({host:'127.0.0.1',port:0});
        const socket = io(origin,{transports:['websocket'],extraHeaders:{cookie},forceNew:true});
        try {
          const view = await new Promise<SessionView>((resolve,reject) => {
            socket.once('session',resolve);
            socket.once('connect_error',reject);
          });
          expect(view.room?.id).toBe(roomId);
          expect(view.room?.board).toMatchObject({kind:'goygoy',phase:'selection',hand:hand.map(id => expect.objectContaining({id}))});
        } finally {
          socket.disconnect();
        }
        const snapshot = await restored.load();
        expect(Object.keys(snapshot?.profiles ?? {})).toEqual([guestId]);
        await expect(stale.save({ ...snapshot, profiles: {} } as Parameters<typeof stale.save>[0]))
          .rejects.toThrow('changed by another process');
        expect((await restored.load())?.profiles?.[guestId]?.id).toBe(guestId);

        const concurrent = await openPostgres(url!);
        try {
          const data = snapshot as Parameters<typeof restored.save>[0];
          await restored.save({ ...data, recent: { [guestId]: [] } });
          await expect(concurrent.save(data)).rejects.toThrow('changed by another process');
          const fresh = await openPostgres(url!);
          try {
            expect(await fresh.load()).toMatchObject({ recent: { [guestId]: [] }, profiles: data.profiles });
          } finally {
            await fresh.close();
          }
        } finally {
          await concurrent.close();
        }
      } finally {
        await restarted.close();
      }
    } finally {
      await Promise.all([database.close(), stale.close()]);
    }
  });
});
