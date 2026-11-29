import {
  analyseTake,
  compareTakes,
  prepareTake,
  T,
  teacherUsable,
  type CompareResult,
  type Seg,
  type TakeAnalysis,
} from '../domain/audio/analysis';
import { findSpeechBounds } from '../domain/audio/bounds';
import { finalise } from '../domain/audio/process';
import { spellingHints } from '../domain/pronunciation/spelling';

/**
 * The analysis steps behind the worker (PRONUNCIATION_PLAN.md §4.1), also run in-thread when a
 * worker can't start. Teacher analyses are cached per clip for the session.
 */

export interface TeacherInfo {
  usable: boolean;
  /** Speech span of the teacher clip, ms (0 when unusable). */
  spanMs: number;
  /** Where the speech starts in the clip as played, ms (for the playhead). */
  spanStartMs: number;
  /** Syllable nuclei as fractions of the speech span (listening strip). */
  nuclei: Seg[];
}

export type AnalysisRequest =
  | { type: 'teacher'; key: string; samples: Float32Array }
  | { type: 'compare'; key: string; samples: Float32Array; latin: string; kind: 'word' | 'sentence' }
  | { type: 'forget' };

export type AnalysisResponse = TeacherInfo | (CompareResult & { elapsedMs: number }) | null;

export function createAnalysisCore() {
  const teachers = new Map<string, TakeAnalysis | null>();
  return {
    handle(req: AnalysisRequest): AnalysisResponse {
      if (req.type === 'forget') {
        teachers.clear();
        return null;
      }
      if (req.type === 'teacher') {
        // = prepareTake, keeping the trim offset to place the playhead on the clip as played.
        const bounds = findSpeechBounds(req.samples, T.sampleRate);
        const a = bounds ? analyseTake(finalise(req.samples, bounds, T.sampleRate)) : null;
        teachers.set(req.key, a);
        if (!a || !bounds) return { usable: false, spanMs: 0, spanStartMs: 0, nuclei: [] };
        const hop = a.features.hopMs;
        const len = Math.max(1, a.span.end - a.span.start);
        return {
          usable: teacherUsable(a),
          spanMs: len * hop,
          spanStartMs: (bounds.start / T.sampleRate) * 1000 + a.span.start * hop,
          nuclei: a.nuclei.map((n) => ({
            from: (n.start - a.span.start) / len,
            to: (n.end - a.span.start) / len,
          })),
        };
      }
      const t0 = performance.now();
      const teacher = teachers.get(req.key);
      if (!teacher) return { ok: false, reason: 'align', elapsedMs: 0 };
      const prepared = prepareTake(req.samples);
      const learner = prepared ? analyseTake(prepared) : null;
      const result = compareTakes(teacher, learner, spellingHints(req.latin), { kind: req.kind });
      return { ...result, elapsedMs: Math.round(performance.now() - t0) };
    },
  };
}
