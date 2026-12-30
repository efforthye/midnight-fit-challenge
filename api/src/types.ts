export type ExerciseId = "jumping_jack" | "squat" | "high_knees";

/** stored phase, same as the contract's Phase enum */
export type Phase = "open" | "settled" | "canceled";

/** phase as seen at the current time */
export type Status = "matching" | "active" | "ended" | "settled" | "canceled";

export interface Participant {
  id: string;
  doneDays: number;
  /** next day index that can still be recorded (contract: nextDay) */
  nextDay: number;
  repsByDay: Record<number, number>;
  claimed: boolean;
}

export interface Challenge {
  id: number;
  title: string;
  exercise: ExerciseId;
  dailyReps: number;
  days: number;
  stake: bigint; // STAR
  capacity: number;
  startTime: number; // ms
  phase: Phase;
  forfeited: bigint;
  participants: Participant[];
}

export const DAY_MS = 86_400_000;
export const MARK_GRACE_MS = 3_600_000;
export const FINALIZE_DELAY_MS = 3_600_000;
