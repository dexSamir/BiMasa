import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { createServer } from '../../apps/server/src/server';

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
  const app = await createServer({ secret: randomBytes(48).toString('hex'), webRoot });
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
