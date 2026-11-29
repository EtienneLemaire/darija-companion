import type { FrameFeatures } from './features';
import { T } from './thresholds';

/**
 * Speech span, syllable nuclei and the consonant intervals between them (PRONUNCIATION_PLAN.md §4.3),
 * adapted from de Jong & Wempe (2009). All positions are frame indices (10 ms hop); `end` is exclusive.
 */

export interface Span {
  start: number;
  end: number;
}

export interface Nucleus {
  /** Frame of the band-energy peak. */
  peak: number;
  /** Smoothed band energy at the peak, dB. */
  strength: number;
  /** Extent: contiguous voiced frames within `nucleusExtentDb` of the peak. */
  start: number;
  end: number;
}

export interface Interval extends Span {
  /** Contains a silence ≥ 50 ms (a stop closure or a pause). */
  silence: boolean;
}

const frames = (ms: number, hopMs: number) => Math.max(1, Math.round(ms / hopMs));

/** First to last speech frame (runs of ≥ 3 frames above the speech threshold), no padding. */
export function speechSpan(f: FrameFeatures): Span | null {
  let start = -1;
  let end = -1;
  let run = 0;
  for (let t = 0; t < f.n; t++) {
    if (f.energyDb[t] > f.speechDb) {
      run++;
      if (run >= 3) {
        if (start < 0) start = t - run + 1;
        end = t + 1;
      }
    } else run = 0;
  }
  return start < 0 ? null : { start, end };
}

/** Band energy smoothed by a centred moving average. */
export function smoothBand(f: FrameFeatures): Float64Array {
  const half = Math.floor(frames(T.smoothMs, f.hopMs) / 2);
  const out = new Float64Array(f.n);
  for (let t = 0; t < f.n; t++) {
    let s = 0;
    let c = 0;
    for (let k = Math.max(0, t - half); k <= Math.min(f.n - 1, t + half); k++) {
      s += f.bandDb[k];
      c++;
    }
    out[t] = s / c;
  }
  return out;
}

function argMin(a: Float64Array, from: number, to: number): number {
  let best = from;
  for (let i = from; i < to; i++) if (a[i] < a[best]) best = i;
  return best;
}

export function findNuclei(f: FrameFeatures, span: Span, smooth = smoothBand(f)): Nucleus[] {
  let peakVal = -Infinity;
  for (let t = span.start; t < span.end; t++) peakVal = Math.max(peakVal, smooth[t]);
  const floor = f.bandNoiseDb;

  // 2. Candidates.
  let cands: number[] = [];
  for (let t = Math.max(span.start, 1); t < Math.min(span.end, f.n - 1); t++) {
    const v = smooth[t];
    if (v < smooth[t - 1] || v <= smooth[t + 1]) continue;
    if (!f.voiced[t]) continue;
    if (v < peakVal - T.nucleusBelowPeakDb || v < floor + T.nucleusAboveNoiseDb) continue;
    cands.push(t);
  }

  // 3–4. Merge neighbours without a dip (or an unvoiced frame) between them, or too close.
  const minDist = frames(T.nucleusMinDistanceMs, f.hopMs);
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 0; i + 1 < cands.length; i++) {
      const a = cands[i];
      const b = cands[i + 1];
      let dip = Infinity;
      let unvoiced = false;
      for (let t = a + 1; t < b; t++) {
        dip = Math.min(dip, smooth[t]);
        if (!f.voiced[t]) unvoiced = true;
      }
      const separate =
        b - a >= minDist && (unvoiced || dip <= Math.min(smooth[a], smooth[b]) - T.nucleusDipDb);
      if (!separate) {
        cands = cands.filter((c) => c !== (smooth[a] >= smooth[b] ? b : a));
        changed = true;
        break;
      }
    }
  }

  // 4. Minimum voiced run around the peak.
  const minVoiced = frames(T.nucleusMinVoicedMs, f.hopMs);
  cands = cands.filter((p) => {
    let l = p;
    let r = p;
    while (l - 1 >= span.start && f.voiced[l - 1]) l--;
    while (r + 1 < span.end && f.voiced[r + 1]) r++;
    return r - l + 1 >= minVoiced;
  });

  // 5. Extents, never past the dip that separates two nuclei.
  return cands.map((p, i) => {
    const leftLimit = i > 0 ? argMin(smooth, cands[i - 1] + 1, p) + 1 : span.start;
    const rightLimit = i + 1 < cands.length ? argMin(smooth, p + 1, cands[i + 1]) : span.end;
    const min = smooth[p] - T.nucleusExtentDb;
    let start = p;
    let end = p + 1;
    while (start - 1 >= leftLimit && f.voiced[start - 1] && smooth[start - 1] >= min) start--;
    while (end < rightLimit && f.voiced[end] && smooth[end] >= min) end++;
    return { peak: p, strength: smooth[p], start, end };
  });
}

/** Onset, gaps between nuclei, coda. With no nucleus: the whole span. */
export function findIntervals(f: FrameFeatures, span: Span, nuclei: Nucleus[]): Interval[] {
  const bounds: Span[] = [];
  if (!nuclei.length) bounds.push(span);
  else {
    bounds.push({ start: span.start, end: Math.max(span.start, nuclei[0].start) });
    for (let i = 0; i + 1 < nuclei.length; i++)
      bounds.push({ start: nuclei[i].end, end: nuclei[i + 1].start });
    const last = nuclei[nuclei.length - 1];
    bounds.push({ start: last.end, end: Math.max(last.end, span.end) });
  }
  const minSilence = frames(T.intervalSilenceMs, f.hopMs);
  return bounds.map((b) => ({ ...b, silence: longestSilence(f, b.start, b.end) >= minSilence }));
}

/** Longest run of frames below the speech threshold in [from, to), in frames. */
export function longestSilence(f: FrameFeatures, from: number, to: number): number {
  let best = 0;
  let run = 0;
  for (let t = Math.max(0, from); t < Math.min(f.n, to); t++) {
    if (f.energyDb[t] <= f.speechDb) best = Math.max(best, ++run);
    else run = 0;
  }
  return best;
}

/** Silent runs (frames below the speech threshold) of at least `minFrames` inside [from, to). */
export function silences(f: FrameFeatures, from: number, to: number, minFrames: number): Span[] {
  const out: Span[] = [];
  let start = -1;
  const end = Math.min(f.n, to);
  for (let t = Math.max(0, from); t <= end; t++) {
    const quiet = t < end && f.energyDb[t] <= f.speechDb;
    if (quiet && start < 0) start = t;
    if (!quiet && start >= 0) {
      if (t - start >= minFrames) out.push({ start, end: t });
      start = -1;
    }
  }
  return out;
}
