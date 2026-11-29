/**
 * YIN pitch estimation (de Cheveigné & Kawahara 2002), PRONUNCIATION_PLAN.md §4.2.
 * `frame` must hold the integration window plus the longest lag (40 ms at 70 Hz).
 */

export interface YinResult {
  /** Hz, 0 when no period was found. */
  f0: number;
  /** Cumulative mean normalised difference at the chosen lag: low = periodic. */
  aperiodicity: number;
}

export interface YinOptions {
  fMin?: number;
  fMax?: number;
  threshold?: number;
}

export function yin(frame: Float32Array, sampleRate: number, opts: YinOptions = {}): YinResult {
  const { fMin = 70, fMax = 400, threshold = 0.15 } = opts;
  const maxLag = Math.min(Math.floor(sampleRate / fMin), Math.floor(frame.length / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / fMax));
  const w = frame.length - maxLag; // integration window
  if (w <= 0 || maxLag <= minLag) return { f0: 0, aperiodicity: 1 };

  const d = new Float64Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let s = 0;
    for (let i = 0; i < w; i++) {
      const x = frame[i] - frame[i + tau];
      s += x * x;
    }
    d[tau] = s;
  }
  // Cumulative mean normalised difference.
  const cmnd = new Float64Array(maxLag + 1);
  cmnd[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau];
    cmnd[tau] = running > 0 ? (d[tau] * tau) / running : 1;
  }

  let tau = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (cmnd[t] < threshold) {
      while (t + 1 <= maxLag && cmnd[t + 1] < cmnd[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) {
    // No dip under the threshold: report the global minimum as "how periodic", unvoiced.
    let best = minLag;
    for (let t = minLag; t <= maxLag; t++) if (cmnd[t] < cmnd[best]) best = t;
    return { f0: 0, aperiodicity: cmnd[best] };
  }
  // Parabolic interpolation around tau.
  let better = tau;
  if (tau > 1 && tau < maxLag) {
    const [a, b, c] = [cmnd[tau - 1], cmnd[tau], cmnd[tau + 1]];
    const denom = a - 2 * b + c;
    if (denom !== 0) better = tau + (a - c) / (2 * denom);
  }
  return { f0: sampleRate / better, aperiodicity: cmnd[tau] };
}
