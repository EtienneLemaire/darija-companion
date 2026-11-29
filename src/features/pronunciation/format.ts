import type { PronunciationItem } from '../../data';
import type { CompareResult } from '../../domain/audio/analysis';
import { MAX_ATTEMPTS } from '../../domain/pronunciation/session';
import type { AttemptDot } from '../../ui';

export type Analysed = CompareResult & { elapsedMs: number };

/** Verbs in dictionary form: `kteb / ykteb`. */
export const headword = (i: PronunciationItem) =>
  i.mudari ? `${i.darijaLatin} / ${i.mudari}` : i.darijaLatin;

/** Before a take: past attempts greyed, the coming one ringed. */
export function attemptDots(attempts: number): AttemptDot[] {
  return Array.from({ length: MAX_ATTEMPTS }, (_, i) =>
    i < attempts ? 'used' : i === attempts ? 'current' : 'empty',
  );
}
