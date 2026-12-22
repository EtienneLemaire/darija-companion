/**
 * Every constant of the pronunciation game. `PASS` and `CLOSE` were measured (PRONUNCIATION_PLAN.md
 * §12, `scripts/voice-model/`): share of takes accepted, teacher and learner being different people.
 *
 *                        same word   one letter apart   another word
 *   clean words, ≤ PASS     95 %            –               4 %
 *   rough clips, ≤ PASS     69 %           26 %             2 %
 *   rough clips, ≤ CLOSE    88 %           55 %             9 %
 *
 * Changing the model file means measuring them again.
 */

/** Distance up to which a take sounds like the teacher's word. */
export const PASS = 0.47;
/** Distance up to which it is « presque » (not a pass). */
export const CLOSE = 0.57;

/** Mic processing for the session. */
export const MIC_PROCESSING: 'default' | 'raw' = 'default';

export const T = {
  sampleRate: 16000,
  /** Longer teacher clips are left out of the game. */
  maxClipMs: 12000,
  /** The model reads 16 s at most. */
  maxTakeMs: 15000,
  /** A take much shorter than the clip is only a piece of it. */
  minSpanFraction: 0.35,
  /** Learner / teacher speech length: tips only, about 1 % of correct takes get one. */
  tooFastR: 0.65,
  tooSlowR: 1.8,
} as const;
