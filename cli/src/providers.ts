import type { WalletFacade } from '@midnightntwrk/wallet-sdk';
import { httpClientProofProvider } from '@midnightntwrk/midnight-js-http-client-proof-provider';
import { indexerPublicDataProvider } from '@midnightntwrk/midnight-js-indexer-public-data-provider';
import { levelPrivateStateProvider } from '@midnightntwrk/midnight-js-level-private-state-provider';
import { NodeZkConfigProvider } from '@midnightntwrk/midnight-js-node-zk-config-provider';
import { createLedger9MidnightProvider, createLedger9WalletProvider } from '@midnightntwrk/midnight-js-types';
import { ttlOneHour } from '@midnightntwrk/midnight-js-utils';
import { CONFIG, MANAGED_DIR, NETWORK_ID, STATE_DIR, requireEnv } from './config.js';
import type { FitProviders } from './contract.js';
import type { WalletKeys } from './keys.js';
import { submitWithRetry } from './wallet.js';

type SyncedState = Awaited<ReturnType<WalletFacade['waitForSyncedState']>>;

export const buildProviders = (wallet: WalletFacade, keys: WalletKeys, state: SyncedState): FitProviders => {
  const { coinPublicKey, encryptionPublicKey } = state.shielded;
  const walletProvider = createLedger9WalletProvider({
    getCoinPublicKey: () => coinPublicKey.toHexString(),
    getEncryptionPublicKey: () => encryptionPublicKey.toHexString(),
    balanceTx: async (tx, ttl = ttlOneHour()) => {
      const unbound = wallet.adoptTransaction(tx.serialize(), 'Unbound');
      const recipe = await wallet.balanceUnboundTransaction(unbound, { ttl });
      return await wallet.finalizeRecipe(recipe);
    },
  });
  const midnightProvider = createLedger9MidnightProvider((tx) =>
    submitWithRetry(wallet, wallet.adoptTransaction(tx.serialize(), 'Finalized')),
  );
  const zkConfigProvider = new NodeZkConfigProvider<'join' | 'markDay' | 'finalize' | 'claim' | 'refund'>(MANAGED_DIR);
  return {
    privateStateProvider: levelPrivateStateProvider({
      midnightDbName: `${STATE_DIR}level-${NETWORK_ID}`,
      privateStateStoreName: 'fit-challenge-private-state',
      signingKeyStoreName: 'fit-challenge-signing-keys',
      privateStoragePasswordProvider: () => requireEnv('PRIVATE_STATE_PASSWORD'),
      accountId: keys.unshieldedKeystore.getBech32Address().asString(),
    }),
    publicDataProvider: indexerPublicDataProvider(CONFIG.indexerHttpUrl, CONFIG.indexerWsUrl),
    zkConfigProvider,
    proofProvider: httpClientProofProvider(CONFIG.proofServer, zkConfigProvider),
    walletProvider,
    midnightProvider,
    config: { networkId: NETWORK_ID, ttlSeconds: 3600 },
  };
};
