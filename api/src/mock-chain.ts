import { claimArgs, finalizeArgs, feeOf } from "./settlement.js";
import { DAY_MS, FINALIZE_DELAY_MS, type Challenge, type ExerciseId, type Status } from "./types.js";

export const DEMO_FAUCET = 1_000_000_000n; // 1,000 NIGHT

interface State {
  admin: string;
  balances: Record<string, bigint>;
  adminEarnings: bigint;
  escrow: bigint;
  /** dev time travel, added to the real clock */
  timeOffset: number;
  challenges: Challenge[];
}

export interface Storage {
  load(): string | null;
  save(s: string): void;
}

export interface CreateParams {
  title: string;
  exercise: ExerciseId;
  dailyReps: number;
  days: number;
  stake: bigint;
  capacity: number;
  startTime: number;
}

/**
 * Local demo chain with the same rules as contract/src/fit-challenge.compact:
 * join before the start time, one record per person per day inside that
 * day's window, anyone finalizes after the end, refunds if fewer than two
 * people joined. Lets the whole flow run without a node or wallet.
 */
export class MockChain {
  private s: State;

  constructor(admin: string, private storage?: Storage, private clock: () => number = () => Date.now()) {
    const raw = storage?.load();
    this.s = raw ? revive(raw) : { admin, balances: {}, adminEarnings: 0n, escrow: 0n, timeOffset: 0, challenges: [] };
  }

  admin() { return this.s.admin; }
  adminEarnings() { return this.s.adminEarnings; }
  escrow() { return this.s.escrow; }
  now() { return this.clock() + this.s.timeOffset; }

  /** dev only: move the demo clock forward */
  travel(ms: number) {
    this.s.timeOffset += ms;
    this.persist();
  }

  balanceOf(who: string): bigint {
    if (!(who in this.s.balances)) this.s.balances[who] = DEMO_FAUCET;
    return this.s.balances[who];
  }

  challenges() { return this.s.challenges; }

  challenge(id: number): Challenge {
    const c = this.s.challenges.find((x) => x.id === id);
    if (!c) throw new Error("challenge not found");
    return c;
  }

  endTime(c: Challenge) { return c.startTime + c.days * DAY_MS; }

  status(c: Challenge): Status {
    if (c.phase === "settled") return "settled";
    if (c.phase === "canceled") return "canceled";
    const now = this.now();
    if (now < c.startTime) return "matching";
    if (c.participants.length < 2) return "canceled";
    if (now < this.endTime(c)) return "active";
    return "ended";
  }

  currentDay(c: Challenge): number {
    return Math.floor((this.now() - c.startTime) / DAY_MS);
  }

  canFinalize(c: Challenge) {
    return this.status(c) === "ended" && this.now() >= this.endTime(c) + FINALIZE_DELAY_MS;
  }

  createChallenge(caller: string, p: CreateParams): Challenge {
    if (caller !== this.s.admin) throw new Error("only the admin");
    if (!p.title.trim()) throw new Error("title required");
    if (!Number.isInteger(p.days) || p.days < 1 || p.days > 365) throw new Error("days 1-365");
    if (!Number.isInteger(p.dailyReps) || p.dailyReps < 1 || p.dailyReps > 10_000) throw new Error("reps 1-10000");
    if (!Number.isInteger(p.capacity) || p.capacity < 2 || p.capacity > 1000) throw new Error("people 2-1000");
    if (p.stake <= 0n) throw new Error("stake must be positive");
    if (!(p.startTime > this.now())) throw new Error("start time must be in the future");
    const c: Challenge = {
      id: this.s.challenges.reduce((m, x) => Math.max(m, x.id), 0) + 1,
      title: p.title.trim(),
      exercise: p.exercise,
      dailyReps: p.dailyReps,
      days: p.days,
      stake: p.stake,
      capacity: p.capacity,
      startTime: p.startTime,
      phase: "open",
      forfeited: 0n,
      participants: [],
    };
    this.s.challenges.push(c);
    this.persist();
    return c;
  }

  join(caller: string, id: number) {
    const c = this.challenge(id);
    if (c.phase !== "open") throw new Error("challenge closed");
    if (this.now() >= c.startTime) throw new Error("matching has ended");
    if (c.participants.length >= c.capacity) throw new Error("challenge is full");
    if (caller === this.s.admin) throw new Error("admin cannot join");
    if (c.participants.some((p) => p.id === caller)) throw new Error("already joined");
    const bal = this.balanceOf(caller);
    if (bal < c.stake) throw new Error("not enough NIGHT");
    this.s.balances[caller] = bal - c.stake;
    this.s.escrow += c.stake;
    c.participants.push({ id: caller, doneDays: 0, nextDay: 0, repsByDay: {}, claimed: false });
    this.persist();
  }

  /** attester records today's result (contract: markDay) */
  recordWorkout(caller: string, id: number, who: string, reps: number): { counted: boolean } {
    if (caller !== this.s.admin) throw new Error("only the attester");
    const c = this.challenge(id);
    if (this.status(c) !== "active") throw new Error("challenge is not active");
    const p = c.participants.find((x) => x.id === who);
    if (!p) throw new Error("not a participant");
    if (!Number.isInteger(reps) || reps < 0) throw new Error("bad rep count");
    const day = this.currentDay(c);
    p.repsByDay[day] = Math.max(p.repsByDay[day] ?? 0, reps);
    let counted = false;
    if (reps >= c.dailyReps && day >= p.nextDay) {
      p.nextDay = day + 1;
      p.doneDays += 1;
      counted = true;
    }
    this.persist();
    return { counted };
  }

  totals(c: Challenge) {
    return {
      stake: c.stake,
      days: BigInt(c.days),
      participants: BigInt(c.participants.length),
      totalDone: BigInt(c.participants.reduce((a, p) => a + p.doneDays, 0)),
      winners: BigInt(c.participants.filter((p) => p.doneDays === c.days).length),
    };
  }

  /** anyone, after the end (contract: finalize) */
  finalize(id: number) {
    const c = this.challenge(id);
    if (!this.canFinalize(c)) throw new Error("challenge has not ended");
    const { forfeitedQ, feeQ } = finalizeArgs(this.totals(c));
    c.forfeited = forfeitedQ;
    c.phase = "settled";
    this.s.escrow -= feeQ;
    this.s.adminEarnings += feeQ;
    this.persist();
    return { forfeited: forfeitedQ, fee: feeQ };
  }

  payoutFor(c: Challenge, who: string) {
    const p = c.participants.find((x) => x.id === who);
    if (!p) throw new Error("not a participant");
    return claimArgs(this.totals(c), c.forfeited, BigInt(p.doneDays));
  }

  claim(caller: string, id: number): bigint {
    const c = this.challenge(id);
    if (c.phase !== "settled") throw new Error("not settled");
    const p = c.participants.find((x) => x.id === caller);
    if (!p) throw new Error("not a participant");
    if (p.claimed) throw new Error("already claimed");
    const amt = this.payoutFor(c, caller).payoutQ;
    p.claimed = true;
    this.s.escrow -= amt;
    this.s.balances[caller] = this.balanceOf(caller) + amt;
    this.persist();
    return amt;
  }

  refund(caller: string, id: number): bigint {
    const c = this.challenge(id);
    if (this.status(c) !== "canceled") throw new Error("challenge started");
    const p = c.participants.find((x) => x.id === caller);
    if (!p) throw new Error("not a participant");
    if (p.claimed) throw new Error("already refunded");
    p.claimed = true;
    c.phase = "canceled";
    this.s.escrow -= c.stake;
    this.s.balances[caller] = this.balanceOf(caller) + c.stake;
    this.persist();
    return c.stake;
  }

  fee(c: Challenge) {
    return feeOf({ stake: c.stake, participants: BigInt(c.participants.length) });
  }

  reset() {
    this.s = { admin: this.s.admin, balances: {}, adminEarnings: 0n, escrow: 0n, timeOffset: 0, challenges: [] };
    this.persist();
  }

  private persist() {
    this.storage?.save(JSON.stringify(this.s, (_k, v) => (typeof v === "bigint" ? { $big: v.toString() } : v)));
  }
}

function revive(raw: string): State {
  return JSON.parse(raw, (_k, v) => (v && typeof v === "object" && "$big" in v ? BigInt(v.$big) : v));
}
