import type { Finding, Seg, Strips } from '../../domain/audio/analysis';
import type { StripBar, StripLegend, StripMark } from '../../ui';

/** Analysis strips → the bars, markers and header the TakeStrips card draws. */
export interface StripsView {
  title: 'Syllabes' | 'Longueurs';
  aside: { teacher: number; learner: number } | string;
  teacher: StripBar[];
  learner: StripBar[];
  marks: StripMark[];
  band?: Seg;
  legend: StripLegend;
}

/** Minimum gap between two learner syllables on the strip, as a fraction of the axis. */
const GAP = 0.02;

/**
 * Learner syllables in order without overlapping: an inserted vowel and the syllable after it can
 * warp onto the same teacher time. Each bar keeps its length; the row is squeezed back into 0–1.
 */
export function spread<B extends Seg>(bars: B[]): B[] {
  const out: B[] = [];
  let end = -Infinity;
  for (const b of bars) {
    const from = Math.max(b.from, end + GAP);
    out.push({ ...b, from, to: from + (b.to - b.from) });
    end = from + (b.to - b.from);
  }
  return end > 1 ? out.map((b) => ({ ...b, from: b.from / end, to: b.to / end })) : out;
}

const SYLLABLE_KINDS = new Set(['extraSyllable', 'missingSyllable']);

export function stripsView(strips: Strips, shown: Finding[]): StripsView {
  const errors = shown.filter((f) => f.level === 'erreur');
  const syllableIssue = errors.some((f) => SYLLABLE_KINDS.has(f.kind));
  const gem =
    strips.geminate && strips.teacher.consonant && strips.learner.consonant ? strips.geminate : undefined;
  const lengths = !!gem && !syllableIssue;
  const short = !!strips.learner.consonant?.short;

  const teacher: StripBar[] = strips.teacher.nuclei.map((n) => ({ ...n, tone: 'teacher' }));
  const learner: StripBar[] = [];
  if (lengths && strips.teacher.consonant && strips.learner.consonant) {
    teacher.unshift({ ...strips.teacher.consonant, tone: 'consonant' });
    if (short) learner.push({ ...strips.teacher.consonant, tone: 'consonantGhost' });
    learner.push({ ...strips.learner.consonant, tone: short ? 'consonantShort' : 'consonantLearner' });
  }
  const syllables = spread(strips.learner.nuclei);
  learner.push(
    ...syllables.map((n): StripBar => ({ from: n.from, to: n.to, tone: n.extra ? 'extra' : 'learner' })),
  );
  const extras = syllables.filter((n) => n.extra);

  // Numbered markers on the blocking findings only (the callouts carry the same numbers).
  let extraIndex = 0;
  const marks: StripMark[] = errors.map((f, i) => {
    const bar = f.kind === 'extraSyllable' ? extras[extraIndex++] : undefined;
    return {
      n: i + 1,
      at: bar ? (bar.from + bar.to) / 2 : f.kind === 'missingSyllable' ? f.at : (f.from + f.to) / 2,
      row: f.kind === 'missingSyllable' ? 'teacher' : 'learner',
    };
  });

  return {
    title: lengths ? 'Longueurs' : 'Syllabes',
    aside: lengths
      ? short
        ? `« ${gem} » trop court`
        : `« ${gem} » bien tenu`
      : { teacher: strips.teacherCount, learner: strips.learnerCount },
    teacher,
    learner,
    marks,
    band: !errors.length
      ? undefined
      : errors[0].kind === 'extraSyllable' && extras[0]
        ? { from: Math.max(0, extras[0].from - 0.03), to: Math.min(1, extras[0].to + 0.03) }
        : strips.band,
    legend: lengths
      ? short
        ? [
            { swatch: 'short', label: `ton « ${gem} »` },
            { swatch: 'ghost', label: 'la longueur du prof' },
          ]
        : [
            { swatch: 'consonant', label: 'consonne' },
            { swatch: 'syllable', label: 'syllabe' },
          ]
      : 'positions',
  };
}
