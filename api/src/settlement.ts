/**
 * Settlement math, identical to contracts/fit-challenge.compact.
 *
 * Amounts are bigint in STAR (1 NIGHT = 1,000,000 STAR). Every division
 * floors, exactly as the contract checks it, so the values computed here are
 * the arguments the contract accepts for finalize() and claim().
 *
 *   forfeited = stake * (participants * days - totalDone) / days
 *   fee       = pot / 100                                    (to the admin)
 *   refund_i  = stake * done_i / days
 *   bonus_i   = forfeited / winners      if done_i == days and winners > 0
 *             = 0                        if done_i < days and winners > 0
 *             = forfeited / participants if winners == 0
 *   payout_i  = (refund_i + bonus_i) * 9900 / 10000
 *
 * pot = fee + sum(payout) + dust, where dust is a few STAR of rounding that
 * stays in the contract.
 */

export const STAR_PER_NIGHT = 1_000_000n;
export const FEE_DIVISOR = 100n; // 1%
export const PAYOUT_BPS = 9_900n;
export const BPS = 10_000n;

export interface ParticipantResult {
  id: string;
  completedDays: number;
}

export interface Payout {
  id: string;
  completedDays: number;
  refund: bigint;
  bonus: bigint;
  gross: bigint;
  payout: bigint;
}

export interface Settlement {
  pot: bigint;
  forfeited: bigint;
  fee: bigint;
  winners: number;
  payouts: Payout[];
  dust: bigint;
}

export interface Totals {
  stake: bigint;
  days: bigint;
  participants: bigint;
  totalDone: bigint;
  winners: bigint;
}

export function forfeitedOf(t: Totals): bigint {
  const missed = t.participants * t.days - t.totalDone;
  if (missed < 0n) throw new Error("totalDone exceeds participants * days");
  return (t.stake * missed) / t.days;
}

export function feeOf(t: Pick<Totals, "stake" | "participants">): bigint {
  return (t.stake * t.participants) / FEE_DIVISOR;
}

/** Arguments for finalize(forfeitedQ, feeQ). */
export function finalizeArgs(t: Totals): { forfeitedQ: bigint; feeQ: bigint } {
  return { forfeitedQ: forfeitedOf(t), feeQ: feeOf(t) };
}

/** One participant's payout. `forfeited` is the value stored at finalize. */
export function payoutOf(
  t: Omit<Totals, "totalDone">,
  forfeited: bigint,
  done: bigint,
): { refund: bigint; bonus: bigint; gross: bigint; payout: bigint } {
  const refund = (t.stake * done) / t.days;
  let bonus = 0n;
  if (t.winners > 0n) {
    if (done === t.days) bonus = forfeited / t.winners;
  } else {
    bonus = forfeited / t.participants;
  }
  const gross = refund + bonus;
  return { refund, bonus, gross, payout: (gross * PAYOUT_BPS) / BPS };
}

/** Arguments for claim(secret, refundQ, bonusQ, payoutQ). */
export function claimArgs(t: Omit<Totals, "totalDone">, forfeited: bigint, done: bigint) {
  const p = payoutOf(t, forfeited, done);
  return { refundQ: p.refund, bonusQ: p.bonus, payoutQ: p.payout };
}

/** Whole settlement from per-person results (used by the demo and tests). */
export function settle(stake: bigint, days: number, results: ParticipantResult[]): Settlement {
  if (stake <= 0n) throw new Error("stake must be positive");
  if (!Number.isInteger(days) || days <= 0) throw new Error("days must be a positive integer");
  if (results.length === 0) throw new Error("no participants");
  const seen = new Set<string>();
  for (const r of results) {
    if (seen.has(r.id)) throw new Error(`duplicate participant ${r.id}`);
    seen.add(r.id);
    if (!Number.isInteger(r.completedDays) || r.completedDays < 0 || r.completedDays > days) {
      throw new Error(`completedDays out of range for ${r.id}`);
    }
  }
  const t: Totals = {
    stake,
    days: BigInt(days),
    participants: BigInt(results.length),
    totalDone: results.reduce((a, r) => a + BigInt(r.completedDays), 0n),
    winners: BigInt(results.filter((r) => r.completedDays === days).length),
  };
  const forfeited = forfeitedOf(t);
  const fee = feeOf(t);
  const payouts = results.map((r) => ({ id: r.id, completedDays: r.completedDays, ...payoutOf(t, forfeited, BigInt(r.completedDays)) }));
  const pot = stake * t.participants;
  const dust = pot - fee - payouts.reduce((a, p) => a + p.payout, 0n);
  return { pot, forfeited, fee, winners: Number(t.winners), payouts, dust };
}

/** Format STAR as NIGHT for display. */
export function formatNight(star: bigint): string {
  const neg = star < 0n;
  const a = neg ? -star : star;
  const whole = a / STAR_PER_NIGHT;
  const frac = (a % STAR_PER_NIGHT).toString().padStart(6, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole.toLocaleString("en-US")}${frac ? "." + frac : ""}`;
}

/** Parse a NIGHT amount like "12.5" into STAR. */
export function parseNight(s: string): bigint {
  const v = s.trim().replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(v)) throw new Error(`bad amount: ${s}`);
  const [w, f = ""] = v.split(".");
  if (f.length > 6) throw new Error(`at most 6 decimals: ${s}`);
  return BigInt(w) * STAR_PER_NIGHT + BigInt(f.padEnd(6, "0"));
}
