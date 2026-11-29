import { T } from './thresholds';

/**
 * DTW of the learner's take onto the teacher's clip (PRONUNCIATION_PLAN.md §4.5): Euclidean distance
 * on MFCC + Δ, steps (1,0) (0,1) (1,1), fixed endpoints, Sakoe-Chiba band of 40 % of the longer take
 * around the (scaled) diagonal, no slope constraint.
 */
export interface Alignment {
  /** Path as pairs (teacher frame, learner frame), from (0, 0) to (n − 1, m − 1). */
  path: Array<[number, number]>;
  /** Mean local distance per path step. */
  cost: number;
  /** Teacher frame (mean of the matched ones) for each learner frame. */
  teacherOf: Float64Array;
  /** First / last learner frame matched to each teacher frame. */
  learnerMin: Int32Array;
  learnerMax: Int32Array;
}

function dist(a: Float64Array, b: Float64Array): number {
  let s = 0;
  for (let d = 0; d < a.length; d++) {
    const x = a[d] - b[d];
    s += x * x;
  }
  return Math.sqrt(s);
}

export function align(teacher: Float64Array[], learner: Float64Array[]): Alignment | null {
  const n = teacher.length;
  const m = learner.length;
  if (!n || !m) return null;
  const w = Math.max(2, Math.ceil(T.bandFraction * Math.max(n, m)));
  const acc = new Float64Array(n * m).fill(Infinity);
  const lo = new Int32Array(n);
  const hi = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    const c = n > 1 ? (i * (m - 1)) / (n - 1) : 0;
    lo[i] = Math.max(0, Math.floor(c - w));
    hi[i] = Math.min(m - 1, Math.ceil(c + w));
  }
  for (let i = 0; i < n; i++) {
    for (let j = lo[i]; j <= hi[i]; j++) {
      const d = dist(teacher[i], learner[j]);
      let best: number;
      if (i === 0 && j === 0) best = 0;
      else {
        best = Infinity;
        if (i > 0) best = Math.min(best, acc[(i - 1) * m + j]);
        if (j > 0) best = Math.min(best, acc[i * m + j - 1]);
        if (i > 0 && j > 0) best = Math.min(best, acc[(i - 1) * m + j - 1]);
      }
      acc[i * m + j] = best + d;
    }
  }
  if (!Number.isFinite(acc[n * m - 1])) return null;

  const path: Array<[number, number]> = [];
  let i = n - 1;
  let j = m - 1;
  path.push([i, j]);
  while (i > 0 || j > 0) {
    const diag = i > 0 && j > 0 ? acc[(i - 1) * m + j - 1] : Infinity;
    const up = i > 0 ? acc[(i - 1) * m + j] : Infinity;
    const left = j > 0 ? acc[i * m + j - 1] : Infinity;
    if (diag <= up && diag <= left) {
      i--;
      j--;
    } else if (up <= left) i--;
    else j--;
    path.push([i, j]);
  }
  path.reverse();

  const teacherOf = new Float64Array(m);
  const counts = new Float64Array(m);
  const learnerMin = new Int32Array(n).fill(m);
  const learnerMax = new Int32Array(n).fill(-1);
  for (const [a, b] of path) {
    teacherOf[b] += a;
    counts[b]++;
    learnerMin[a] = Math.min(learnerMin[a], b);
    learnerMax[a] = Math.max(learnerMax[a], b);
  }
  for (let b = 0; b < m; b++) teacherOf[b] /= counts[b] || 1;
  return { path, cost: acc[n * m - 1] / path.length, teacherOf, learnerMin, learnerMax };
}

/** Learner frames [start, end) matched to teacher frames [ts, te). */
export function toLearnerSpan(al: Alignment, ts: number, te: number): { start: number; end: number } {
  const n = al.learnerMin.length;
  const a = Math.max(0, Math.min(n - 1, ts));
  const b = Math.max(a, Math.min(n - 1, te - 1));
  return { start: al.learnerMin[a], end: al.learnerMax[b] + 1 };
}

export function toTeacherTime(al: Alignment, learnerFrame: number): number {
  const m = al.teacherOf.length;
  return al.teacherOf[Math.max(0, Math.min(m - 1, Math.round(learnerFrame)))];
}

/**
 * Local slope (learner frames per teacher frame) at each teacher frame, smoothed over `windowFrames`
 * of teacher time.
 */
export function localSlope(al: Alignment, windowFrames: number): Float64Array {
  const n = al.learnerMin.length;
  const half = Math.max(1, Math.floor(windowFrames / 2));
  const centre = new Float64Array(n);
  for (let i = 0; i < n; i++) centre[i] = (al.learnerMin[i] + al.learnerMax[i]) / 2;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - half);
    const b = Math.min(n - 1, i + half);
    // Learner frames covered by teacher frames [a, b].
    const learnerLen = al.learnerMax[b] - al.learnerMin[a] + 1;
    out[i] = b > a ? learnerLen / (b - a + 1) : centre[i] - (i > 0 ? centre[i - 1] : 0);
  }
  return out;
}
