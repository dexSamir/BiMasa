import Fastify from 'fastify';
import cookies from '@fastify/cookie';
import {randomUUID} from 'node:crypto';
import {afterEach, describe, expect, it} from 'vitest';
import {createModeratorCredential, parseModeratorAccounts, registerModeration} from '../apps/server/src/moderation';
import {Store} from '../apps/server/src/store';

const activeApps: ReturnType<typeof Fastify>[] = [];
afterEach(async () => { await Promise.all(activeApps.splice(0).map(app => app.close())); });
const password = 'Synthetic only - Independent moderation test';

async function fixture() {
  const app = Fastify();
  activeApps.push(app);
  await app.register(cookies);
  const store = new Store();
  const player = randomUUID();
  const reporter = randomUUID();
  const reports = Array.from({length: 3}, (_, index) => ({
    id: randomUUID(), player, reporter, reason: 'abuse', created: 100 + index,
    evidence: {id: randomUUID(), time: 100, text: 'restricted fixture evidence'},
    ...(index === 2 ? {resolved: 200} : {}),
  }));
  store.data.reports.push(...reports);
  const credential = await createModeratorCredential(password);
  const operators = parseModeratorAccounts(JSON.stringify([
    {id:'lead', name:'Review lead', role:'admin', credential},
    {id:'desk', name:'Front desk', role:'triage', credential},
    {id:'review', name:'Reviewer', role:'reviewer', credential},
  ]));
  registerModeration(app, {
    operators, store, now: () => 1000, removePlayer: () => {},
    commit: async write => write(),
  });
  return {app, reports, store};
}

describe('named moderation access', () => {
  it('permits sanctions on caption authors, including old reports, while keeping editorial image reports separate',async()=>{
    const {app,store,reports}=await fixture();
    const caption=reports[0]!;Object.assign(caption,{contentId:'r1-1'});
    const editorial={...reports[1]!,id:randomUUID(),contentId:'editorial-card',player:'goygoy:editorial-card'};
    store.data.reports.push(editorial);
    const login=await app.inject({method:'POST',url:'/api/mod/login',payload:{id:'review',password}});
    const cookie=login.headers['set-cookie'] as string;
    const list=await app.inject({url:'/api/mod/reports',headers:{cookie}});
    expect(list.json().reports.find((r:{id:string})=>r.id===caption.id).actionablePlayer).toBe(true);
    expect(list.json().reports.find((r:{id:string})=>r.id===editorial.id).actionablePlayer).toBe(false);
    const sanction=await app.inject({method:'POST',url:'/api/mod/action',headers:{cookie},payload:{report:caption.id,action:'suspend',hours:1,note:'Verified synthetic caption report'}});
    expect(sanction.statusCode).toBe(200);expect(store.data.suspensions[caption.player]).toBeDefined();
    const blocked=await app.inject({method:'POST',url:'/api/mod/action',headers:{cookie},payload:{report:editorial.id,action:'suspend',hours:1,note:'Editorial content review'}});
    expect(blocked.statusCode).toBe(400);expect(store.data.suspensions[editorial.player]).toBeUndefined();
  });
  it('makes public-profile evidence actionable in the existing console',async()=>{
    const {app,store,reports}=await fixture();const report=reports[0]!;
    Object.assign(report,{contentId:`profile:${report.player}:fixture`,evidence:{id:'profile-fixture',time:100,text:'{"username":"fixture","bio":"Synthetic public evidence"}'}});
    const login=await app.inject({method:'POST',url:'/api/mod/login',payload:{id:'review',password}}),cookie=login.headers['set-cookie'] as string;
    const evidence=await app.inject({url:'/api/mod/reports/'+report.id,headers:{cookie}});expect(evidence.statusCode).toBe(200);expect(evidence.body).toContain('Synthetic public evidence');
    const sanction=await app.inject({method:'POST',url:'/api/mod/action',headers:{cookie},payload:{report:report.id,action:'suspend',hours:1,note:'Reviewed public profile fixture'}});
    expect(sanction.statusCode).toBe(200);expect(store.data.suspensions[report.player]).toBeDefined();
  });
  it('orders unresolved reports first, pages them and restricts evidence to designated roles', async () => {
    const {app, reports} = await fixture();
    const login = await app.inject({method:'POST', url:'/api/mod/login', payload:{id:'desk', password}});
    expect(login.statusCode).toBe(200);
    const cookie = login.headers['set-cookie'] as string;
    expect(cookie).toContain('HttpOnly');
    const page = await app.inject({url:'/api/mod/reports?limit=1', headers:{cookie}});
    expect(page.json().reports.map(({id}: {id:string}) => id)).toEqual([reports[1].id]);
    expect(page.body).not.toContain('restricted fixture evidence');
    const next = await app.inject({url:'/api/mod/reports?limit=1&cursor=' + page.json().nextCursor, headers:{cookie}});
    expect(next.json().reports[0].id).toBe(reports[0].id);
    expect((await app.inject({url:'/api/mod/reports/' + reports[0].id, headers:{cookie}})).statusCode).toBe(403);
    expect((await app.inject({method:'POST', url:'/api/mod/action', headers:{cookie},
      payload:{report:reports[0].id, action:'ban', note:'Synthetic case'},
    })).statusCode).toBe(403);
  });

  it('never shortens an existing permanent sanction through a reviewer suspension', async () => {
    const {app, reports, store} = await fixture();
    const login = await app.inject({method:'POST',url:'/api/mod/login',payload:{id:'review',password}});
    const cookie = login.headers['set-cookie'] as string;
    const [,report] = reports;
    store.data.suspensions[report.player] = {until:null,created:500,reason:'abuse'};
    const response = await app.inject({method:'POST',url:'/api/mod/action',headers:{cookie},
      payload:{report:report.id,action:'suspend',hours:1,note:'Synthetic review'}});
    expect(response.statusCode).toBe(409);
    expect(store.data.suspensions[report.player].until).toBeNull();
    expect(store.data.moderationActions).toHaveLength(0);
  });

  it('attributes actions and revokes a selected session', async () => {
    const {app, reports, store} = await fixture();
    const login = await app.inject({method:'POST', url:'/api/mod/login', payload:{id:'lead', password}});
    expect(login.statusCode).toBe(200);
    const cookie = login.headers['set-cookie'] as string;
    const evidence = await app.inject({url:'/api/mod/reports/' + reports[0].id, headers:{cookie}});
    expect(evidence.body).toContain('restricted fixture evidence');
    const result = await app.inject({method:'POST', url:'/api/mod/action', headers:{cookie}, payload:{report:reports[0].id, action:'resolve', note:'Verified synthetic report'}});
    expect(result.statusCode).toBe(200);
    expect(store.data.moderationActions.at(-1)).toMatchObject({operator:'lead', action:'resolve', note:'Verified synthetic report'});
    const sessions = await app.inject({url:'/api/mod/sessions', headers:{cookie}});
    expect((await app.inject({method:'POST', url:'/api/mod/sessions/revoke', headers:{cookie}, payload:{id:sessions.json().sessions[0].id}})).statusCode).toBe(200);
    expect((await app.inject({url:'/api/mod/reports', headers:{cookie}})).statusCode).toBe(401);
  });
});
