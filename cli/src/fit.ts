import { finalizeArgs, formatNight, fromHex } from '@fit-challenge/api';
import { PRIVATE_STATE_ID } from '@fit-challenge/contract';
import { findDeployedContract } from '@midnightntwrk/midnight-js-contracts';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { CONFIG, NETWORK } from './config.js';
import { compiledFitChallenge, contractAddressFromArgs, readLedger, type FitContract, type FitProviders } from './contract.js';
import { readAttesterSecret } from './keys.js';
import { canMark, currentDay, participantsOf, statusOf } from './ledger-view.js';
import { openSession } from './session.js';

const [cmd, ...rest] = process.argv.slice(2);
const address = contractAddressFromArgs(rest);

async function status() {
  const l = await readLedger({ publicDataProvider: indexerPublicDataProvider(CONFIG.indexerHttpUrl, CONFIG.indexerWsUrl) }, address);
  const day = currentDay(l);
  console.log(`network      ${NETWORK}`);
  console.log(`contract     ${address}`);
  console.log(`status       ${statusOf(l)}${day !== null && day < l.days ? ` (day ${day + 1n} of ${l.days})` : ''}`);
  console.log(`start        ${new Date(Number(l.startTime) * 1000).toISOString()}`);
  console.log(`target       ${l.dailyReps} reps x ${l.days} days`);
  console.log(`stake        ${formatNight(l.stake)} NIGHT`);
  console.log(`people       ${l.participants} / ${l.capacity}`);
  console.log(`pot          ${formatNight(l.stake * l.participants)} NIGHT`);
  console.log(`winners      ${l.winners}`);
  if (l.forfeited > 0n) console.log(`forfeited    ${formatNight(l.forfeited)} NIGHT`);
  for (const p of participantsOf(l)) {
    console.log(`  ${p.id.slice(0, 16)}  done ${p.doneDays}/${l.days}${p.claimed ? '  claimed' : ''}`);
  }
}

async function withContract(fn: (c: FitContract, providers: FitProviders) => Promise<void>) {
  const session = await openSession();
  try {
    const contract: FitContract = await findDeployedContract(session.providers, {
      contractAddress: address,
      compiledContract: compiledFitChallenge,
      privateStateId: PRIVATE_STATE_ID,
    });
    await fn(contract, session.providers);
  } finally {
    await session.close();
  }
}

async function finalize() {
  await withContract(async (c, providers) => {
    const l = await readLedger(providers, address);
    const args = finalizeArgs({ stake: l.stake, days: l.days, participants: l.participants, totalDone: l.totalDone, winners: l.winners });
    console.log(`forfeited ${formatNight(args.forfeitedQ)} NIGHT, fee ${formatNight(args.feeQ)} NIGHT`);
    const tx = await c.callTx.finalize(args.forfeitedQ, args.feeQ);
    console.log(`finalized in block ${tx.public.blockHeight}`);
  });
}

async function mark() {
  const [whoHex, dayStr] = rest.filter((a) => !a.startsWith('--') && a !== address);
  if (!whoHex || dayStr === undefined) throw new Error('usage: npm run fit -- mark <participantId hex> <day number starting at 1>');
  const who = fromHex(whoHex);
  const day = BigInt(Number(dayStr) - 1);
  await withContract(async (c, providers) => {
    const l = await readLedger(providers, address);
    const why = canMark(l, who, day);
    if (why) throw new Error(why);
    const tx = await c.callTx.markDay(who, day, readAttesterSecret());
    console.log(`day ${day + 1n} recorded in block ${tx.public.blockHeight}`);
  });
}

const commands: Record<string, () => Promise<void>> = { status, finalize, mark };
if (!cmd || !commands[cmd]) {
  console.log('usage: npm run fit -- <status|finalize|mark> [--address <contract>]');
  process.exit(1);
}
await commands[cmd]();
