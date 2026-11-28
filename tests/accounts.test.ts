import {describe, expect, it} from 'vitest';
import {createServer} from '../apps/server/src/server';

const secret = 'test-only-player-session-secret-long-enough';

describe('player account boundaries', () => {
  it('rejects cross-account session revocation and invalidates a revoked cookie', async () => {
    const app = await createServer({secret});
    try {
      async function guest() {
        const result = await app.inject({method:'POST',url:'/api/guest',payload:{adult:true}});
        expect(result.statusCode).toBe(200);
        const cookie = result.cookies[0].name + '=' + result.cookies[0].value;
        const listed = await app.inject({method:'GET',url:'/api/account/sessions',headers:{cookie}});
        const {sessions} = listed.json();
        expect(sessions).toHaveLength(1);
        return {cookie,id:sessions[0].id};
      }
      const first = await guest();
      const second = await guest();
      const cross = await app.inject({method:'POST',url:'/api/account/sessions/revoke',headers:{cookie:second.cookie},payload:{id:first.id}});
      expect(cross.statusCode).toBe(404);
      const revoke = await app.inject({method:'POST',url:'/api/account/sessions/revoke',headers:{cookie:first.cookie},payload:{id:first.id}});
      expect(revoke.statusCode).toBe(200);
      expect((await app.inject({url:'/api/session',headers:{cookie:first.cookie}})).json().profile).toBeNull();
      expect((await app.inject({url:'/api/session',headers:{cookie:second.cookie}})).json().profile).not.toBeNull();
    } finally { await app.close(); }
  });

  it('retains a valid legacy session through migration until account deletion is confirmed', async () => {
    const app = await createServer({secret});
    try {
      const guest = await app.inject({method:'POST',url:'/api/guest',payload:{adult:true}});
      const player = guest.json().profile.id;
      const cookie = 'bimasa_session=' + encodeURIComponent(app.signCookie(player + '.' + (Date.now()+60_000)));
      expect((await app.inject({url:'/api/session',headers:{cookie}})).json().profile.id).toBe(player);
      const noConfirmation = await app.inject({method:'POST',url:'/api/account/delete',headers:{cookie},payload:{}});
      expect(noConfirmation.statusCode).toBe(400);
      const deleted = await app.inject({method:'POST',url:'/api/account/delete',headers:{cookie},payload:{confirm:true}});
      expect(deleted.statusCode).toBe(200);
      expect((await app.inject({url:'/api/session',headers:{cookie}})).json().profile).toBeNull();
      const original = guest.cookies[0].name + '=' + guest.cookies[0].value;
      expect((await app.inject({url:'/api/session',headers:{cookie:original}})).json().profile).toBeNull();
    } finally { await app.close(); }
  });
});
