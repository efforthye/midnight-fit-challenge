import { describe, expect, it } from 'vitest';
import { claimArgs, finalizeArgs, settle } from '../../api/src/settlement.js';
import { DAY, Sim, addr, pureCircuits, secret } from './simulator.js';

const ADMIN = secret(1);
const T0 = 1_900_000_000; // deploy time (seconds)
const START = T0 + 3600;
const STAKE = 10_000_000n; // 10 NIGHT

async function setup(days = 3, capacity = 4) {
  return Sim.deploy({ start: START, days, reps: 30, stake: STAKE, capacity, adminSecret: ADMIN, now: T0 });
}
const id = (n: number) => pureCircuits.participantKey(secret(10 + n));
const totals = (s: Sim) => {
  const l = s.ledger();
  return { stake: l.stake, days: l.days, participants: l.participants, totalDone: l.totalDone, winners: l.winners };
};

describe('fit-challenge contract', () => {
  it('runs a full challenge and pays what settle() says', async () => {
    const s = await setup(3);
    for (const n of [1, 2, 3]) await s.call('join', addr(n), secret(10 + n));
    expect(s.ledger().participants).toBe(3n);

    // A does 3/3, B does 3/3, C does 1/3
    for (let d = 0; d < 3; d++) {
      s.now = START + d * DAY + 600;
      await s.call('markDay', id(1), BigInt(d), ADMIN);
      await s.call('markDay', id(2), BigInt(d), ADMIN);
      if (d === 0) await s.call('markDay', id(3), BigInt(d), ADMIN);
    }
    expect(s.ledger().winners).toBe(2n);
    expect(s.ledger().totalDone).toBe(7n);

    s.now = START + 3 * DAY + 3600;
    const f = finalizeArgs(totals(s));
    await s.call('finalize', f.forfeitedQ, f.feeQ);
    const expected = settle(STAKE, 3, [
      { id: 'a', completedDays: 3 },
      { id: 'b', completedDays: 3 },
      { id: 'c', completedDays: 1 },
    ]);
    expect(s.ledger().forfeited).toBe(expected.forfeited);

    for (const [n, done] of [[1, 3n], [2, 3n], [3, 1n]] as const) {
      const a = claimArgs(totals(s), s.ledger().forfeited, done);
      await s.call('claim', secret(10 + n), a.refundQ, a.bonusQ, a.payoutQ);
    }
    expect(s.ledger().claimed.size()).toBe(3n);
  });

  it('rejects joining after the start, twice, or over capacity', async () => {
    const s = await setup(3, 2);
    await s.call('join', addr(1), secret(11));
    await expect(s.call('join', addr(1), secret(11))).rejects.toThrow(/already joined/);
    await s.call('join', addr(2), secret(12));
    await expect(s.call('join', addr(3), secret(13))).rejects.toThrow(/full/);
    const late = await setup(3, 4);
    late.now = START;
    await expect(late.call('join', addr(1), secret(11))).rejects.toThrow(/matching has ended/);
  });

  it('enforces the attester and the day window', async () => {
    const s = await setup(3);
    await s.call('join', addr(1), secret(11));
    await s.call('join', addr(2), secret(12));
    await expect(s.call('markDay', id(1), 0n, ADMIN)).rejects.toThrow(/has not started/);
    s.now = START + 10;
    await expect(s.call('markDay', id(1), 0n, secret(11))).rejects.toThrow(/only the attester/);
    await s.call('markDay', id(1), 0n, ADMIN);
    await expect(s.call('markDay', id(1), 0n, ADMIN)).rejects.toThrow(/already recorded/);
    s.now = START + DAY + 3600 + 1; // past day 0 grace
    await expect(s.call('markDay', id(2), 0n, ADMIN)).rejects.toThrow(/day is closed/);
    await expect(s.call('markDay', id(9), 1n, ADMIN)).rejects.toThrow(/not a participant/);
  });

  it('rejects wrong quotients and early or repeated settlement', async () => {
    const s = await setup(2);
    await s.call('join', addr(1), secret(11));
    await s.call('join', addr(2), secret(12));
    s.now = START + 100;
    await s.call('markDay', id(1), 0n, ADMIN);
    s.now = START + 2 * DAY;
    const f = finalizeArgs(totals(s));
    await expect(s.call('finalize', f.forfeitedQ, f.feeQ)).rejects.toThrow(/has not ended/);
    s.now = START + 2 * DAY + 3600;
    await expect(s.call('finalize', f.forfeitedQ + 1n, f.feeQ)).rejects.toThrow(/quotient/);
    await expect(s.call('finalize', f.forfeitedQ, f.feeQ + 1n)).rejects.toThrow(/quotient/);
    await s.call('finalize', f.forfeitedQ, f.feeQ);
    await expect(s.call('finalize', f.forfeitedQ, f.feeQ)).rejects.toThrow(/closed/);

    const a = claimArgs(totals(s), s.ledger().forfeited, 1n);
    await expect(s.call('claim', secret(11), a.refundQ, a.bonusQ, a.payoutQ + 1n)).rejects.toThrow(/quotient/);
    await expect(s.call('claim', secret(11), a.refundQ, a.bonusQ + 1n, a.payoutQ)).rejects.toThrow(/quotient/);
    await s.call('claim', secret(11), a.refundQ, a.bonusQ, a.payoutQ);
    await expect(s.call('claim', secret(11), a.refundQ, a.bonusQ, a.payoutQ)).rejects.toThrow(/already claimed/);
  });

  it('refunds the full stake when fewer than two joined', async () => {
    const s = await setup(3);
    await s.call('join', addr(1), secret(11));
    await expect(s.call('refund', secret(11))).rejects.toThrow(/still open/);
    s.now = START;
    await s.call('refund', secret(11));
    await expect(s.call('refund', secret(11))).rejects.toThrow(/already refunded/);
    expect(s.ledger().phase).toBe(2);
  });
});
