/// <reference types="vite/client" />
import '@midnightntwrk/dapp-connector-api';

interface ImportMetaEnv {
  readonly VITE_NETWORK_ID?: string;
  readonly VITE_INDEXER_URI?: string;
  readonly VITE_INDEXER_WS_URI?: string;
  readonly VITE_ATTESTER_URL?: string;
}
