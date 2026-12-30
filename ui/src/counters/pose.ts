/** Minimal landmark shape, compatible with MediaPipe NormalizedLandmark. */
export interface Landmark {
  x: number; // 0..1, left to right in the image
  y: number; // 0..1, top to bottom
  z?: number;
  visibility?: number;
}

/** MediaPipe Pose (BlazePose 33) indices used by the counters. */
export const L = {
  NOSE: 0,
  L_SHOULDER: 11,
  R_SHOULDER: 12,
  L_ELBOW: 13,
  R_ELBOW: 14,
  L_WRIST: 15,
  R_WRIST: 16,
  L_HIP: 23,
  R_HIP: 24,
  L_KNEE: 25,
  R_KNEE: 26,
  L_ANKLE: 27,
  R_ANKLE: 28,
} as const;

export const MIN_VISIBILITY = 0.5;

export function visible(lms: Landmark[], idx: number[], min = MIN_VISIBILITY): boolean {
  return idx.every((i) => {
    const p = lms[i];
    return p !== undefined && (p.visibility ?? 1) >= min;
  });
}

export function dist(a: Landmark, b: Landmark): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Angle ABC in degrees (at B). */
export function angle(a: Landmark, b: Landmark, c: Landmark): number {
  const v1x = a.x - b.x, v1y = a.y - b.y;
  const v2x = c.x - b.x, v2y = c.y - b.y;
  const n = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
  if (n === 0) return 180;
  const cos = Math.min(1, Math.max(-1, (v1x * v2x + v1y * v2y) / n));
  return (Math.acos(cos) * 180) / Math.PI;
}

export function mid(a: Landmark, b: Landmark): Landmark {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}
