import type { SpeechBounds } from './bounds';

/** Peak level after normalisation: −1 dBFS. */
export const TARGET_PEAK = 10 ** (-1 / 20);
/** Never amplify more than +20 dB (a near-silent take would become noise). */
export const MAX_GAIN = 10 ** (20 / 20);
export const FADE_MS = 10;

/**
 * Keep the speech (AUDIO_PLAN.md §4.3): slice to the bounds, peak-normalise to −1 dBFS
 * (gain capped at +20 dB), 10 ms linear fade-in and fade-out so nothing clicks.
 */
export function finalise(
  samples: Float32Array,
  bounds: SpeechBounds,
  sampleRate: number,
): Float32Array<ArrayBuffer> {
  const out = samples.slice(bounds.start, bounds.end);
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const gain = peak > 0 ? Math.min(TARGET_PEAK / peak, MAX_GAIN) : 1;
  const fade = Math.min(Math.round((FADE_MS / 1000) * sampleRate), Math.floor(out.length / 2));
  for (let i = 0; i < out.length; i++) {
    let g = gain;
    if (fade > 1) {
      if (i < fade) g *= i / (fade - 1);
      else if (i >= out.length - fade) g *= (out.length - 1 - i) / (fade - 1);
    }
    out[i] *= g;
  }
  return out;
}

/** `n` peak values in [0, 1] for drawing a waveform. */
export function peaks(samples: Float32Array, n: number): number[] {
  const out: number[] = [];
  if (!samples.length || n <= 0) return out;
  const step = samples.length / n;
  for (let b = 0; b < n; b++) {
    const from = Math.floor(b * step);
    const to = Math.max(from + 1, Math.floor((b + 1) * step));
    let m = 0;
    for (let i = from; i < to && i < samples.length; i++) m = Math.max(m, Math.abs(samples[i]));
    out.push(Math.min(1, m));
  }
  return out;
}

/** Downmix channels to one (average). */
export function toMono(channels: Float32Array[]): Float32Array {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
}
