import { powerSpectrum } from './fft';
import { cepstralMeanNormalise, mfccFrame, withDeltas } from './mfcc';
import { T } from './thresholds';
import { yin } from './yin';

/**
 * Frame features at a 10 ms hop (PRONUNCIATION_PLAN.md §4.2): energy dB, 300–3000 Hz band energy,
 * voicing + F0 (YIN), MFCC c1–c12 with CMN, plus deltas. Frame `t` covers the 25 ms window that
 * starts at `t × hop`; its time is the window centre.
 */
export interface FrameFeatures {
  sampleRate: number;
  hopMs: number;
  /** Number of frames. */
  n: number;
  /** Time of frame 0's centre, ms. */
  offsetMs: number;
  energyDb: Float64Array;
  bandDb: Float64Array;
  f0: Float64Array;
  aperiodicity: Float64Array;
  voiced: Uint8Array;
  /** Energy above which a frame is speech: max(noise + 10 dB, peak − 40 dB). */
  speechDb: number;
  /** 10th percentile of frame energies, dBFS. */
  noiseDb: number;
  /** 10th percentile of band energies, dB. */
  bandNoiseDb: number;
  /** MFCC c1–c12 (CMN) followed by their deltas: 24 values per frame. */
  mfcc: Float64Array[];
}

export function percentile(values: ArrayLike<number>, p: number): number {
  if (!values.length) return -Infinity;
  const sorted = Array.from(values).sort((a, b) => a - b);
  const i = Math.min(sorted.length - 1, Math.max(0, Math.floor((p / 100) * sorted.length)));
  return sorted[i];
}

export function frameFeatures(samples: Float32Array, sampleRate = T.sampleRate): FrameFeatures {
  const hop = Math.round((T.hopMs / 1000) * sampleRate);
  const win = Math.round((T.windowMs / 1000) * sampleRate);
  const yinWin = Math.round((T.yinWindowMs / 1000) * sampleRate);
  const fftSize = Math.max(T.fftSize, 1 << Math.ceil(Math.log2(win)));
  const n = samples.length >= win ? Math.floor((samples.length - win) / hop) + 1 : 0;

  const energyDb = new Float64Array(n);
  const bandDb = new Float64Array(n);
  const f0 = new Float64Array(n);
  const aperiodicity = new Float64Array(n).fill(1);
  const voiced = new Uint8Array(n);
  const cepstra: Float64Array[] = [];
  const binHz = sampleRate / fftSize;
  const bandFrom = Math.ceil(T.bandLowHz / binHz);
  const bandTo = Math.floor(T.bandHighHz / binHz);

  for (let t = 0; t < n; t++) {
    const frame = samples.subarray(t * hop, t * hop + win);
    let sum = 0;
    for (let i = 0; i < frame.length; i++) sum += frame[i] * frame[i];
    energyDb[t] = 10 * Math.log10(sum / win + 1e-12);
    const power = powerSpectrum(frame, fftSize);
    let band = 0;
    for (let k = bandFrom; k <= bandTo; k++) band += power[k];
    bandDb[t] = 10 * Math.log10(band / fftSize + 1e-12);
    cepstra.push(mfccFrame(power, fftSize, sampleRate));
  }

  const noiseDb = percentile(energyDb, 10);
  const peakDb = n ? Math.max(...energyDb) : -Infinity;
  const speechDb = Math.max(noiseDb + T.speechAboveNoiseDb, peakDb - T.speechBelowPeakDb);

  // YIN only on speech frames (the costly part), 40 ms centred on the analysis window.
  for (let t = 0; t < n; t++) {
    if (energyDb[t] <= speechDb) continue;
    const centre = t * hop + Math.floor(win / 2);
    const from = Math.max(0, Math.min(samples.length - yinWin, centre - Math.floor(yinWin / 2)));
    if (from < 0) continue;
    const r = yin(samples.subarray(from, from + yinWin), sampleRate, {
      fMin: T.f0Min,
      fMax: T.f0Max,
      threshold: T.yinThreshold,
    });
    f0[t] = r.f0;
    aperiodicity[t] = r.aperiodicity;
    voiced[t] = r.f0 > 0 && r.aperiodicity < T.yinThreshold ? 1 : 0;
  }

  return {
    sampleRate,
    hopMs: T.hopMs,
    n,
    offsetMs: (win / 2 / sampleRate) * 1000,
    energyDb,
    bandDb,
    f0,
    aperiodicity,
    voiced,
    speechDb,
    noiseDb,
    bandNoiseDb: percentile(bandDb, 10),
    mfcc: withDeltas(cepstralMeanNormalise(cepstra)),
  };
}
