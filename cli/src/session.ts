import type { WalletFacade } from '@midnightntwrk/wallet-sdk';
import { buildProviders } from './providers.js';
import { deriveWalletKeys, readSeed, type WalletKeys } from './keys.js';
import { buildWallet, loadWalletState, prepareWallet, saveWalletState, walletStateFile } from './wallet.js';
import type { FitProviders } from './contract.js';

export interface Session {
  wallet: WalletFacade;
  keys: WalletKeys;
  providers: FitProviders;
  close(): Promise<void>;
}

/** Build the admin wallet from .env, sync it and wire the providers. */
export async function openSession(): Promise<Session> {
  const keys = deriveWalletKeys(readSeed());
  const stateFile = walletStateFile(keys);
  const wallet = await buildWallet(keys, loadWalletState(stateFile));
  console.log(`Wallet ${keys.unshieldedKeystore.getBech32Address().asString()} syncing...`);
  const state = await prepareWallet(wallet, keys);
  const providers = buildProviders(wallet, keys, state);
  return {
    wallet,
    keys,
    providers,
    async close() {
      await wallet.waitForSyncedState();
      await saveWalletState(wallet, stateFile);
      await wallet.stop();
    },
  };
}
