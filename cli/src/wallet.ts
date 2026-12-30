import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  DustWallet,
  NoOpTransactionHistoryStorage,
  PublicKey,
  ShieldedWallet,
  UnshieldedWallet,
  WalletFacade,
  type FinalizedTx,
} from '@midnightntwrk/wallet-sdk';
import * as Rx from 'rxjs';
import { CONFIG, NETWORK_ID, STATE_DIR } from './config.js';
import type { WalletKeys } from './keys.js';

export type SavedWalletState = { shielded: string; unshielded: string; dust: string };

export const buildWallet = async (keys: WalletKeys, saved?: SavedWalletState): Promise<WalletFacade> => {
  const { seeds, unshieldedKeystore } = keys;
  const wallet = await WalletFacade.init({
    configuration: {
      networkId: NETWORK_ID,
      indexerClientConnection: { indexerHttpUrl: CONFIG.indexerHttpUrl, indexerWsUrl: CONFIG.indexerWsUrl },
      provingServerUrl: new URL(CONFIG.proofServer),
      relayURL: new URL(CONFIG.node.replace(/^http/, 'ws')),
      txHistoryStorage: new NoOpTransactionHistoryStorage(),
      costParameters: { additionalFeeOverhead: 300_000_000_000_000n, feeBlocksMargin: 5 },
    },
    shielded: (cfg) => (saved ? ShieldedWallet(cfg).restore(saved.shielded) : ShieldedWallet(cfg).startWithSeed(seeds.shielded)),
    unshielded: (cfg) =>
      saved ? UnshieldedWallet(cfg).restore(saved.unshielded) : UnshieldedWallet(cfg).startWithPublicKey(PublicKey.fromKeyStore(unshieldedKeystore)),
    dust: (cfg) => (saved ? DustWallet(cfg).restore(saved.dust) : DustWallet(cfg).startWithSeed(seeds.dust)),
  });
  await wallet.start(seeds);
  return wallet;
};

export const walletStateFile = (keys: WalletKeys): string =>
  join(STATE_DIR, `wallet-state-${NETWORK_ID}-${keys.unshieldedKeystore.getBech32Address().asString()}.json`);

export const loadWalletState = (file: string): SavedWalletState | undefined =>
  existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as SavedWalletState) : undefined;

export const saveWalletState = async (wallet: WalletFacade, file: string): Promise<void> => {
  const state: SavedWalletState = {
    shielded: await wallet.shielded.serializeState(),
    unshielded: await wallet.unshielded.serializeState(),
    dust: await wallet.dust.serializeState(),
  };
  mkdirSync(STATE_DIR, { recursive: true });
  writeFileSync(`${file}.tmp`, JSON.stringify(state), { mode: 0o600 });
  renameSync(`${file}.tmp`, file);
};

/** Retries a submit. A retry can be refused as a duplicate if the first attempt landed. */
export const submitWithRetry = async (wallet: WalletFacade, tx: FinalizedTx, attempts = 3) => {
  for (let i = 1; ; i++) {
    try {
      return await wallet.submitTransaction(tx);
    } catch (e) {
      if (i >= attempts) throw e;
      console.warn(`submit failed (${(e as Error).message}), retrying`);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
};

/** Sync, register NIGHT for DUST generation if needed, and wait for a DUST fee budget. */
export const prepareWallet = async (wallet: WalletFacade, keys: WalletKeys, feeBudget = 1_500_000_000_000_000n) => {
  const { unshieldedKeystore } = keys;
  let state = await wallet.waitForSyncedState();
  const unregistered = state.unshielded.availableCoins.filter((coin) => coin.meta?.registeredForDustGeneration !== true);
  if (unregistered.length > 0) {
    const { fee } = await wallet.estimateRegistration(unregistered);
    await wallet.waitForGeneratedDust(unregistered, fee);
    const recipe = await wallet.registerNightUtxosForDustGeneration(unregistered, unshieldedKeystore.getPublicKey(), (payload) =>
      unshieldedKeystore.signDataAsync(payload),
    );
    await submitWithRetry(wallet, await wallet.finalizeRecipe(recipe));
    console.log(`Registered ${unregistered.length} NIGHT UTXO(s) for DUST generation`);
  }
  console.log('Waiting for enough DUST to pay fees...');
  state = await Rx.firstValueFrom(
    wallet.state().pipe(
      Rx.filter((s) => s.isSynced),
      Rx.filter((s) => s.dust.balance(new Date()) >= feeBudget),
    ),
  );
  return state;
};
