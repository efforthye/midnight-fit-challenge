import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// Secrets live in the repository root .env (gitignored). See .env.example.
const envFile = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFile)) process.loadEnvFile(envFile);

export type NetworkName = 'preview' | 'preprod' | 'undeployed';

export const NETWORK: NetworkName = (process.env.MIDNIGHT_NETWORK as NetworkName) ?? 'preview';

const proofServer = process.env.PROOF_SERVER_URL ?? 'http://127.0.0.1:6300';

const ENDPOINTS: Record<NetworkName, { indexerHttpUrl: string; indexerWsUrl: string; node: string }> = {
  preview: {
    indexerHttpUrl: 'https://indexer.preview.midnight.network/api/v4/graphql',
    indexerWsUrl: 'wss://indexer.preview.midnight.network/api/v4/graphql/ws',
    node: 'https://rpc.preview.midnight.network',
  },
  preprod: {
    // Preprod needs a Blockfrost Midnight project token
    indexerHttpUrl: `https://midnight-preprod.blockfrost.io/api/v0?project_id=${process.env.BLOCKFROST_PROJECT_ID ?? ''}`,
    indexerWsUrl: `wss://midnight-preprod.blockfrost.io/api/v0/ws?project_id=${process.env.BLOCKFROST_PROJECT_ID ?? ''}`,
    node: `https://rpc.midnight-preprod.blockfrost.io?project_id=${process.env.BLOCKFROST_PROJECT_ID ?? ''}`,
  },
  undeployed: {
    indexerHttpUrl: 'http://127.0.0.1:8088/api/v4/graphql',
    indexerWsUrl: 'ws://127.0.0.1:8088/api/v4/graphql/ws',
    node: 'http://127.0.0.1:9944',
  },
};

export const NETWORK_ID = NETWORK;
export const CONFIG = { ...ENDPOINTS[NETWORK], proofServer };

export const MANAGED_DIR = fileURLToPath(new URL('../../contract/src/managed/fit-challenge', import.meta.url));
export const STATE_DIR = fileURLToPath(new URL('../.state/', import.meta.url));
export const DEPLOYMENTS_FILE = fileURLToPath(new URL(`../../deployments/${NETWORK}.json`, import.meta.url));

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} in .env (see .env.example)`);
  return v;
}
