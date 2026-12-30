import type { Landmark } from "./pose";

import type { ExerciseId } from "@fit-challenge/api";
import type { Key } from "../i18n";
export type { ExerciseId };

export interface CounterState {
  reps: number;
  /** current detected phase, as an i18n key */
  phase: Key;
  /** false when the needed body parts are out of frame */
  tracking: boolean;
}

export interface RepCounter {
  readonly id: ExerciseId;
  /** Feed one video frame worth of landmarks. Returns the updated state. */
  update(lms: Landmark[] | undefined): CounterState;
  reset(): void;
  state(): CounterState;
}

/**
 * Two-phase rep machine with debounce: a phase must hold for `minFrames`
 * consecutive frames before it is accepted. A rep is counted on the
 * transition from phase `a` to phase `b` and back to `a` (a full cycle),
 * which filters jitter and half movements.
 */
export class PhaseMachine {
  reps = 0;
  phase: "a" | "b" | "none" = "none";
  private candidate: "a" | "b" | "none" = "none";
  private held = 0;
  private sawB = false;

  constructor(private minFrames = 3) {}

  /** classify: "a", "b" or "none" (in between, keep current) */
  step(cls: "a" | "b" | "none"): boolean {
    if (cls === "none") {
      this.held = 0;
      this.candidate = "none";
      return false;
    }
    if (cls === this.candidate) this.held++;
    else {
      this.candidate = cls;
      this.held = 1;
    }
    if (this.held < this.minFrames || cls === this.phase) return false;

    const prev = this.phase;
    this.phase = cls;
    if (cls === "b" && prev === "a") this.sawB = true;
    if (cls === "a" && this.sawB) {
      this.sawB = false;
      this.reps++;
      return true;
    }
    return false;
  }

  reset() {
    this.reps = 0;
    this.phase = "none";
    this.candidate = "none";
    this.held = 0;
    this.sawB = false;
  }
}
