import {createModeratorCredential, parseModeratorAccounts} from '../apps/server/src/moderation';

const [id,name,role] = process.argv.slice(2);
if (!id || !name || !role || process.stdin.isTTY) {
  console.error('Supply id, display name and role. Pipe a password from a secret manager to stdin.');
  process.exit(1);
}
let raw = '';
process.stdin.setEncoding('utf8');
for await (const piece of process.stdin) {
  raw += piece;
  if (raw.length > 258) {
    console.error('Moderator password input is too long.');
    process.exit(1);
  }
}
const credential = await createModeratorCredential(raw.replace(/\r?\n$/, ''));
const accounts = parseModeratorAccounts(JSON.stringify([{id,name,role,credential}]));
console.log(JSON.stringify(accounts[0]));
