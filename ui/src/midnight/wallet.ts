import type { ConnectedAPI, InitialAPI } from '@midnightntwrk/dapp-connector-api';

// Lowercase, exactly as the wallet and Midnight.js expect it.
export const NETWORK_ID: string = import.meta.env.VITE_NETWORK_ID ?? 'preview';

// Each installed wallet adds an entry to window.midnight under a random key,
// so pick wallets by their API version rather than by key.
export const findWallets = (): InitialAPI[] =>
  Object.values(window.midnight ?? {}).filter(
    (w) => typeof w?.connect === 'function' && typeof w.apiVersion === 'string' && w.apiVersion.startsWith('4.'),
  );

export async function connectWallet(wallet: InitialAPI): Promise<ConnectedAPI> {
  const api = await wallet.connect(NETWORK_ID);
  const status = await api.getConnectionStatus();
  if (status.status !== 'connected' || status.networkId !== NETWORK_ID) {
    throw new Error(`Switch Lace to the ${NETWORK_ID} network`);
  }
  return api;
}
