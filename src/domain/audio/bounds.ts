/**
 * Where the speech is in a take (AUDIO_PLAN.md §4.2). Pure: works on raw samples, no Web Audio.
 */

export interface SpeechBounds {
  /** First kept sample (inclusive). */
  start: number;
  /** Last kept sample (exclusive). */
  end: number;
}

export interface BoundsOptions {
  frameMs?: number;
  /** Ignored at the start of the take (mic start-up pop). */
  ignoreStartMs?: number;
  /** Ignored at the end of the take (the tap on the stop button). */
  ignoreEndMs?: number;
  /** Consecutive frames above the threshold that count as speech. */
  minRunFrames?: number;
  padBeforeMs?: number;
  /** Longer on purpose: Darija endings are often quiet (final h, 7, 3, unreleased stops). */
  padAfterMs?: number;
}

const DEFAULTS: Required<BoundsOptions> = {
  frameMs: 10,
  ignoreStartMs: 50,
  ignoreEndMs: 150,
  minRunFrames: 3,
  padBeforeMs: 120,
  padAfterMs: 250,
};

/** Below this peak level the take is treated as silent whatever its noise floor. */
const MIN_PEAK_DB = -65;

/** RMS energy per frame, in dBFS. */
export function frameEnergies(samples: Float32Array, frameLen: number): Float64Array {
  const n = Math.floor(samples.length / frameLen);
  const out = new Float64Array(n);
  for (let f = 0; f < n; f++) {
    let sum = 0;
    const base = f * frameLen;
    for (let i = 0; i < frameLen; i++) {
      const x = samples[base + i];
      sum += x * x;
    }
    out[f] = 10 * Math.log10(sum / frameLen + 1e-12);
  }
  return out;
}

function percentile(values: number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  const i = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
  return sorted[i];
}

/**
 * Speech bounds with padding, clamped to the take, or `null` when nothing is above the threshold.
 * Threshold = max(noise floor + 10 dB, peak − 40 dB), noise floor = 10th percentile of frame energies.
 */
export function findSpeechBounds(
  samples: Float32Array,
  sampleRate: number,
  options: BoundsOptions = {},
): SpeechBounds | null {
  const o = { ...DEFAULTS, ...options };
  const frameLen = Math.max(1, Math.round((o.frameMs / 1000) * sampleRate));
  const energies = frameEnergies(samples, frameLen);
  const first = Math.ceil(o.ignoreStartMs / o.frameMs);
  const last = energies.length - Math.ceil(o.ignoreEndMs / o.frameMs); // exclusive
  if (last - first < o.minRunFrames) return null;

  const usable = Array.from(energies.subarray(first, last));
  const noise = percentile(usable, 10);
  const peak = Math.max(...usable);
  if (peak < MIN_PEAK_DB) return null;
  const threshold = Math.max(noise + 10, peak - 40);

  let startFrame = -1;
  let endFrame = -1; // exclusive
  let run = 0;
  for (let f = first; f < last; f++) {
    if (energies[f] > threshold) {
      run++;
      if (run >= o.minRunFrames) {
        if (startFrame < 0) startFrame = f - run + 1;
        endFrame = f + 1;
      }
    } else {
      run = 0;
    }
  }
  if (startFrame < 0) return null;

  const ms = (v: number) => Math.round((v / 1000) * sampleRate);
  return {
    start: Math.max(0, startFrame * frameLen - ms(o.padBeforeMs)),
    end: Math.min(samples.length, endFrame * frameLen + ms(o.padAfterMs)),
  };
}
