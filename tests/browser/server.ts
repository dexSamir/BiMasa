import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createServer } from '../../apps/server/src/server';
import { goygoyFixture } from '../goygoy-fixture';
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
  const app = await createServer({ secret: randomBytes(48).toString('hex'), webRoot, goygoyGame:goygoyFixture, trustProxy:'127.0.0.1', database:{
    load:async () => undefined,
    save:async ({rooms}) => {
      if (!fixturePlayers.size) return;
      for (const room of rooms) {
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
