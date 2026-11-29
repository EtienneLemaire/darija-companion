import { findSpeechBounds } from '../bounds';
import { finalise } from '../process';
import { T } from './thresholds';

export { analyseTake, compareTakes, teacherUsable, matchNuclei } from './compare';
export type { CompareResult, Finding, Position, Seg, Strips, TakeAnalysis } from './compare';
export {
  CHECK_LEVEL,
  hasBlockingCheck,
  MIC_PROCESSING,
  T,
  type CheckLevel,
  type CheckName,
} from './thresholds';

/**
 * Same trim + normalisation for both takes (PRONUNCIATION_PLAN.md §4.1): speech bounds with their
 * padding, peak-normalised. `null` when nothing is above the threshold.
 */
export function prepareTake(samples: Float32Array, sampleRate = T.sampleRate): Float32Array | null {
  const bounds = findSpeechBounds(samples, sampleRate);
  return bounds ? finalise(samples, bounds, sampleRate) : null;
}
