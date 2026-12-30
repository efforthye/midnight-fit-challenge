// Attester service
//
// The web app counts reps with the camera on the participant's device and
// posts the result here. The attester checks it against the contract
// (participant, day window, target, not yet recorded) and calls markDay with
// the attester secret. Runs next to the admin wallet; never expose the
// wallet or this process's .env.
//
// Trust: the count comes from the participant's browser. This service only
// enforces what the chain can check. Stronger evidence (signed sessions,
// several verifiers) is the next step.

import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { fromHex } from '@fit-challenge/api';
import { PRIVATE_STATE_ID } from '@fit-challenge/contract';
import { findDeployedContract } from '@midnightntwrk/midnight-js-contracts';
import { NETWORK } from './config.js';
import { compiledFitChallenge, contractAddressFromArgs, readLedger, type FitContract } from './contract.js';
import { readAttesterSecret } from './keys.js';
import { canMark, currentDay, statusOf } from './ledger-view.js';
import { openSession } from './session.js';

const PORT = Number(process.env.ATTESTER_PORT ?? 8787);
const HOST = process.env.ATTESTER_HOST ?? '127.0.0.1';
const ORIGINS = (process.env.ATTESTER_ALLOWED_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const MIN_INTERVAL_MS = 10_000;

const address = contractAddressFromArgs(process.argv.slice(2));
const secret = readAttesterSecret();
const session = await openSession();
const contract: FitContract = await findDeployedContract(session.providers, {
  contractAddress: address,
  compiledContract: compiledFitChallenge,
  privateStateId: PRIVATE_STATE_ID,
});

// one transaction at a time from this wallet
let queue: Promise<unknown> = Promise.resolve();
const serial = <T>(fn: () => Promise<T>): Promise<T> => {
  const next = queue.then(fn, fn);
  queue = next.catch(() => undefined);
  return next;
};
const lastSeen = new Map<string, number>();

function send(res: ServerResponse, origin: string | undefined, code: number, body: unknown) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (origin && ORIGINS.includes(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Vary'] = 'Origin';
  }
  res.writeHead(code, headers);
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const c of req) {
    size += (c as Buffer).length;
    if (size > 4096) throw new Error('request too large');
    chunks.push(c as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function attest(body: Record<string, unknown>) {
  if (body.contractAddress !== address) throw new Error('unknown contract');
  const participantHex = String(body.participant ?? '');
  if (!/^[0-9a-fA-F]{64}$/.test(participantHex)) throw new Error('bad participant id');
  const reps = Number(body.reps);
  if (!Number.isInteger(reps) || reps < 0 || reps > 100_000) throw new Error('bad rep count');

  const now = Date.now();
  if (now - (lastSeen.get(participantHex) ?? 0) < MIN_INTERVAL_MS) throw new Error('too many requests');
  lastSeen.set(participantHex, now);

  const who = fromHex(participantHex);
  return serial(async () => {
    const l = await readLedger(session.providers, address);
    const day = currentDay(l);
    if (day === null) throw new Error('challenge has not started');
    if (BigInt(reps) < l.dailyReps) throw new Error(`target is ${l.dailyReps} reps`);
    const why = canMark(l, who, day);
    if (why) throw new Error(why);
    const tx = await contract.callTx.markDay(who, day, secret);
    console.log(`marked ${participantHex.slice(0, 12)} day ${day + 1n} (${reps} reps) block ${tx.public.blockHeight}`);
    return { ok: true, day: Number(day) + 1, txId: tx.public.txId, blockHeight: Number(tx.public.blockHeight) };
  });
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin;
  try {
    if (req.method === 'OPTIONS') {
      if (!origin || !ORIGINS.includes(origin)) return send(res, origin, 403, { error: 'origin not allowed' });
      res.writeHead(204, {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Max-Age': '600',
        Vary: 'Origin',
      });
      return res.end();
    }
    if (req.method === 'GET' && req.url === '/health') {
      const l = await readLedger(session.providers, address);
      return send(res, origin, 200, { network: NETWORK, contractAddress: address, status: statusOf(l) });
    }
    if (req.method === 'POST' && req.url === '/attest') {
      if (origin && !ORIGINS.includes(origin)) return send(res, origin, 403, { error: 'origin not allowed' });
      return send(res, origin, 200, await attest(await readJson(req)));
    }
    send(res, origin, 404, { error: 'not found' });
  } catch (e) {
    send(res, origin, 400, { error: (e as Error).message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`attester for ${address} on http://${HOST}:${PORT} (${NETWORK})`);
  console.log(`allowed origins: ${ORIGINS.join(', ')}`);
});

const shutdown = async () => {
  server.close();
  await session.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
