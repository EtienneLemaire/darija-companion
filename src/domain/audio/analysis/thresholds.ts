/**
 * Every constant of the pronunciation checks, and the level of each check (PRONUNCIATION_PLAN.md
 * §4.6, §6). These are the plan's STARTING VALUES: phase 0 calibration (dev lab
 * `/dev/prononciation` + `tests/unit/pronunciation-calibration.test.ts`) has not been recorded yet.
 * Write the measured results next to each value when it is, and move a check that misses its ship
 * criterion (≥ 8/10 errors caught, ≤ 1/10 correct takes flagged, on day 2) to 'conseil' or 'off'.
 */

export type CheckLevel = 'erreur' | 'conseil' | 'off';

export type CheckName =
  'extraSyllable' | 'missingSyllable' | 'shortGeminate' | 'extraPause' | 'stretched' | 'tooFast' | 'tooSlow';

/** Not calibrated yet: plan starting levels. */
export const CHECK_LEVEL: Record<CheckName, CheckLevel> = {
  extraSyllable: 'erreur',
  missingSyllable: 'erreur',
  shortGeminate: 'erreur',
  extraPause: 'conseil',
  stretched: 'conseil',
  tooFast: 'conseil',
  tooSlow: 'conseil',
};

/** No blocking check left → the game ships as "listen and compare" (§3.6). */
export function hasBlockingCheck(levels: Record<CheckName, CheckLevel> = CHECK_LEVEL): boolean {
  return Object.values(levels).includes('erreur');
}

/** Mic processing for the session (§1): 'default' until phase 0 says otherwise. */
export const MIC_PROCESSING: 'default' | 'raw' = 'default';

export const T = {
  // Signal (§4.2)
  sampleRate: 16000,
  hopMs: 10,
  windowMs: 25,
  yinWindowMs: 40,
  fftSize: 512,
  f0Min: 70,
  f0Max: 400,
  yinThreshold: 0.15,
  bandLowHz: 300,
  bandHighHz: 3000,

  // Speech threshold (same rule as findSpeechBounds): max(noise + 10 dB, peak − 40 dB)
  speechAboveNoiseDb: 10,
  speechBelowPeakDb: 40,

  // Nuclei (§4.3)
  smoothMs: 30,
  nucleusBelowPeakDb: 25,
  nucleusAboveNoiseDb: 10,
  nucleusDipDb: 3,
  nucleusMinDistanceMs: 60,
  /**
   * Plan: 40 ms. YIN reads 40 ms around each frame, so a 50 ms vowel only gets 3 voiced frames:
   * 30 ms here keeps a short epenthetic `e` (40–60 ms). Key value for calibration.
   */
  nucleusMinVoicedMs: 30,
  nucleusExtentDb: 6,
  intervalSilenceMs: 50,

  // Alignment (§4.5)
  bandFraction: 0.4,
  /**
   * Mean MFCC+Δ distance per path step above which the take isn't judged. Synthetic signals: same
   * structure in another "voice" ≈ 9–11, noise vs speech ≈ 19. Real voices: to calibrate.
   */
  maxAlignCost: 14,

  // Round (§3.2, §4.7)
  maxClipMs: 12000,
  minSpanFraction: 0.35,
  shortItemMs: 300,
  unusableNoiseDbfs: -35,

  // Checks (§4.6)
  geminateRatio: 0.6,
  geminateMinDiffMs: 40,
  pauseMinMs: 200,
  pauseTeacherMaxMs: 100,
  stretchMinMs: 80,
  stretchRatio: 2.2,
  stretchExtraMs: 150,
  tooFastR: 0.65,
  tooSlowR: 1.8,
  /** Nucleus matching (different counts): cost of leaving a nucleus unmatched, in ms. */
  nucleusSkipCostMs: 150,
  /** Slack around a spelled cluster's interval when tagging an extra syllable. */
  clusterSlackMs: 30,
} as const;
