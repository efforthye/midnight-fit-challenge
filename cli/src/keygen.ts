// Creates the attester secret and writes it into the root .env.
// The secret itself is never printed.
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
const example = fileURLToPath(new URL('../../.env.example', import.meta.url));
if (!existsSync(envFile)) copyFileSync(example, envFile);

const env = readFileSync(envFile, 'utf8');
const current = env.match(/^ATTESTER_SECRET=(.*)$/m)?.[1]?.trim();
if (current) {
  console.log('.env already has ATTESTER_SECRET, left unchanged');
  process.exit(0);
}
const secret = randomBytes(32);
const line = `ATTESTER_SECRET=${secret.toString('hex')}`;
writeFileSync(envFile, /^ATTESTER_SECRET=.*$/m.test(env) ? env.replace(/^ATTESTER_SECRET=.*$/m, line) : `${env.trimEnd()}\n${line}\n`, { mode: 0o600 });
console.log(`ATTESTER_SECRET written to ${envFile}`);
try {
  const { pureCircuits } = await import('@fit-challenge/contract');
  console.log(`attester key on chain: ${Buffer.from(pureCircuits.attesterKey(secret)).toString('hex')}`);
} catch {
  // contract not compiled yet
}
secret.fill(0);
