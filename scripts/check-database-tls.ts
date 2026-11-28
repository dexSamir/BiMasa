import {readFileSync} from 'node:fs';
import {openPostgres} from '../apps/server/src/postgres';

async function verify() {
  const url = process.env.DATABASE_URL;
  const caFile = process.argv[2];
  if (!url || !caFile) throw new Error('Provide DATABASE_URL through the environment and pass the downloaded CA file path.');
  let ca: string;
  try {
    ca = readFileSync(caFile, 'utf8');
  } catch {
    throw new Error('Cannot read the downloaded CA file.');
  }
  const store = await openPostgres(url, ca);
  await store.close();
  console.log('Supabase TLS, hostname, runtime login and snapshot read verified.');
}

verify().catch(error => {
  console.error(error instanceof Error ? error.message : 'Database verification failed.');
  process.exitCode = 1;
});
