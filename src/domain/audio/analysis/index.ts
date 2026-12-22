import { findSpeechBounds, frameEnergies, type SpeechBounds } from '../bounds';
import { finalise } from '../process';
import { findSpot, type Located, type Spot } from './locate';
import { CLOSE, PASS, T } from './thresholds';
import { voiceDistance } from './voice';

export { CLOSE, MIC_PROCESSING, PASS, T } from './thresholds';
export type { Passage, Place, Spot } from './locate';
export type { Voiceprint } from './voice';

/** A take ready to compare. */
export type Take = Located;

export type Verdict = 'same' | 'close' | 'different';
export type Tempo = 'tooFast' | 'tooSlow';

export type CompareResult =
  | { ok: false; reason: 'silent' | 'partial' | 'failed' }
  | {
      ok: true;
      verdict: Verdict;
      /** 0 = identical, about 1 = unrelated. */
      distance: number;
      /** The same on a 0–1 scale to draw, `PASS_MARK` being the pass. */
      closeness: number;
      tempo?: Tempo;
      /** Not a pass, and the difference is mostly in one place. */
      spot?: Spot;
    };

/** Where the pass sits on the closeness scale. */
export const PASS_MARK = 0.7;
const SCALE: Array<[distance: number, closeness: number]> = [
  [0.15, 1],
  [PASS, PASS_MARK],
  [CLOSE, 0.5],
  [1, 0],
];

export function closenessOf(distance: number): number {
  if (distance <= SCALE[0][0]) return 1;
  for (let k = 1; k < SCALE.length; k++) {
    const [d0, c0] = SCALE[k - 1];
    const [d1, c1] = SCALE[k];
    if (distance <= d1) return c0 + ((distance - d0) / (d1 - d0)) * (c1 - c0);
  }
  return 0;
}

export function compareTakes(teacher: Take, learner: Take, kind: 'word' | 'sentence'): CompareResult {
  const r = learner.speechMs / Math.max(1, teacher.speechMs);
  if (r < T.minSpanFraction) return { ok: false, reason: 'partial' };
  const distance = voiceDistance(teacher.voice, learner.voice);
  if (distance === null) return { ok: false, reason: 'failed' };
  const tempo = r < T.tooFastR ? 'tooFast' : kind === 'sentence' && r > T.tooSlowR ? 'tooSlow' : undefined;
  const verdict = distance <= PASS ? 'same' : distance <= CLOSE ? 'close' : 'different';
  const spot = verdict === 'same' ? undefined : findSpot(teacher, learner, kind);
  return {
    ok: true,
    verdict,
    distance,
    closeness: closenessOf(distance),
    ...(tempo ? { tempo } : {}),
    ...(spot ? { spot } : {}),
  };
}

/** Loudest frame above which a take without measurable silence is still speech (dBFS). */
const LOUD_DB = -30;

/**
 * Where the speech is, for the game. `findSpeechBounds` measures the noise in the quietest frames:
 * when speech fills the take (automatic gain, tight take), it takes the speech for noise and finds
 * nothing. A loud take is then kept whole rather than called silent.
 */
function boundsOf(samples: Float32Array, padded: boolean): SpeechBounds | null {
  const bounds = findSpeechBounds(samples, T.sampleRate, padded ? {} : { padBeforeMs: 0, padAfterMs: 0 });
  if (bounds) return bounds;
  const loudest = frameEnergies(samples, T.sampleRate / 100).reduce((a, b) => Math.max(a, b), -Infinity);
  return loudest > LOUD_DB ? { start: 0, end: samples.length } : null;
}

/** The speech alone, without the margins `prepareTake` keeps. */
export function speechBounds(samples: Float32Array): SpeechBounds | null {
  return boundsOf(samples, false);
}

/** The speech with the margins `prepareTake` keeps. */
export function keptBounds(samples: Float32Array): SpeechBounds | null {
  return boundsOf(samples, true);
}

/**
 * Same trim + normalisation for both takes, 16 kHz mono: speech with its margins, peak-normalised.
 * `null` when nothing was said.
 */
export function prepareTake(samples: Float32Array): Float32Array | null {
  const bounds = keptBounds(samples);
  if (!bounds) return null;
  const end = Math.min(bounds.end, bounds.start + (T.maxTakeMs / 1000) * T.sampleRate);
  return finalise(samples, { start: bounds.start, end }, T.sampleRate);
}

export interface Seg {
  from: number;
  to: number;
}

const RUN_BELOW_PEAK_DB = 25;
const RUN_GAP_FRAMES = 6;

/** Bursts of sound inside the speech, as fractions of it: what the listening strip draws. */
export function soundRuns(samples: Float32Array, speech: SpeechBounds): Seg[] {
  const energies = frameEnergies(samples.subarray(speech.start, speech.end), T.sampleRate / 100);
  const floor = energies.reduce((a, b) => Math.max(a, b), -Infinity) - RUN_BELOW_PEAK_DB;
  const runs: Array<[number, number]> = [];
  energies.forEach((e, f) => {
    if (e <= floor) return;
    const last = runs[runs.length - 1];
    if (last && f - last[1] < RUN_GAP_FRAMES) last[1] = f + 1;
    else runs.push([f, f + 1]);
  });
  const n = Math.max(1, energies.length);
  return runs.map(([a, b]) => ({ from: a / n, to: b / n }));
}
