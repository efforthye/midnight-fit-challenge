import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export enum Phase { open = 0, settled = 1, canceled = 2 }

export type Witnesses<PS> = {
}

export type ImpureCircuits<PS> = {
  join(context: __compactRuntime.CircuitContext<PS>,
       address_0: { bytes: Uint8Array },
       secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  markDay(context: __compactRuntime.CircuitContext<PS>,
          who_0: Uint8Array,
          day_0: bigint,
          secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  finalize(context: __compactRuntime.CircuitContext<PS>,
           forfeitedQ_0: bigint,
           feeQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  claim(context: __compactRuntime.CircuitContext<PS>,
        secret_0: Uint8Array,
        refundQ_0: bigint,
        bonusQ_0: bigint,
        payoutQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  refund(context: __compactRuntime.CircuitContext<PS>, secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type ProvableCircuits<PS> = {
  join(context: __compactRuntime.CircuitContext<PS>,
       address_0: { bytes: Uint8Array },
       secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  markDay(context: __compactRuntime.CircuitContext<PS>,
          who_0: Uint8Array,
          day_0: bigint,
          secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  finalize(context: __compactRuntime.CircuitContext<PS>,
           forfeitedQ_0: bigint,
           feeQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  claim(context: __compactRuntime.CircuitContext<PS>,
        secret_0: Uint8Array,
        refundQ_0: bigint,
        bonusQ_0: bigint,
        payoutQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  refund(context: __compactRuntime.CircuitContext<PS>, secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type PureCircuits = {
  participantKey(secret_0: Uint8Array): Uint8Array;
  attesterKey(secret_0: Uint8Array): Uint8Array;
}

export type Circuits<PS> = {
  participantKey(context: __compactRuntime.CircuitContext<PS>,
                 secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  attesterKey(context: __compactRuntime.CircuitContext<PS>, secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  join(context: __compactRuntime.CircuitContext<PS>,
       address_0: { bytes: Uint8Array },
       secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  markDay(context: __compactRuntime.CircuitContext<PS>,
          who_0: Uint8Array,
          day_0: bigint,
          secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  finalize(context: __compactRuntime.CircuitContext<PS>,
           forfeitedQ_0: bigint,
           feeQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  claim(context: __compactRuntime.CircuitContext<PS>,
        secret_0: Uint8Array,
        refundQ_0: bigint,
        bonusQ_0: bigint,
        payoutQ_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  refund(context: __compactRuntime.CircuitContext<PS>, secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type Ledger = {
  readonly adminKey: Uint8Array;
  readonly adminAddress: { bytes: Uint8Array };
  readonly startTime: bigint;
  readonly days: bigint;
  readonly dailyReps: bigint;
  readonly stake: bigint;
  readonly capacity: bigint;
  readonly phase: Phase;
  readonly participants: bigint;
  payTo: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): { bytes: Uint8Array };
    [Symbol.iterator](): Iterator<[Uint8Array, { bytes: Uint8Array }]>
  };
  doneDays: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): bigint;
    [Symbol.iterator](): Iterator<[Uint8Array, bigint]>
  };
  nextDay: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): bigint;
    [Symbol.iterator](): Iterator<[Uint8Array, bigint]>
  };
  readonly totalDone: bigint;
  readonly winners: bigint;
  readonly forfeited: bigint;
  claimed: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
}

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>,
               start_0: bigint,
               numDays_0: bigint,
               repsPerDay_0: bigint,
               stakeStar_0: bigint,
               maxPeople_0: bigint,
               feeTo_0: { bytes: Uint8Array },
               adminSecret_0: Uint8Array): Promise<__compactRuntime.ConstructorResult<PS>>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
export declare const expectedVk: Record<string, string>;
export declare const circuitSignatures: __compactRuntime.CircuitSignatures;
export declare const declaredInterfaces: __compactRuntime.DeclaredInterfaces;
