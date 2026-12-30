import type { FitPrivateState } from '@fit-challenge/contract';
import { PRIVATE_STATE_ID } from '@fit-challenge/contract';
import type { ConnectedAPI } from '@midnightntwrk/dapp-connector-api';
import { dappConnectorProofProvider } from '@midnightntwrk/midnight-js-dapp-connector-proof-provider';
import { FetchZkConfigProvider } from '@midnightntwrk/midnight-js-fetch-zk-config-provider';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import { CostModel, Transaction } from '@midnightntwrk/midnight-js-protocol/v9';
import { createLedger9MidnightProvider, createLedger9WalletProvider } from '@midnightntwrk/midnight-js-types';
import { fromHex, toHex, validatePassword } from '@midnightntwrk/midnight-js-utils';
import { Buffer } from 'buffer';
import type { FitCircuits } from '@fit-challenge/contract';
import { ZK_BASE, type FitProviders } from './contract';
import { NETWORK_ID } from './wallet';

// Midnight.js decodes Bech32m keys with the Buffer global, which browsers lack.
Object.assign(globalThis, { Buffer });

const DEFAULT_INDEXER = {
  preview: ['https://indexer.preview.midnight.network/api/v4/graphql', 'wss://indexer.preview.midnight.network/api/v4/graphql/ws'],
} as Record<string, [string, string]>;

/** Read-only access to public state, before a wallet is connected. */
export function publicReader() {
  const [http, ws] = [
    import.meta.env.VITE_INDEXER_URI ?? DEFAULT_INDEXER[NETWORK_ID]?.[0],
    import.meta.env.VITE_INDEXER_WS_URI ?? DEFAULT_INDEXER[NETWORK_ID]?.[1],
  ];
  if (!http || !ws) throw new Error(`Set VITE_INDEXER_URI and VITE_INDEXER_WS_URI for ${NETWORK_ID}`);
  return indexerPublicDataProvider(http, ws);
}

export async function buildProviders(api: ConnectedAPI, password: string): Promise<FitProviders> {
  // the store checks the password on its first write; check it up front
  validatePassword(password);
  const config = await api.getConfiguration();
  const indexerUri: string = import.meta.env.VITE_INDEXER_URI ?? config.indexerUri;
  const indexerWsUri: string = import.meta.env.VITE_INDEXER_WS_URI ?? config.indexerWsUri;
  const { unshieldedAddress } = await api.getUnshieldedAddress();
  const { shieldedCoinPublicKey, shieldedEncryptionPublicKey } = await api.getShieldedAddresses();

  const zkConfigProvider = new FetchZkConfigProvider<FitCircuits>(ZK_BASE, { fetchFunc: fetch.bind(window) });

  return {
    privateStateProvider: levelPrivateStateProvider<typeof PRIVATE_STATE_ID, FitPrivateState>({
      privateStoragePasswordProvider: () => password,
      accountId: unshieldedAddress,
    }),
    publicDataProvider: indexerPublicDataProvider(indexerUri, indexerWsUri),
    zkConfigProvider,
    proofProvider: await dappConnectorProofProvider(api, zkConfigProvider, CostModel.initialCostModel()),
    walletProvider: createLedger9WalletProvider({
      getCoinPublicKey: () => shieldedCoinPublicKey,
      getEncryptionPublicKey: () => shieldedEncryptionPublicKey,
      balanceTx: async (tx) => {
        const balanced = await api.balanceUnsealedTransaction(toHex(tx.serialize()));
        return fromHex(balanced.tx);
      },
    }),
    midnightProvider: createLedger9MidnightProvider(async (tx) => {
      await api.submitTransaction(toHex(tx.serialize()));
      return tx.deserialize({ v9: Transaction }).identifiers()[0];
    }),
    config: { networkId: NETWORK_ID, ttlSeconds: 3600 },
  };
}
