// Writing progress, letter by letter: the help fades (guidé → copie → mémoire), then a learnt letter comes
// back to be rewritten from memory after a day, a week, a month. Pure functions over a plain object; the
// platform layer keeps it in localStorage (device-local, like the pronunciation history).
import { lettersUpTo, WRITING_STEPS, type WritingStep } from './steps';

export type HelpLevel = 'guide' | 'copie' | 'memoire';
export const LEVELS: readonly HelpLevel[] = ['guide', 'copie', 'memoire'];
export const LEVEL_LABEL: Record<HelpLevel, string> = { guide: 'Guidé', copie: 'Copie', memoire: 'Mémoire' };

/** Successes in a row before the help goes down one notch. */
export const STREAK_TO_LEVEL_UP = 2;
/** Tries per letter in one sitting. */
export const TRIES_PER_SITTING = 3;

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Rewrite from memory after a day, a week, a month, then every three months. */
export const REVIEW_INTERVALS = [DAY, 7 * DAY, 30 * DAY, 90 * DAY] as const;
/** A letter missed in review comes back in ten minutes. */
const RETRY_AFTER = 10 * 60_000;

export interface LetterProgress {
  level: HelpLevel;
  /** Successes in a row at this level. */
  streak: number;
  lastAt: number;
  /** Set once the letter is written right from memory twice in a row (or validated by the dictation). */
  learntAt?: number;
  /** Index in REVIEW_INTERVALS of the next review. */
  reviewStep?: number;
  dueAt?: number;
}

export interface WritingProgress {
  letters: Record<string, LetterProgress>;
}

export const emptyProgress = (): WritingProgress => ({ letters: {} });

export const isLearnt = (p: WritingProgress, id: string): boolean => p.letters[id]?.learntAt !== undefined;

export const levelOf = (p: WritingProgress, id: string): HelpLevel => p.letters[id]?.level ?? 'guide';

export const isStarted = (p: WritingProgress, id: string): boolean => id in p.letters;

export interface RateOutcome {
  progress: WritingProgress;
  /** The help went down one notch. */
  levelUp?: HelpLevel;
  /** The letter has just been learnt. */
  learnt?: boolean;
}

function learn(prev: LetterProgress | undefined, now: number, reviewStep = 0): LetterProgress {
  return {
    level: 'memoire',
    streak: 0,
    lastAt: now,
    learntAt: prev?.learntAt ?? now,
    reviewStep,
    dueAt: now + REVIEW_INTERVALS[Math.min(reviewStep, REVIEW_INTERVALS.length - 1)],
  };
}

/** The learner's « Ça va » (`ok`) or « À refaire » on one try. */
export function rateTry(p: WritingProgress, id: string, ok: boolean, now: number): RateOutcome {
  const prev = p.letters[id];
  const with_ = (lp: LetterProgress): WritingProgress => ({ letters: { ...p.letters, [id]: lp } });

  // A learnt letter, rewritten from memory: the review interval grows, or restarts.
  if (prev?.learntAt !== undefined) {
    if (!ok) return { progress: with_({ ...prev, lastAt: now, reviewStep: 0, dueAt: now + RETRY_AFTER }) };
    const step = Math.min((prev.reviewStep ?? 0) + 1, REVIEW_INTERVALS.length - 1);
    return { progress: with_({ ...learn(prev, now, step), reviewStep: step }) };
  }

  const level = prev?.level ?? 'guide';
  if (!ok) return { progress: with_({ level, streak: 0, lastAt: now }) };
  const streak = (prev?.streak ?? 0) + 1;
  if (streak < STREAK_TO_LEVEL_UP) return { progress: with_({ level, streak, lastAt: now }) };
  if (level === 'memoire') return { progress: with_(learn(prev, now)), learnt: true };
  const next = LEVELS[LEVELS.indexOf(level) + 1];
  return { progress: with_({ level: next, streak: 0, lastAt: now }), levelUp: next };
}

/** The learner changes the help themselves (the streak starts over). */
export function setLevel(p: WritingProgress, id: string, level: HelpLevel, now: number): WritingProgress {
  const prev = p.letters[id];
  if (prev?.learntAt !== undefined) return p;
  return { letters: { ...p.letters, [id]: { level, streak: 0, lastAt: now } } };
}

/** « Faire le point »: letters written right in the dictation count as learnt, first review in a week. */
export function markKnown(p: WritingProgress, ids: readonly string[], now: number): WritingProgress {
  const letters = { ...p.letters };
  for (const id of ids) if (letters[id]?.learntAt === undefined) letters[id] = learn(undefined, now, 1);
  return { letters };
}

/** Letters missed in « Reconnaître les points »: a learnt one comes back first at the next review. */
export function markMissed(p: WritingProgress, ids: readonly string[], now: number): WritingProgress {
  const letters = { ...p.letters };
  for (const id of ids) {
    const lp = letters[id];
    if (lp?.learntAt !== undefined) letters[id] = { ...lp, dueAt: now, reviewStep: 0 };
  }
  return { letters };
}

/** Learnt letters due for a rewrite from memory, most overdue first. */
export function dueLetters(p: WritingProgress, now: number): string[] {
  return Object.entries(p.letters)
    .filter(([, lp]) => lp.learntAt !== undefined && (lp.dueAt ?? 0) <= now)
    .sort(([, a], [, b]) => (a.dueAt ?? 0) - (b.dueAt ?? 0))
    .map(([id]) => id);
}

export const learntCount = (p: WritingProgress, step: WritingStep): number =>
  step.letters.filter((id) => isLearnt(p, id)).length;

export const isStepDone = (p: WritingProgress, step: WritingStep): boolean =>
  learntCount(p, step) === step.letters.length;

/** The first step with a letter left to learn; `undefined` once the whole path is done. */
export const currentStep = (p: WritingProgress): WritingStep | undefined =>
  WRITING_STEPS.find((s) => !isStepDone(p, s));

/** The next letter to work on in a step: the first one not learnt. */
export const nextLetter = (p: WritingProgress, step: WritingStep): string | undefined =>
  step.letters.find((id) => !isLearnt(p, id));

/** Every learnt letter. */
export const learntLetters = (p: WritingProgress): string[] =>
  Object.keys(p.letters).filter((id) => isLearnt(p, id));

/** « Tes premiers mots »: the learnt letters among those of steps 1 to `n`. */
export function knownLettersUpTo(p: WritingProgress, n: number): string[] {
  return lettersUpTo(n).filter((id) => isLearnt(p, id));
}

/** « Faire le point »: two letters dictated per group checked. */
export function dictationFor(steps: readonly number[]): string[] {
  return WRITING_STEPS.filter((s) => steps.includes(s.n)).flatMap((s) => pickTwo(s.letters));
}

// Two letters that look different, so the dictation tests the group: the first, and one from its middle.
function pickTwo(ids: readonly string[]): string[] {
  if (ids.length <= 2) return [...ids];
  return [ids[0], ids[Math.floor(ids.length / 2)]];
}

/**
 * Dictation results → the groups validated: a group whose dictated letters were all written right.
 * Its letters all count as learnt.
 */
export function validatedGroups(steps: readonly number[], right: ReadonlySet<string>): number[] {
  return WRITING_STEPS.filter(
    (s) => steps.includes(s.n) && pickTwo(s.letters).every((id) => right.has(id)),
  ).map((s) => s.n);
}
