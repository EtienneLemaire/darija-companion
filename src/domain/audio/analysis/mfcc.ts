/**
 * MFCC (PRONUNCIATION_PLAN.md §4.2): 26 mel filters 80–7600 Hz, DCT → c1–c12 (c0 dropped),
 * cepstral mean normalisation per take, deltas over ±2 frames.
 */

export const MEL_FILTERS = 26;
export const CEPSTRA = 12;
const F_LOW = 80;
const F_HIGH = 7600;

const hzToMel = (f: number) => 2595 * Math.log10(1 + f / 700);
const melToHz = (m: number) => 700 * (10 ** (m / 2595) - 1);

const bankCache = new Map<string, Array<{ from: number; weights: Float64Array }>>();

/** Triangular mel filters over the bins of a `fftSize` spectrum at `sampleRate`. */
export function melFilterbank(fftSize: number, sampleRate: number) {
  const key = `${fftSize}:${sampleRate}`;
  const cached = bankCache.get(key);
  if (cached) return cached;
  const high = Math.min(F_HIGH, sampleRate / 2);
  const mLow = hzToMel(F_LOW);
  const mHigh = hzToMel(high);
  const points = Array.from({ length: MEL_FILTERS + 2 }, (_, i) =>
    melToHz(mLow + ((mHigh - mLow) * i) / (MEL_FILTERS + 1)),
  );
  const binHz = sampleRate / fftSize;
  const bank = [];
  for (let m = 1; m <= MEL_FILTERS; m++) {
    const [l, c, r] = [points[m - 1], points[m], points[m + 1]];
    const from = Math.max(0, Math.floor(l / binHz));
    const to = Math.min(fftSize / 2, Math.ceil(r / binHz));
    const weights = new Float64Array(to - from + 1);
    for (let k = from; k <= to; k++) {
      const f = k * binHz;
      weights[k - from] = f <= l || f >= r ? 0 : f <= c ? (f - l) / (c - l) : (r - f) / (r - c);
    }
    bank.push({ from, weights });
  }
  bankCache.set(key, bank);
  return bank;
}

/** c1–c12 of one power spectrum. */
export function mfccFrame(power: Float64Array, fftSize: number, sampleRate: number): Float64Array {
  const bank = melFilterbank(fftSize, sampleRate);
  const energies = new Float64Array(MEL_FILTERS);
  let total = 0;
  for (let m = 0; m < MEL_FILTERS; m++) {
    const { from, weights } = bank[m];
    let e = 0;
    for (let i = 0; i < weights.length; i++) e += weights[i] * power[from + i];
    energies[m] = e;
    total += e;
  }
  // Floor relative to the frame's energy, so a gain change is only an offset (removed by CMN).
  const floor = total * 1e-8 + 1e-30;
  const logE = energies.map((e) => Math.log(e + floor));
  const out = new Float64Array(CEPSTRA);
  for (let c = 1; c <= CEPSTRA; c++) {
    let s = 0;
    for (let m = 0; m < MEL_FILTERS; m++) s += logE[m] * Math.cos((Math.PI * c * (m + 0.5)) / MEL_FILTERS);
    out[c - 1] = s * Math.sqrt(2 / MEL_FILTERS);
  }
  return out;
}

/** Subtract the per-coefficient mean over the take (removes the mic / room difference). */
export function cepstralMeanNormalise(frames: Float64Array[]): Float64Array[] {
  if (!frames.length) return frames;
  const dim = frames[0].length;
  const mean = new Float64Array(dim);
  for (const f of frames) for (let d = 0; d < dim; d++) mean[d] += f[d] / frames.length;
  return frames.map((f) => f.map((v, d) => v - mean[d]));
}

/** Each frame followed by its deltas (regression over ±`span` frames). */
export function withDeltas(frames: Float64Array[], span = 2): Float64Array[] {
  const n = frames.length;
  if (!n) return frames;
  const dim = frames[0].length;
  let denom = 0;
  for (let k = 1; k <= span; k++) denom += 2 * k * k;
  return frames.map((f, t) => {
    const out = new Float64Array(dim * 2);
    out.set(f);
    for (let d = 0; d < dim; d++) {
      let s = 0;
      for (let k = 1; k <= span; k++) {
        const a = frames[Math.min(n - 1, t + k)][d];
        const b = frames[Math.max(0, t - k)][d];
        s += k * (a - b);
      }
      out[dim + d] = s / denom;
    }
    return out;
  });
}
