import type { SpellingHints } from '../../pronunciation/spelling';
import { align, toLearnerSpan, toTeacherTime, type Alignment } from './dtw';
import { frameFeatures, type FrameFeatures } from './features';
import { findIntervals, findNuclei, longestSilence, silences, smoothBand, speechSpan } from './nuclei';
import type { Interval, Nucleus, Span } from './nuclei';
import { CHECK_LEVEL, T, type CheckLevel, type CheckName } from './thresholds';

/**
 * Teacher clip vs learner take (PRONUNCIATION_PLAN.md §4.1, §4.6). Pure: samples are mono 16 kHz,
 * already trimmed and normalised the same way (`prepareTake`).
 */

export interface TakeAnalysis {
  features: FrameFeatures;
  span: Span;
  nuclei: Nucleus[];
  intervals: Interval[];
  smooth: Float64Array;
}

export type Position = 'debut' | 'milieu' | 'fin';

export interface Finding {
  kind: CheckName;
  level: Exclude<CheckLevel, 'off'>;
  position: Position;
  /** Where on the teacher's speech span, 0–1. */
  at: number;
  /** Highlighted stretch of the teacher's axis, 0–1. */
  from: number;
  to: number;
  teacherCount?: number;
  learnerCount?: number;
  /** Spelled cluster (`kt`) the extra vowel falls in, when placement is reliable. */
  cluster?: string;
  /** Spelled geminate (`mm`). */
  geminate?: string;
  /** Tempo ratio (learner / teacher speech span), for tempo findings. */
  r?: number;
}

/** A bar on a strip, as fractions of the teacher's speech span. */
export interface Seg {
  from: number;
  to: number;
}

export interface Strips {
  teacher: { nuclei: Seg[]; consonant?: Seg };
  learner: { nuclei: Array<Seg & { extra?: boolean }>; consonant?: Seg & { short?: boolean } };
  /** Numbered markers (1, 2) tied to the shown findings. */
  marks: Array<{ n: number; at: number; row: 'teacher' | 'learner' }>;
  /** Highlight band behind both rows. */
  band?: Seg;
  teacherCount: number;
  learnerCount: number;
  /** The spelled geminate the strips focus on, if any. */
  geminate?: string;
}

export type CompareResult =
  | { ok: false; reason: 'silent' | 'partial' | 'align'; cost?: number }
  | {
      ok: true;
      findings: Finding[];
      strips: Strips;
      r: number;
      cost: number;
      teacherSpanMs: number;
      learnerSpanMs: number;
      reliablePlacement: boolean;
    };

export interface CompareOptions {
  kind: 'word' | 'sentence';
  levels?: Record<CheckName, CheckLevel>;
}

export function analyseTake(samples: Float32Array, sampleRate = T.sampleRate): TakeAnalysis | null {
  const features = frameFeatures(samples, sampleRate);
  const span = speechSpan(features);
  if (!span) return null;
  const smooth = smoothBand(features);
  const nuclei = findNuclei(features, span, smooth);
  const intervals = findIntervals(features, span, nuclei);
  return { features, span, nuclei, intervals, smooth };
}

/** §4.7: a teacher clip with no nucleus or a noise floor above −35 dBFS can't be compared to. */
export function teacherUsable(t: TakeAnalysis | null): boolean {
  return !!t && t.nuclei.length >= 1 && t.features.noiseDb <= T.unusableNoiseDbfs;
}

const len = (s: Span) => s.end - s.start;

function positionOf(at: number): Position {
  return at < 1 / 3 ? 'debut' : at < 2 / 3 ? 'milieu' : 'fin';
}

/**
 * Match two nucleus sequences in order when the counts differ: every nucleus of the shorter one is
 * matched, the extra ones of the longer one are left out. Cost: distance on the teacher's axis.
 * Returns, for each element of `longer`, the index it's matched to in `shorter` or −1.
 */
export function matchNuclei(longer: number[], shorter: number[]): number[] {
  const L = longer.length;
  const S = shorter.length;
  const dp = Array.from({ length: S + 1 }, () => new Float64Array(L + 1).fill(Infinity));
  const take = Array.from({ length: S + 1 }, () => new Uint8Array(L + 1));
  for (let j = 0; j <= L; j++) dp[0][j] = 0;
  for (let i = 1; i <= S; i++)
    for (let j = i; j <= L; j++) {
      const skip = dp[i][j - 1];
      const match = dp[i - 1][j - 1] + Math.abs(shorter[i - 1] - longer[j - 1]);
      if (match <= skip) {
        dp[i][j] = match;
        take[i][j] = 1;
      } else dp[i][j] = skip;
    }
  const out = new Array<number>(L).fill(-1);
  for (let i = S, j = L; i > 0 && j > 0; j--) {
    if (take[i][j]) {
      out[j - 1] = i - 1;
      i--;
    }
  }
  return out;
}

export function compareTakes(
  teacher: TakeAnalysis,
  learner: TakeAnalysis | null,
  hints: SpellingHints,
  opts: CompareOptions,
): CompareResult {
  if (!learner) return { ok: false, reason: 'silent' };
  const hop = teacher.features.hopMs;
  const tSpan = len(teacher.span);
  const lSpan = len(learner.span);
  if (lSpan < T.minSpanFraction * tSpan) return { ok: false, reason: 'partial' };
  const al = align(teacher.features.mfcc, learner.features.mfcc);
  if (!al || al.cost > T.maxAlignCost) return { ok: false, reason: 'align', cost: al?.cost };

  const levels = opts.levels ?? CHECK_LEVEL;
  const r = lSpan / tSpan;
  const frac = (frame: number) => Math.max(0, Math.min(1, (frame - teacher.span.start) / Math.max(1, tSpan)));
  const toT = (learnerFrame: number) => toTeacherTime(al, learnerFrame);
  const nT = teacher.nuclei.length;
  const nL = learner.nuclei.length;
  const reliable = hints.vowelGroups === nT;
  const short = tSpan * hop < T.shortItemMs;
  const raw: Array<Omit<Finding, 'level'>> = [];
  const add = (f: Omit<Finding, 'level' | 'position' | 'at'> & { atFrame: number }) => {
    const { atFrame, ...rest } = f;
    const at = frac(atFrame);
    raw.push({ ...rest, at, position: positionOf(at) });
  };

  // Learner nuclei on the teacher's axis (strips + syllable matching).
  // Positions are warped; lengths stay the learner's own, scaled by the global tempo, so a short
  // consonant or an inserted vowel stays visible instead of being stretched onto the teacher's.
  const learnerOnT = learner.nuclei.map((nu) => {
    const start = toT(nu.start);
    return { peak: toT(nu.peak), start, end: start + len(nu) / r };
  });
  const extraIdx = new Set<number>();

  // Syllable count: the counts decide; the matching only says where.
  if (!short && nT !== nL) {
    const tPeaks = teacher.nuclei.map((nu) => nu.peak);
    const lPeaks = learnerOnT.map((nu) => nu.peak);
    if (nL > nT) {
      const m = matchNuclei(lPeaks, tPeaks);
      m.forEach((match, j) => {
        if (match >= 0) return;
        extraIdx.add(j);
        // Interval it falls in: number of teacher nuclei matched before it.
        const k = m.slice(0, j).filter((x) => x >= 0).length;
        const iv = teacher.intervals[k];
        const at = iv ? Math.max(iv.start, Math.min(iv.end, lPeaks[j])) : lPeaks[j];
        const cluster = reliable ? hints.clusters.find((c) => c.interval === k) : undefined;
        add({
          kind: 'extraSyllable',
          atFrame: at,
          from: frac(learnerOnT[j].start),
          to: frac(learnerOnT[j].end),
          teacherCount: nT,
          learnerCount: nL,
          ...(cluster ? { cluster: cluster.text } : {}),
        });
      });
    } else {
      const m = matchNuclei(tPeaks, lPeaks);
      m.forEach((match, i) => {
        if (match >= 0) return;
        const nu = teacher.nuclei[i];
        add({
          kind: 'missingSyllable',
          atFrame: nu.peak,
          from: frac(nu.start),
          to: frac(nu.end),
          teacherCount: nT,
          learnerCount: nL,
        });
      });
    }
  }

  // Geminates.
  let focusGeminate: { text: string; tIv: Span; lIv: Span; short: boolean } | undefined;
  for (const g of hints.geminates) {
    if (!g.checkable) continue;
    const tIv = reliable ? teacher.intervals[g.interval] : longestInterval(teacher.intervals);
    if (!tIv || len(tIv) <= 0) continue;
    const lIv = learnerInterval(al, teacher, learner, tIv, reliable ? g.interval : -1);
    const dT = len(tIv) * hop;
    const dL = len(lIv) * hop;
    const isShort = dL / (dT * r) < T.geminateRatio && dL < dT - T.geminateMinDiffMs;
    focusGeminate ??= { text: g.text, tIv, lIv, short: isShort };
    if (isShort) {
      focusGeminate = { text: g.text, tIv, lIv, short: true };
      add({
        kind: 'shortGeminate',
        atFrame: (tIv.start + tIv.end) / 2,
        from: frac(tIv.start),
        to: frac(tIv.end),
        geminate: g.text,
      });
    }
  }

  // Extra pauses.
  const pauseRanges: Span[] = [];
  if (!short) {
    const minPause = Math.round(T.pauseMinMs / hop);
    for (const sil of silences(learner.features, learner.span.start, learner.span.end, minPause)) {
      const a = Math.floor(toT(sil.start));
      const b = Math.ceil(toT(sil.end - 1)) + 1;
      const slack = Math.round(50 / hop);
      if (longestSilence(teacher.features, a - slack, b + slack) * hop >= T.pauseTeacherMaxMs) continue;
      pauseRanges.push({ start: a, end: b });
      add({ kind: 'extraPause', atFrame: (a + b) / 2, from: frac(a), to: frac(b) });
    }
  }

  // Stretched passages: each teacher segment (nucleus or consonant interval) of ≥ 80 ms against
  // the learner frames the path maps onto it. Segment edges are acoustic changes, where the
  // alignment is reliable; inside a steady vowel the path's slope alone is not.
  if (!short) {
    const minSeg = Math.round(T.stretchMinMs / hop);
    const segments: Span[] = [...teacher.nuclei, ...teacher.intervals].filter((sg) => len(sg) >= minSeg);
    for (const sg of segments) {
      const mapped = toLearnerSpan(al, sg.start, sg.end);
      const ratio = len(mapped) / (len(sg) * r);
      const extraMs = (len(mapped) - len(sg) * r) * hop;
      const overlapsPause = pauseRanges.some((p) => p.start < sg.end && p.end > sg.start);
      if (ratio > T.stretchRatio && extraMs >= T.stretchExtraMs && !overlapsPause)
        add({ kind: 'stretched', atFrame: (sg.start + sg.end) / 2, from: frac(sg.start), to: frac(sg.end) });
    }
  }

  // Tempo.
  if (r < T.tooFastR) add({ kind: 'tooFast', atFrame: teacher.span.start + tSpan / 2, from: 0, to: 1, r });
  if (opts.kind === 'sentence' && r > T.tooSlowR)
    add({ kind: 'tooSlow', atFrame: teacher.span.start + tSpan / 2, from: 0, to: 1, r });

  const findings: Finding[] = raw
    .map((f) => ({ ...f, level: levels[f.kind] }))
    .filter((f): f is Finding => f.level !== 'off')
    .sort((a, b) => (a.level === b.level ? a.at - b.at : a.level === 'erreur' ? -1 : 1));

  const strips = buildStrips(
    teacher,
    learnerOnT,
    extraIdx,
    frac,
    findings,
    focusGeminate,
    (lf) => toT(lf),
    r,
  );
  return {
    ok: true,
    findings,
    strips,
    r,
    cost: al.cost,
    teacherSpanMs: tSpan * hop,
    learnerSpanMs: lSpan * hop,
    reliablePlacement: reliable,
  };
}

function longestInterval(intervals: Interval[]): Interval | undefined {
  return intervals.reduce<Interval | undefined>(
    (best, iv) => (!best || len(iv) > len(best) ? iv : best),
    undefined,
  );
}

/** The learner's interval matching a teacher interval: same index when the counts agree, else by overlap. */
function learnerInterval(
  al: Alignment,
  teacher: TakeAnalysis,
  learner: TakeAnalysis,
  tIv: Span,
  index: number,
): Span {
  if (index >= 0 && teacher.nuclei.length === learner.nuclei.length && learner.intervals[index])
    return learner.intervals[index];
  const mapped = toLearnerSpan(al, tIv.start, tIv.end);
  let best: Span = mapped;
  let bestOverlap = 0;
  for (const iv of learner.intervals) {
    const o = Math.min(iv.end, mapped.end) - Math.max(iv.start, mapped.start);
    if (o > bestOverlap) {
      bestOverlap = o;
      best = iv;
    }
  }
  return best;
}

function buildStrips(
  teacher: TakeAnalysis,
  learnerOnT: Array<{ start: number; end: number }>,
  extraIdx: Set<number>,
  frac: (frame: number) => number,
  findings: Finding[],
  gem: { text: string; tIv: Span; lIv: Span; short: boolean } | undefined,
  toT: (learnerFrame: number) => number,
  r: number,
): Strips {
  const shown = findings.slice(0, 2);
  const strips: Strips = {
    teacher: { nuclei: teacher.nuclei.map((nu) => ({ from: frac(nu.start), to: frac(nu.end) })) },
    learner: {
      nuclei: learnerOnT.map((nu, j) => ({
        from: frac(nu.start),
        to: frac(nu.end),
        ...(extraIdx.has(j) ? { extra: true } : {}),
      })),
    },
    marks: shown.map((f, i) => ({
      n: i + 1,
      at: f.kind === 'missingSyllable' ? f.at : (f.from + f.to) / 2,
      row: f.kind === 'missingSyllable' ? 'teacher' : 'learner',
    })),
    teacherCount: teacher.nuclei.length,
    learnerCount: learnerOnT.length,
  };
  if (gem) {
    const lFrom = toT(gem.lIv.start);
    const lTo = lFrom + len(gem.lIv) / r;
    strips.teacher.consonant = { from: frac(gem.tIv.start), to: frac(gem.tIv.end) };
    strips.learner.consonant = { from: frac(lFrom), to: frac(lTo), ...(gem.short ? { short: true } : {}) };
    strips.geminate = gem.text;
  }
  const first = shown[0];
  if (first && first.level === 'erreur' && first.to - first.from < 0.9)
    strips.band = { from: Math.max(0, first.from - 0.03), to: Math.min(1, first.to + 0.03) };
  return strips;
}
