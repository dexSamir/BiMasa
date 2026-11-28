import { randomUUID } from 'node:crypto';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, expect, type BrowserContext } from '@playwright/test';
import { build } from 'vite';
import { createServer } from '../../apps/server/src/server';
import type { Room } from '../../apps/server/src/rooms';
import type { PlayerSession } from '../../apps/server/src/store';
import { createOkeyTiles, okey, type OkeyState } from '../../packages/game-okey/src/index';
import type { Profile } from '../../packages/shared/src/index';
import { WireSession } from '../../tests/browser/helpers';

const directory = await mkdtemp(join(tmpdir(), 'bimasa-v2-okey-reveal-'));
const webRoot = join(directory, 'web');
const screenshots = resolve('docs/v2/screenshots');
const now = Date.now();
const names = ['Ada', 'Bora', 'Deniz', 'Ece'];
const avatars = ['fox', 'cat', 'bear', 'owl'] as const;
const profiles:Profile[] = names.map((nickname, index) => ({id:randomUUID(),nickname,avatar:avatars[index]!,language:'en'}));
const players = profiles.map(({id}) => id);
const sessionIds = players.map(()=>randomUUID());
const expiry = now+3_600_000;
const playerSessions = Object.fromEntries(sessionIds.map((id,index)=>[id,{player:players[index]!,created:now,expires:expiry} satisfies PlayerSession]));
const tiles = createOkeyTiles();
const tile = (id:string) => tiles.find(piece=>piece.id===id)!;
const run = (color:string, ranks:number[]) => ranks.map(rank=>tile(`tile-${color}-${rank}-0`));
const indicator = tile('tile-black-13-0');
if (indicator.color === null) throw new Error('fixture indicator cannot be a false joker');
const held = [
  tile('tile-false-0'), ...run('black',[2,3]), ...run('yellow',[4,5,6,7]),
  ...run('blue',[1,2,3]), ...run('red',[5,6,7,8]), tile('tile-black-1-0'),
];
const unused = tiles.filter(piece=>!held.includes(piece)&&piece.id!==indicator.id);
const hands = Object.fromEntries(players.map((player,index)=>[player,index===0?held:unused.splice(0,14)]));
const deal = okey.start({players,teams:true,length:'standard'},()=>1);
const state:OkeyState = {...deal,turn:0,indicator,hands,stock:unused,indicatorEligible:[],
  scores:Object.fromEntries(players.map((player,index)=>[player,index%2===0?20:4])),
};
const room:Room = {
  id:randomUUID(),matchId:randomUUID(),game:'okey',mode:'teams',length:'standard',
  language:'en',chat:true,code:null,capacity:4,host:players[0]!,practice:false,status:'playing',
  players:profiles.map(profile=>({...profile,bot:false,connected:false,ready:true})),
  messages:[],typing:[],deadline:now+120_000,rematch:[],prompt:null,promptKind:null,awards:{},
  updated:now,match:{state,version:10,actionIds:{},botAt:0},likedBy:{},mutedBy:{},usedPrompts:[],
  revengeVotes:{},awarded:[],typingUntil:{},disconnected:{},
};
const statePath=join(directory,'snapshot.json');
await writeFile(statePath,JSON.stringify({profiles:Object.fromEntries(profiles.map(profile=>[profile.id,profile])),
  playerSessions,rooms:[room]}),{mode:0o600});
const project=resolve('apps/web');
try {
  await build({root:project,configFile:join(project,'vite.config.ts'),build:{outDir:webRoot,emptyOutDir:true},logLevel:'warn'});
  const app=await createServer({secret:randomUUID()+randomUUID(),webRoot,storePath:statePath});
  try {
    const origin=await app.listen({host:'127.0.0.1',port:0});
    const browser=await chromium.launch();
    const wires:WireSession[]=[];
    try {
      async function open(index:number, mode:'desktop'|'mobile', theme:'light'|'dark') {
        const context:BrowserContext=await browser.newContext({baseURL:origin,
          viewport:mode==='desktop'?{width:1440,height:960}:{width:390,height:844},
          hasTouch:mode==='mobile',isMobile:mode==='mobile',
        });
        const signed=app.signCookie(`${players[index]}.${expiry}.${sessionIds[index]}`);
        await context.addCookies([{name:'bimasa_session',value:encodeURIComponent(signed),url:origin,httpOnly:true}]);
        await context.addInitScript(({theme})=>{
          localStorage.setItem('bimasa.theme',theme);
          localStorage.setItem('bimasa.language','en');
        },{theme});
        const page=await context.newPage();
        await page.goto('/');
        await expect(page.locator('.okey-table')).toBeVisible();
        const wire=await WireSession.connect(page);
        wires.push(wire);
        return {page, wire};
      }

      const actor=await open(0,'desktop','dark');
      const opponent=await open(1,'mobile','light');
      await open(2,'mobile','dark');
      await open(3,'desktop','light');
      await mkdir(screenshots,{recursive:true});
      await expect(actor.page.locator('.seat-north')).toContainText('Deniz');
      await expect(actor.page.locator('.seat-north')).toContainText('Partner');
      await expect(actor.page.locator('.seat-south')).toContainText('Ada');
      await actor.page.screenshot({path:join(screenshots,'okey-partnership-desktop-dark.png'),fullPage:true,animations:'disabled'});
      await opponent.page.screenshot({path:join(screenshots,'okey-partnership-mobile-light.png'),fullPage:true,animations:'disabled'});

      await actor.page.getByRole('button',{name:/Wild Okey.*Black 1/i}).click();
      await actor.page.getByRole('button',{name:'Submit winning hand'}).click();
      await expect(opponent.page.getByRole('heading',{name:'Ada · Winning groups'})).toBeVisible();
      await expect(opponent.page.locator('.winning-rack .winning-group')).toHaveCount(4);
      await expect(opponent.page.locator('.winning-rack .okey-tile')).toHaveCount(14);
      await expect(opponent.page.locator('.winning-rack')).toContainText('Bora · 4 → 0');
      await expect(opponent.page.locator('.winning-rack')).toContainText('Ece · 4 → 0');
      const terminal=await opponent.wire.wait(view=>view.room?.status==='aftergame');
      const board=terminal.room?.board;
      if (board?.kind!=='okey' || !board.winningHand) throw new Error('winning reveal missing');
      expect(board.winningHand.charged).toEqual([players[1],players[3]]);
      expect(board.result?.winners).toEqual([players[0],players[2]]);
      for (const id of [players[2]!,players[3]!]) {
        for (const piece of state.hands[id]!) expect(JSON.stringify(board)).not.toContain(piece.id);
      }
      await actor.page.screenshot({path:join(screenshots,'okey-winning-hand-desktop-dark.png'),fullPage:true,animations:'disabled'});
      await opponent.page.screenshot({path:join(screenshots,'okey-winning-hand-mobile-light.png'),fullPage:true,animations:'disabled'});
      console.log('Four browsers verified a seeded partnership finish via UI, four winning groups, four-point debit, opposite-seat partner, and private opponent racks.');
    } finally {
      for (const socket of wires) socket.close();
      await browser.close();
    }
  } finally {
    await app.close();
  }
} finally {
  await rm(directory,{recursive:true,force:true});
}
