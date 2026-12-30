import { readFileSync, existsSync } from 'node:fs';
import { CONTRACT_NAME, FitChallenge, type FitCircuits, type FitPrivateState, PRIVATE_STATE_ID } from '@fit-challenge/contract';
import type { FoundContract } from '@midnightntwrk/midnight-js-contracts';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { MidnightProviders } from '@midnightntwrk/midnight-js-types';
import { DEPLOYMENTS_FILE, MANAGED_DIR } from './config.js';

export type FitProviders = MidnightProviders<FitCircuits, typeof PRIVATE_STATE_ID, FitPrivateState>;
export type FitContract = FoundContract<FitChallenge.Contract<FitPrivateState>>;

// The contract declares no witnesses: secrets and quotients are circuit arguments.
export const compiledFitChallenge = CompiledContract.make(CONTRACT_NAME, FitChallenge.Contract<FitPrivateState>).pipe(
  CompiledContract.withVacantWitnesses,
  CompiledContract.withCompiledFileAssets(MANAGED_DIR),
);

export async function readLedger(providers: Pick<FitProviders, 'publicDataProvider'>, address: string) {
  const read = await providers.publicDataProvider.queryContractState(address);
  if (read === null) throw new Error(`No contract at ${address}`);
  return FitChallenge.ledger(read.contractState.deserialize({ v9: ContractState }).data);
}

export interface Deployment {
  contractAddress: string;
  network: string;
  deployedAt: string;
  title: string;
  exercise: string;
  startTime: string;
  days: number;
  dailyReps: number;
  stakeNight: string;
  capacity: number;
}

export function readDeployment(): Deployment {
  if (!existsSync(DEPLOYMENTS_FILE)) throw new Error(`No deployment yet: ${DEPLOYMENTS_FILE}. Run npm run deploy first`);
  return JSON.parse(readFileSync(DEPLOYMENTS_FILE, 'utf8')) as Deployment;
}

export function contractAddressFromArgs(argv: string[]): string {
  const i = argv.indexOf('--address');
  return i >= 0 ? argv[i + 1] : readDeployment().contractAddress;
}
