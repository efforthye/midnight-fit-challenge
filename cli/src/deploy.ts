import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createPrivateState, PRIVATE_STATE_ID } from '@fit-challenge/contract';
import { parseNight, type ExerciseId } from '@fit-challenge/api';
import { deployContract } from '@midnightntwrk/midnight-js-contracts';
import { parseFlags } from './args.js';
import { DEPLOYMENTS_FILE, NETWORK } from './config.js';
import { compiledFitChallenge, type Deployment } from './contract.js';
import { readAttesterSecret } from './keys.js';
import { openSession } from './session.js';

const USAGE = `npm run deploy -- --title "January jumping jacks" --exercise jumping_jack --start 2027-01-05T00:00:00+09:00 --days 7 --reps 30 --stake 10 --capacity 4`;
const EXERCISES: ExerciseId[] = ['jumping_jack', 'squat', 'high_knees'];

const f = parseFlags(process.argv.slice(2));
const need = (k: string) => {
  if (!f[k]) {
    console.error(`missing --${k}\n\n${USAGE}`);
    process.exit(1);
  }
  return f[k];
};

const title = need('title');
const exercise = need('exercise') as ExerciseId;
if (!EXERCISES.includes(exercise)) throw new Error(`--exercise must be one of ${EXERCISES.join(', ')}`);
const startMs = Date.parse(need('start'));
if (Number.isNaN(startMs)) throw new Error('--start must be an ISO date, for example 2027-01-05T00:00:00+09:00');
if (startMs < Date.now() + 10 * 60_000) throw new Error('--start must be at least 10 minutes from now so people can join');
const days = Number(need('days'));
const reps = Number(need('reps'));
const capacity = Number(need('capacity'));
const stakeStar = parseNight(need('stake'));
for (const [k, v, max] of [['days', days, 365], ['reps', reps, 10_000], ['capacity', capacity, 1_000]] as const) {
  if (!Number.isInteger(v) || v < 1 || v > max) throw new Error(`--${k} must be an integer from 1 to ${max}`);
}
if (capacity < 2) throw new Error('--capacity must be at least 2');

const attesterSecret = readAttesterSecret();
const session = await openSession();
try {
  const feeTo = { bytes: new Uint8Array(session.keys.unshieldedKeystore.getBech32Address().data) };
  console.log(`Deploying to ${NETWORK}...`);
  const deployed = await deployContract(session.providers, {
    compiledContract: compiledFitChallenge,
    privateStateId: PRIVATE_STATE_ID,
    initialPrivateState: createPrivateState(attesterSecret),
    args: [BigInt(Math.floor(startMs / 1000)), BigInt(days), BigInt(reps), stakeStar, BigInt(capacity), feeTo, attesterSecret],
  });
  const contractAddress = deployed.deployTxData.public.contractAddress;
  const record: Deployment = {
    contractAddress,
    network: NETWORK,
    deployedAt: new Date().toISOString(),
    title,
    exercise,
    startTime: new Date(startMs).toISOString(),
    days,
    dailyReps: reps,
    stakeNight: f.stake,
    capacity,
  };
  mkdirSync(dirname(DEPLOYMENTS_FILE), { recursive: true });
  writeFileSync(DEPLOYMENTS_FILE, JSON.stringify(record, null, 2) + '\n');
  console.log(`\nDeployed ${contractAddress}\nSaved ${DEPLOYMENTS_FILE}`);
} finally {
  await session.close();
}
