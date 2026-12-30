// Re-exports the compiler output plus the private state shape shared by the
// CLI and the web app. Run `npm run compact` first: it generates ./managed.
export * as FitChallenge from './managed/fit-challenge/contract/index.js';
export type { Ledger } from './managed/fit-challenge/contract/index.js';

/** Compact's UserAddress struct as the generated code types it */
export type UserAddress = { bytes: Uint8Array };
export { Phase, pureCircuits } from './managed/fit-challenge/contract/index.js';

/** The participant's or attester's secret. It never leaves the device. */
export type FitPrivateState = { readonly secretKey: Uint8Array };

export const PRIVATE_STATE_ID = 'fitChallengePrivateState';
export const CONTRACT_NAME = 'fit-challenge';

export type FitCircuits = 'join' | 'markDay' | 'finalize' | 'claim' | 'refund';

export const DAY_SECONDS = 86_400n;
/** markDay is accepted until this long after a day ends */
export const MARK_GRACE_SECONDS = 3_600n;
/** finalize is accepted from this long after the last day ends */
export const FINALIZE_DELAY_SECONDS = 3_600n;

export const createPrivateState = (secretKey?: Uint8Array): FitPrivateState => ({
  secretKey: secretKey ?? crypto.getRandomValues(new Uint8Array(32)),
});
