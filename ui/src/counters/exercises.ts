import { PhaseMachine, type CounterState, type ExerciseId, type RepCounter } from "./counter";
import { angle, dist, L, mid, visible, type Landmark } from "./pose";
import { t, type Key } from "../i18n";

/**
 * Jumping jack.
 *  closed (a): wrists below shoulders, feet about hip width
 *  open   (b): both wrists above the shoulders, feet spread wide
 * One rep = closed -> open -> closed.
 */
export class JumpingJackCounter implements RepCounter {
  readonly id = "jumping_jack" as const;
  private m = new PhaseMachine(2);
  private tracking = false;

  update(lms: Landmark[] | undefined): CounterState {
    const need = [L.L_SHOULDER, L.R_SHOULDER, L.L_WRIST, L.R_WRIST, L.L_HIP, L.R_HIP, L.L_ANKLE, L.R_ANKLE];
    this.tracking = !!lms && visible(lms, need);
    if (!lms || !this.tracking) {
      this.m.step("none");
      return this.state();
    }
    const ls = lms[L.L_SHOULDER], rs = lms[L.R_SHOULDER];
    const shoulderW = Math.max(dist(ls, rs), 1e-3);
    const shoulderY = (ls.y + rs.y) / 2;
    const noseY = lms[L.NOSE]?.y ?? shoulderY - shoulderW;
    const lw = lms[L.L_WRIST], rw = lms[L.R_WRIST];
    const feet = dist(lms[L.L_ANKLE], lms[L.R_ANKLE]) / shoulderW;

    const handsUp = lw.y < Math.min(shoulderY, noseY + shoulderW * 0.3) && rw.y < Math.min(shoulderY, noseY + shoulderW * 0.3);
    const handsDown = lw.y > shoulderY + shoulderW * 0.2 && rw.y > shoulderY + shoulderW * 0.2;

    let cls: "a" | "b" | "none" = "none";
    if (handsUp && feet > 1.4) cls = "b";
    else if (handsDown && feet < 1.15) cls = "a";
    this.m.step(cls);
    return this.state();
  }

  reset() { this.m.reset(); }
  state(): CounterState {
    return { reps: this.m.reps, phase: this.m.phase === "b" ? "phOpen" : this.m.phase === "a" ? "phClosed" : "phReady", tracking: this.tracking };
  }
}

/**
 * Squat, using the knee angle (hip-knee-ankle) of the better visible leg.
 *  up   (a): knee angle > 160
 *  down (b): knee angle < 100 and hips dropped toward knee height
 */
export class SquatCounter implements RepCounter {
  readonly id = "squat" as const;
  private m = new PhaseMachine(3);
  private tracking = false;
  lastAngle = 180;

  update(lms: Landmark[] | undefined): CounterState {
    const left = [L.L_HIP, L.L_KNEE, L.L_ANKLE];
    const right = [L.R_HIP, L.R_KNEE, L.R_ANKLE];
    const lv = !!lms && visible(lms, left);
    const rv = !!lms && visible(lms, right);
    this.tracking = lv || rv;
    if (!lms || !this.tracking) {
      this.m.step("none");
      return this.state();
    }
    const angles: number[] = [];
    if (lv) angles.push(angle(lms[L.L_HIP], lms[L.L_KNEE], lms[L.L_ANKLE]));
    if (rv) angles.push(angle(lms[L.R_HIP], lms[L.R_KNEE], lms[L.R_ANKLE]));
    const a = angles.reduce((x, y) => x + y, 0) / angles.length;
    this.lastAngle = a;

    let cls: "a" | "b" | "none" = "none";
    if (a > 160) cls = "a";
    else if (a < 100) cls = "b";
    this.m.step(cls);
    return this.state();
  }

  reset() { this.m.reset(); }
  state(): CounterState {
    return { reps: this.m.reps, phase: this.m.phase === "b" ? "phDown" : this.m.phase === "a" ? "phUp" : "phReady", tracking: this.tracking };
  }
}

/**
 * High knees. Each leg has its own machine; a rep is one knee raise
 * (knee lifted to about hip height and back down). Left + right both count.
 *  down (a): knee well below the hip
 *  up   (b): knee at or above (hip - small margin)
 */
export class HighKneesCounter implements RepCounter {
  readonly id = "high_knees" as const;
  private left = new PhaseMachine(2);
  private right = new PhaseMachine(2);
  private tracking = false;

  update(lms: Landmark[] | undefined): CounterState {
    const need = [L.L_HIP, L.R_HIP, L.L_KNEE, L.R_KNEE, L.L_SHOULDER, L.R_SHOULDER];
    this.tracking = !!lms && visible(lms, need);
    if (!lms || !this.tracking) {
      this.left.step("none");
      this.right.step("none");
      return this.state();
    }
    const hipMid = mid(lms[L.L_HIP], lms[L.R_HIP]);
    const shMid = mid(lms[L.L_SHOULDER], lms[L.R_SHOULDER]);
    const torso = Math.max(dist(hipMid, shMid), 1e-3);
    const classify = (knee: Landmark, hip: Landmark): "a" | "b" | "none" => {
      const below = (knee.y - hip.y) / torso; // >0 knee is lower than hip
      if (below < 0.25) return "b";
      if (below > 0.55) return "a";
      return "none";
    };
    this.left.step(classify(lms[L.L_KNEE], lms[L.L_HIP]));
    this.right.step(classify(lms[L.R_KNEE], lms[L.R_HIP]));
    return this.state();
  }

  reset() { this.left.reset(); this.right.reset(); }
  state(): CounterState {
    const up = this.left.phase === "b" || this.right.phase === "b";
    return { reps: this.left.reps + this.right.reps, phase: up ? "phKneeUp" : "phRunning", tracking: this.tracking };
  }
}

export const EXERCISES: { id: ExerciseId; label: Key; hint: Key }[] = [
  { id: "jumping_jack", label: "exJumpingJack", hint: "hintJumpingJack" },
  { id: "squat", label: "exSquat", hint: "hintSquat" },
  { id: "high_knees", label: "exHighKnees", hint: "hintHighKnees" },
];

export function createCounter(id: ExerciseId): RepCounter {
  switch (id) {
    case "jumping_jack": return new JumpingJackCounter();
    case "squat": return new SquatCounter();
    case "high_knees": return new HighKneesCounter();
  }
}

export function exerciseLabel(id: ExerciseId): string {
  const e = EXERCISES.find((x) => x.id === id);
  return e ? t(e.label) : id;
}

export function exerciseHint(id: ExerciseId): string {
  const e = EXERCISES.find((x) => x.id === id);
  return e ? t(e.hint) : "";
}
