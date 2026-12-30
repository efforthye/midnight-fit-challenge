import { describe, expect, it } from "vitest";
import { DEMO_FAUCET, MockChain } from "../src/mock-chain.js";
import { DAY_MS } from "../src/types.js";

const ADMIN = "admin";
const S = 100_000_000n;
const HOUR = 3_600_000;

function setup(capacity = 3, days = 3) {
  let t = Date.UTC(2027, 0, 1);
  const memory: { v: string | null } = { v: null };
  const chain = new MockChain(ADMIN, { load: () => memory.v, save: (s) => (memory.v = s) }, () => t);
  const start = t + HOUR;
  const c = chain.createChallenge(ADMIN, { title: "Jacks", exercise: "jumping_jack", dailyReps: 20, days, stake: S, capacity, startTime: start });
  const go = (ms: number) => (t += ms);
  return { chain, c, memory, go, start };
}

describe("MockChain", () => {
  it("runs the full lifecycle and conserves tokens", () => {
    const { chain, c, go } = setup();
    for (const u of ["amy", "bo", "cy"]) chain.join(u, c.id);
    expect(chain.status(c)).toBe("matching");
    go(HOUR);
    expect(chain.status(c)).toBe("active");

    for (let day = 0; day < 3; day++) {
      chain.recordWorkout(ADMIN, c.id, "amy", 25);
      chain.recordWorkout(ADMIN, c.id, "bo", 20);
      chain.recordWorkout(ADMIN, c.id, "cy", day === 0 ? 30 : 12);
      go(DAY_MS);
    }
    expect(chain.status(c)).toBe("ended");
    expect(() => chain.finalize(c.id)).toThrow(/not ended/); // finalize delay
    go(HOUR);
    const f = chain.finalize(c.id);
    expect(f.fee).toBe(3_000_000n);

    const got = ["amy", "bo", "cy"].map((u) => chain.claim(u, c.id));
    expect(got[0]).toBe(got[1]);
    expect(got[0]).toBeGreaterThan(S);
    expect(got[2]).toBeLessThan(S);
    const total = ["amy", "bo", "cy"].reduce((a, u) => a + chain.balanceOf(u), 0n) + chain.adminEarnings() + chain.escrow();
    expect(total).toBe(DEMO_FAUCET * 3n);
    expect(chain.escrow()).toBeGreaterThanOrEqual(0n);
    expect(chain.escrow()).toBeLessThan(10n); // rounding dust
  });

  it("records a day once and only at the target", () => {
    const { chain, c, go } = setup(2, 2);
    chain.join("amy", c.id);
    chain.join("bo", c.id);
    go(HOUR);
    expect(chain.recordWorkout(ADMIN, c.id, "amy", 19).counted).toBe(false);
    expect(chain.recordWorkout(ADMIN, c.id, "amy", 20).counted).toBe(true);
    expect(chain.recordWorkout(ADMIN, c.id, "amy", 40).counted).toBe(false);
    expect(chain.challenge(c.id).participants[0].doneDays).toBe(1);
  });

  it("closes matching at the start time and enforces roles", () => {
    const { chain, c, go } = setup(3, 1);
    expect(() => chain.join(ADMIN, c.id)).toThrow(/admin/);
    chain.join("amy", c.id);
    expect(() => chain.join("amy", c.id)).toThrow(/already/);
    expect(() => chain.recordWorkout("amy", c.id, "amy", 30)).toThrow(/attester/);
    chain.join("bo", c.id);
    go(HOUR);
    expect(() => chain.join("cy", c.id)).toThrow(/ended/);
    go(DAY_MS + HOUR);
    chain.finalize(c.id);
    chain.claim("amy", c.id);
    expect(() => chain.claim("amy", c.id)).toThrow(/already/);
    expect(() => chain.claim("cy", c.id)).toThrow(/participant/);
  });

  it("refunds the full stake when fewer than two joined", () => {
    const { chain, c, go } = setup(3, 2);
    chain.join("amy", c.id);
    expect(() => chain.refund("amy", c.id)).toThrow();
    go(HOUR);
    expect(chain.status(c)).toBe("canceled");
    expect(chain.refund("amy", c.id)).toBe(S);
    expect(chain.balanceOf("amy")).toBe(DEMO_FAUCET);
  });

  it("persists bigint state", () => {
    const { chain, c, memory } = setup();
    chain.join("amy", c.id);
    const again = new MockChain(ADMIN, { load: () => memory.v, save: () => {} });
    expect(again.challenge(c.id).stake).toBe(S);
    expect(again.balanceOf("amy")).toBe(DEMO_FAUCET - S);
  });
});
