/**
 * Does the learner's take sound like the teacher's clip? (PRONUNCIATION_PLAN.md §12.) Pure: works on
 * "voiceprints", one vector per 20 ms from the bundled speech model (`src/platform/voiceModel.ts`),
 * which stay close when two people say the same sound and move apart when the sound changes.
 */
export interface Voiceprint {
  /** Number of 20 ms frames. */
  n: number;
  dim: number;
  /** n × dim, frame after frame, each frame of length 1. */
  data: Float32Array;
}

/** Raw model output → voiceprint: remove the take's own average (voice, mic, room), unit frames. */
export function toVoiceprint(raw: Float32Array, dim: number): Voiceprint {
  const n = Math.floor(raw.length / dim);
  const mean = new Float64Array(dim);
  for (let t = 0; t < n; t++) for (let d = 0; d < dim; d++) mean[d] += raw[t * dim + d] / n;
  const data = new Float32Array(n * dim);
  for (let t = 0; t < n; t++) {
    let norm = 0;
    for (let d = 0; d < dim; d++) {
      const v = raw[t * dim + d] - mean[d];
      data[t * dim + d] = v;
      norm += v * v;
    }
    const inv = 1 / Math.max(1e-8, Math.sqrt(norm));
    for (let d = 0; d < dim; d++) data[t * dim + d] *= inv;
  }
  return { n, dim, data };
}

const DIAGONAL = 0;
const TEACHER_STEP = 1;
const LEARNER_STEP = 2;

/** Share of the path that counts: one wrong sound is short and would vanish in a plain average. */
const WORST_SHARE = 0.25;

/** One step of the alignment: a teacher frame facing a learner frame, and how far apart they sound. */
export interface AlignedStep {
  teacher: number;
  learner: number;
  cost: number;
}

/** Aligns two takes (DTW on cosine distances, so speaking slower costs nothing), first step first. */
export function alignTakes(teacher: Voiceprint, learner: Voiceprint): AlignedStep[] | null {
  const { n, dim } = teacher;
  const m = learner.n;
  if (!n || !m || dim !== learner.dim) return null;
  const dist = new Float32Array(n * m);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < m; j++) {
      let dot = 0;
      for (let d = 0, a = i * dim, b = j * dim; d < dim; d++)
        dot += teacher.data[a + d] * learner.data[b + d];
      dist[i * m + j] = 1 - dot;
    }

  const from = new Uint8Array(n * m);
  let prev = new Float64Array(m);
  let row = new Float64Array(m);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      let best = 0;
      if (i || j) {
        const diagonal = i && j ? prev[j - 1] : Infinity;
        const up = i ? prev[j] : Infinity;
        const left = j ? row[j - 1] : Infinity;
        best = Math.min(diagonal, up, left);
        from[i * m + j] = best === diagonal ? DIAGONAL : best === up ? TEACHER_STEP : LEARNER_STEP;
      }
      row[j] = best + dist[i * m + j];
    }
    [prev, row] = [row, prev];
  }

  const steps: AlignedStep[] = [];
  let i = n - 1;
  let j = m - 1;
  for (;;) {
    steps.push({ teacher: i, learner: j, cost: dist[i * m + j] });
    if (!i && !j) break;
    const step = from[i * m + j];
    if (step !== LEARNER_STEP) i--;
    if (step !== TEACHER_STEP) j--;
  }
  return steps.reverse();
}

/**
 * How differently two takes sound: 0 = identical, about 1 = unrelated. The average of the worst
 * quarter of their alignment.
 */
export function voiceDistance(teacher: Voiceprint, learner: Voiceprint): number | null {
  const steps = alignTakes(teacher, learner);
  if (!steps) return null;
  const costs = steps.map((s) => s.cost).sort((a, b) => b - a);
  const worst = costs.slice(0, Math.max(1, Math.floor(costs.length * WORST_SHARE)));
  return worst.reduce((sum, c) => sum + c, 0) / worst.length;
}
