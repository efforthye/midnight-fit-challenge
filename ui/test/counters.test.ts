import { describe, expect, it } from "vitest";
import { PhaseMachine } from "../src/counters/counter";
import { HighKneesCounter, JumpingJackCounter, SquatCounter } from "../src/counters/exercises";
import { L, type Landmark } from "../src/counters/pose";

/** A front-facing standing skeleton in normalized image coords. */
function body(opts: {
  armsUp?: boolean;
  feetWide?: boolean;
  squat?: boolean;
  leftKneeUp?: boolean;
  rightKneeUp?: boolean;
  hideFeet?: boolean;
} = {}): Landmark[] {
  const lms: Landmark[] = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.9 }));
  const set = (i: number, x: number, y: number, v = 0.95) => (lms[i] = { x, y, visibility: v });
  const drop = opts.squat ? 0.18 : 0;
  set(L.NOSE, 0.5, 0.15 + drop);
  set(L.L_SHOULDER, 0.44, 0.25 + drop);
  set(L.R_SHOULDER, 0.56, 0.25 + drop);
  if (opts.armsUp) {
    set(L.L_WRIST, 0.38, 0.08 + drop);
    set(L.R_WRIST, 0.62, 0.08 + drop);
  } else {
    set(L.L_WRIST, 0.42, 0.48 + drop);
    set(L.R_WRIST, 0.58, 0.48 + drop);
  }
  set(L.L_HIP, 0.46, 0.5 + drop);
  set(L.R_HIP, 0.54, 0.5 + drop);
  const fx = opts.feetWide ? 0.1 : 0.04;
  if (opts.squat) {
    // knees forward and out, ankles stay put -> knee angle about 80
    set(L.L_KNEE, 0.36, 0.72);
    set(L.R_KNEE, 0.64, 0.72);
  } else {
    set(L.L_KNEE, 0.46, opts.leftKneeUp ? 0.5 : 0.7);
    set(L.R_KNEE, 0.54, opts.rightKneeUp ? 0.5 : 0.7);
  }
  const fv = opts.hideFeet ? 0.1 : 0.95;
  set(L.L_ANKLE, 0.5 - fx, 0.9, fv);
  set(L.R_ANKLE, 0.5 + fx, 0.9, fv);
  return lms;
}

function feed(counter: { update(l: Landmark[] | undefined): unknown }, frame: Landmark[] | undefined, n: number) {
  for (let i = 0; i < n; i++) counter.update(frame);
}

describe("PhaseMachine", () => {
  it("needs a full a-b-a cycle and debounces flicker", () => {
    const m = new PhaseMachine(3);
    for (const c of ["a", "a", "a", "b", "a", "b", "a"] as const) m.step(c); // flicker
    expect(m.reps).toBe(0);
    for (const c of ["b", "b", "b", "a", "a", "a"] as const) m.step(c);
    expect(m.reps).toBe(1);
  });
});

describe("JumpingJackCounter", () => {
  it("counts closed-open-closed cycles", () => {
    const c = new JumpingJackCounter();
    const closed = body();
    const open = body({ armsUp: true, feetWide: true });
    feed(c, closed, 4);
    for (let i = 0; i < 5; i++) {
      feed(c, open, 3);
      feed(c, closed, 3);
    }
    expect(c.state().reps).toBe(5);
  });

  it("does not count arms only (feet together)", () => {
    const c = new JumpingJackCounter();
    feed(c, body(), 4);
    for (let i = 0; i < 4; i++) {
      feed(c, body({ armsUp: true }), 3);
      feed(c, body(), 3);
    }
    expect(c.state().reps).toBe(0);
  });

  it("stops tracking when feet leave the frame", () => {
    const c = new JumpingJackCounter();
    c.update(body({ hideFeet: true }));
    expect(c.state().tracking).toBe(false);
    c.update(undefined);
    expect(c.state().tracking).toBe(false);
  });
});

describe("SquatCounter", () => {
  it("counts up-down-up", () => {
    const c = new SquatCounter();
    feed(c, body(), 4);
    for (let i = 0; i < 3; i++) {
      feed(c, body({ squat: true }), 4);
      feed(c, body(), 4);
    }
    expect(c.state().reps).toBe(3);
  });

  it("ignores half squats", () => {
    const c = new SquatCounter();
    const half = body();
    half[L.L_KNEE] = { x: 0.41, y: 0.7, visibility: 0.95 };
    half[L.R_KNEE] = { x: 0.59, y: 0.7, visibility: 0.95 };
    feed(c, body(), 4);
    for (let i = 0; i < 3; i++) {
      feed(c, half, 4);
      feed(c, body(), 4);
    }
    expect(c.state().reps).toBe(0);
  });
});

describe("HighKneesCounter", () => {
  it("counts each knee raise", () => {
    const c = new HighKneesCounter();
    feed(c, body(), 3);
    for (let i = 0; i < 4; i++) {
      feed(c, body({ leftKneeUp: true }), 2);
      feed(c, body(), 2);
      feed(c, body({ rightKneeUp: true }), 2);
      feed(c, body(), 2);
    }
    expect(c.state().reps).toBe(8);
  });
});
