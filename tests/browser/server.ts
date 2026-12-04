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
  const fixturePlayers = new Set<string>();
  const preparedRounds = new Map<string, number>();
  const okeyFinishPlayers = new Set<string>();
  const preparedOkeyRooms = new Set<string>();
  const app = await createServer({ secret: randomBytes(48).toString('hex'), webRoot, goygoyGame:goygoyFixture, trustProxy:'127.0.0.1', database:{
    load:async () => undefined,
    save:async ({rooms}) => {
      if (!fixturePlayers.size && !okeyFinishPlayers.size) return;
      for (const room of rooms) {
        if (room.game === 'okey' && room.match && okeyFinishPlayers.has(room.host) && !preparedOkeyRooms.has(room.id)) {
          const state = room.match.state as OkeyState;
          const tiles = createOkeyTiles();
          const indicator = tiles.find((tile): tile is NumberedTile => tile.color === 'red' && tile.number === 4)!;
          const pairs = tiles.filter(tile => tile.color === 'red' && [1, 2, 3, 6].includes(tile.number!) ||
            tile.color === 'yellow' && [8, 10, 12].includes(tile.number!));
          const discard = tiles.find(tile => tile.color === 'red' && tile.number === 5)!;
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
  app.post<{Body:{player:string}}>('/__fixtures/okey-finish', async (request, reply) => {
    okeyFinishPlayers.add(request.body.player);
    return reply.code(204).send();
  });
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
