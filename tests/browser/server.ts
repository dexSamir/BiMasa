import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createServer } from '../../apps/server/src/server';
import { goygoyFixture } from '../goygoy-fixture';
import { createOkeyTiles, type OkeyState } from '../../packages/game-okey/src';
import type { NumberedTile } from '../../packages/game-okey/src/tiles';
import type { RenkState } from '../../packages/game-renk/src';

function prepareUnoBotFinish(state: RenkState, host: string) {
  const deck = [...state.stock, ...state.discards, ...state.hands.flat()];
  const opening = deck.find(card => card.id === 'red-5-1')!;
  const finishingCard = deck.find(card => card.id === 'red-9-1')!;
  const draw = deck.find(card => card.id === 'blue-8-1')!;
  const hostHand = deck.filter(card => card.color === null && card.id !== 'wild4-4');
  const dealt = new Set([opening, finishingCard, draw, ...hostHand]);
  state.hands = state.players.map(player => player === host ? hostHand : [finishingCard]);
  state.stock = [...deck.filter(card => !dealt.has(card)), draw];
  state.discards = [opening];
  state.color = opening.color;
  state.direction = 1;
  state.turn = state.players.indexOf(host);
}

const webRoot = await mkdtemp(join(tmpdir(), 'bimasa-e2e-'));
const project = fileURLToPath(new URL('../../apps/web', import.meta.url));
const port = Number(process.env.BIMASA_E2E_PORT ?? 43173);
try {
  await build({
    root: project,
    configFile: join(project, 'vite.config.ts'),
    build: { outDir: webRoot, emptyOutDir: true },
    logLevel: 'warn',
  });
  // Quarantined images are served exclusively by this local test fixture.
  await cp(fileURLToPath(new URL('../../packages/game-goygoy/review/memes', import.meta.url)), join(webRoot, 'goygoy/memes'), {recursive:true});
  const polishPlayers = new Set<string>();
  const polishRooms = new Set<string>();
  const fixturePlayers = new Set<string>();
  const preparedRounds = new Map<string, number>();
  const okeyFinishPlayers = new Set<string>();
  const circularPlayers = new Set<string>();
  const preparedOkeyRooms = new Set<string>();
  const app = await createServer({ secret: randomBytes(48).toString('hex'), webRoot, goygoyGame:goygoyFixture, trustProxy:'127.0.0.1', database:{
    load:async () => undefined,
    save:async ({rooms}) => {
      if (!fixturePlayers.size && !okeyFinishPlayers.size && !circularPlayers.size && !polishPlayers.size) return;
      for (const room of rooms) {
        if(room.game === 'renk' && room.match && polishPlayers.has(room.host) && !polishRooms.has(room.id)) {
          const state=room.match.state as RenkState;
          const deck=[...state.stock,...state.discards,...state.hands.flat()];
          const used=new Set<string>();
          const take=(color:string,number:number)=>{const card=deck.find(c=>c.color===color&&c.kind==='number'&&c.number===number&&!used.has(c.id));if(!card)throw Error(`polish_fixture_missing_${color}_${number}`);used.add(card.id);return card;};
          const reverse=deck.find(c=>c.color==='red'&&c.kind==='reverse')!;used.add(reverse.id);
          const host=state.players.indexOf(room.host);
          state.hands=state.players.map((_,i)=>i===host?[take('red',7),take('red',6),take('red',3)]:i===(host+1)%state.players.length?[take('red',0),take('blue',8),reverse]:[take('red',i+2),take('yellow',i+5)]);
          state.discards=[take('red',5)];state.stock=deck.filter(c=>!used.has(c.id));
          state.turn=host;state.direction=1;state.color='red';state.pending=null;state.drawn=null;state.vulnerable=null;state.swapPending=null;
          polishRooms.add(room.id);
        }
        if(room.game === 'okey' && room.match && polishPlayers.has(room.host) && !polishRooms.has(room.id)) {
          const state=room.match.state as OkeyState,tiles=createOkeyTiles();
          const take=(color:string|null,number:number|null)=>tiles.find(t=>t.color===color&&t.number===number)!;
          const indicator=take('black',12) as NumberedTile;
          const hand=[take(null,null),take('black',1),take('black',2),...['blue','yellow','red'].map(c=>take(c,8)),...[12,13,1,2,3,6].map(n=>take('red',n)),...['black','yellow','blue'].map(c=>take(c,7))];
          const used=new Set([indicator.id,...hand.map(t=>t.id)]),stock=tiles.filter(t=>!used.has(t.id));
          state.hands=Object.fromEntries(state.config.players.map(id=>[id,id===room.host?hand:stock.splice(0,14)]));
          state.stock=stock;state.indicator=indicator;state.indicatorEligible=[];state.turn=state.config.players.indexOf(room.host);state.stage='discard';
          polishRooms.add(room.id);
        }
        if (room.game === 'okey' && room.match && (okeyFinishPlayers.has(room.host) || circularPlayers.has(room.host)) && !preparedOkeyRooms.has(room.id)) {
          const state = room.match.state as OkeyState;
          const tiles = createOkeyTiles();
          const indicator = tiles.find((tile): tile is NumberedTile => tile.color === 'red' && tile.number === 4)!;
          const pairs = circularPlayers.has(room.host) ? ([['red',[9,13,1,2]],['yellow',[9,3,4,5,6]],['black',[9]],['blue',[1,2,3,4]]] as const).flatMap(([color,ranks])=>ranks.map(number=>tiles.find(tile=>tile.color===color&&tile.number===number)!)) : tiles.filter(tile => tile.color === 'red' && [1, 2, 3, 6].includes(tile.number!) ||
            tile.color === 'yellow' && [8, 10, 12].includes(tile.number!));
          const discard = tiles.find(tile => circularPlayers.has(room.host) ? tile.color==='black' && tile.number===1 : tile.color === 'red' && tile.number === 5)!;
          const dealt = new Set([indicator.id, discard.id, ...pairs.map(tile => tile.id)]);
          const stock = tiles.filter(tile => !dealt.has(tile.id));
          state.hands = Object.fromEntries(state.config.players.map(id => [id,
            id === room.host ? [...pairs, discard] : stock.splice(0, 14)]));
          state.stock = stock;
          state.indicator = indicator;
          state.indicatorEligible = [];
          state.turn = state.config.players.indexOf(room.host);
          state.stage = 'discard';
          preparedOkeyRooms.add(room.id);
        }
        if (room.game !== 'renk' || !room.practice || room.capacity !== 2 || !room.match || !fixturePlayers.has(room.host)) continue;
        const state = room.match.state as RenkState;
        if (preparedRounds.get(room.id) === state.round) continue;
        // Stage each deal before publication. The guest draw and the bot's winning play use the real engine.
        prepareUnoBotFinish(state, room.host);
        preparedRounds.set(room.id,state.round);
      }
    },
    close:async () => {},
  } });
  app.post<{Body:{player:string}}>('/__fixtures/uno-bot-finish', async (request, reply) => {
    fixturePlayers.add(request.body.player);
    return reply.code(204).send();
  });
  app.post<{Body:{player:string}}>('/__fixtures/okey-circular',async(request,reply)=>{circularPlayers.add(request.body.player);return reply.code(204).send();});
  app.post<{Body:{player:string}}>('/__fixtures/okey-finish', async (request, reply) => {
    okeyFinishPlayers.add(request.body.player);
    return reply.code(204).send();
  });
  app.post<{Body:{player:string}}>('/__fixtures/gameplay-polish',async(request,reply)=>{polishPlayers.add(request.body.player);return reply.code(204).send();});
  await app.listen({ host: '127.0.0.1', port });

  async function close() {
    await app.close();
    await rm(webRoot, { recursive: true, force: true });
  }

  process.once('SIGINT', () => { void close(); });
  process.once('SIGTERM', () => { void close(); });
} catch (error) {
  await rm(webRoot, { recursive: true, force: true });
  throw error;
}
