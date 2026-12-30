// Runs the compiled contract locally (no node, no proofs) through whole challenges.
// Needs `npm run compact` first.
import {
  createCircuitContext,
  createConstructorContext,
  dummyContractAddress,
  type CircuitContext,
} from '@midnight-ntwrk/compact-runtime';
import { Contract, ledger, pureCircuits } from '../src/managed/fit-challenge/contract/index.js';

type PS = Record<string, never>;
const COIN_PK = 'ab'.repeat(32);
const DAY = 86_400;

export const secret = (n: number) => new Uint8Array(32).fill(n);
export const addr = (n: number) => ({ bytes: new Uint8Array(32).fill(100 + n) });

export class Sim {
  readonly contract = new Contract<PS>({});
  readonly address = dummyContractAddress();
  private state: any;
  now: number;

  private constructor(state: any, now: number) {
    this.state = state;
    this.now = now;
  }

  static async deploy(o: { start: number; days: number; reps: number; stake: bigint; capacity: number; adminSecret: Uint8Array; now: number }) {
    const c = new Contract<PS>({});
    const r = await c.initialState(createConstructorContext({}, COIN_PK), BigInt(o.start), BigInt(o.days), BigInt(o.reps), o.stake, BigInt(o.capacity), addr(0), o.adminSecret);
    return new Sim(r.currentContractState.data, o.now);
  }

  ledger() {
    return ledger(this.state);
  }

  private ctx(circuitId: string): CircuitContext<PS> {
    return createCircuitContext<PS>({
      circuitId,
      contractAddress: this.address,
      coinPublicKeyOrZswapState: COIN_PK,
      contractState: this.state,
      privateState: {},
      time: this.now,
    });
  }

  async call(name: 'join' | 'markDay' | 'finalize' | 'claim' | 'refund', ...args: any[]) {
    const r = await (this.contract.impureCircuits as any)[name](this.ctx(name), ...args);
    this.state = r.context.queryContexts[this.address].state;
    return r;
  }
}

export { DAY, pureCircuits };
