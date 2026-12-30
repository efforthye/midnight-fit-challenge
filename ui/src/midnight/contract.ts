import { CONTRACT_NAME, FitChallenge, type FitCircuits, type FitPrivateState, PRIVATE_STATE_ID } from '@fit-challenge/contract';
import type { FoundContract } from '@midnightntwrk/midnight-js-contracts';
import { CompiledContract } from '@midnightntwrk/midnight-js-protocol/v9/compact-js';
import { ContractState } from '@midnightntwrk/midnight-js-protocol/v9/compact-runtime';
import type { MidnightProviders, PublicDataProvider } from '@midnightntwrk/midnight-js-types';

export type FitProviders = MidnightProviders<FitCircuits, typeof PRIVATE_STATE_ID, FitPrivateState>;
export type FitContract = FoundContract<FitChallenge.Contract<FitPrivateState>>;

// Keys, zkir and compiler output are served from public/fit-challenge.
export const ZK_BASE = new URL(`${import.meta.env.BASE_URL}fit-challenge`, location.href).href.replace(/\/$/, '');

export const compiledFitChallenge = CompiledContract.make(CONTRACT_NAME, FitChallenge.Contract<FitPrivateState>).pipe(
  CompiledContract.withVacantWitnesses,
  // required by the type; the browser fetches the ZK files from ZK_BASE
  CompiledContract.withCompiledFileAssets('/fit-challenge'),
);

export async function readLedger(publicDataProvider: PublicDataProvider, address: string) {
  const read = await publicDataProvider.queryContractState(address);
  if (read === null) throw new Error(`No contract at ${address}`);
  return FitChallenge.ledger(read.contractState.deserialize({ v9: ContractState }).data);
}
