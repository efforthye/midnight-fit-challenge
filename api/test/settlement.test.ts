import { describe, expect, it } from "vitest";
import { claimArgs, finalizeArgs, formatNight, parseNight, settle } from "../src/settlement.js";

const S = 100_000_000n; // 100 NIGHT in STAR

describe("settle", () => {
  it("everyone completes: stake back minus 1%", () => {
    const r = settle(S, 10, [
      { id: "a", completedDays: 10 },
      { id: "b", completedDays: 10 },
    ]);
    expect(r.forfeited).toBe(0n);
    expect(r.payouts.map((p) => p.payout)).toEqual([99_000_000n, 99_000_000n]);
    expect(r.fee).toBe(2_000_000n);
    expect(r.dust).toBe(0n);
  });

  it("winners split what failers lost, failers get a partial refund", () => {
    const r = settle(S, 10, [
      { id: "a", completedDays: 10 },
      { id: "b", completedDays: 10 },
      { id: "c", completedDays: 6 },
      { id: "d", completedDays: 0 },
    ]);
    expect(r.forfeited).toBe(140_000_000n);
    const by = Object.fromEntries(r.payouts.map((p) => [p.id, p]));
    expect(by.a.gross).toBe(170_000_000n);
    expect(by.a.payout).toBe(168_300_000n);
    expect(by.c.refund).toBe(60_000_000n);
    expect(by.c.payout).toBe(59_400_000n);
    expect(by.d.payout).toBe(0n);
    expect(r.fee).toBe(4_000_000n);
  });

  it("a failer who did more keeps more", () => {
    const more = settle(S, 10, [{ id: "w", completedDays: 10 }, { id: "f", completedDays: 8 }]);
    const less = settle(S, 10, [{ id: "w", completedDays: 10 }, { id: "f", completedDays: 2 }]);
    expect(more.payouts[1].payout).toBeGreaterThan(less.payouts[1].payout);
    expect(more.payouts[0].bonus).toBe(20_000_000n);
    expect(less.payouts[0].bonus).toBe(80_000_000n);
  });

  it("no winner: forfeited pool shared equally", () => {
    const r = settle(S, 4, [
      { id: "a", completedDays: 3 },
      { id: "b", completedDays: 1 },
    ]);
    expect(r.winners).toBe(0);
    expect(r.payouts.map((p) => p.gross)).toEqual([125_000_000n, 75_000_000n]);
    expect(r.fee).toBe(2_000_000n);
  });

  it("never pays out more than the pot", () => {
    for (const days of [1, 3, 7, 9, 30]) {
      for (const stake of [1n, 7n, 1_000_001n, 33_333_333n]) {
        const results = [days, days, days, 1, Math.floor(days / 2), 0].map((d, i) => ({ id: String(i), completedDays: Math.min(d, days) }));
        const r = settle(stake, days, results);
        expect(r.dust).toBeGreaterThanOrEqual(0n);
        expect(r.fee + r.payouts.reduce((a, p) => a + p.payout, 0n) + r.dust).toBe(r.pot);
      }
    }
  });

  it("finalize and claim arguments match settle()", () => {
    const results = [
      { id: "a", completedDays: 7 },
      { id: "b", completedDays: 5 },
      { id: "c", completedDays: 0 },
    ];
    const r = settle(S, 7, results);
    const t = { stake: S, days: 7n, participants: 3n, totalDone: 12n, winners: 1n };
    expect(finalizeArgs(t)).toEqual({ forfeitedQ: r.forfeited, feeQ: r.fee });
    for (const p of r.payouts) {
      expect(claimArgs(t, r.forfeited, BigInt(p.completedDays))).toEqual({ refundQ: p.refund, bonusQ: p.bonus, payoutQ: p.payout });
    }
  });

  it("rejects bad input", () => {
    expect(() => settle(0n, 5, [{ id: "a", completedDays: 0 }])).toThrow();
    expect(() => settle(S, 0, [{ id: "a", completedDays: 0 }])).toThrow();
    expect(() => settle(S, 5, [{ id: "a", completedDays: 6 }])).toThrow();
    expect(() => settle(S, 5, [{ id: "a", completedDays: 1 }, { id: "a", completedDays: 2 }])).toThrow();
  });
});

describe("NIGHT amounts", () => {
  it("round trips STAR", () => {
    expect(parseNight("12.5")).toBe(12_500_000n);
    expect(formatNight(12_500_000n)).toBe("12.5");
    expect(formatNight(1_234_000_000n)).toBe("1,234");
    expect(formatNight(3n)).toBe("0.000003");
    expect(() => parseNight("1.1234567")).toThrow();
  });
});
