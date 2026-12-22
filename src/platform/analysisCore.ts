import {
  compareTakes,
  keptBounds,
  prepareTake,
  soundRuns,
  speechBounds,
  T,
  type CompareResult,
  type Seg,
  type Take,
} from '../domain/audio/analysis';
import type { Embed } from './voiceModel';

/**
 * The analysis behind the worker (PRONUNCIATION_PLAN.md §12), also run in-thread when a worker can't
 * start. Teacher takes are kept per clip for the session.
 */
export interface TeacherInfo {
  usable: boolean;
  /** Speech in the teacher's clip, ms (0 when unusable). */
  spanMs: number;
  /** Where it starts in the clip as played, ms (for the playhead). */
  spanStartMs: number;
  /** Bursts of sound as fractions of the speech (listening strip). */
  runs: Seg[];
}

export type AnalysisRequest =
  | { type: 'ready' }
  | { type: 'teacher'; key: string; samples: Float32Array }
  | { type: 'compare'; key: string; samples: Float32Array; kind: 'word' | 'sentence' };

export type AnalysisResponse = TeacherInfo | (CompareResult & { elapsedMs: number }) | null;

const toMs = (samples: number) => (samples / T.sampleRate) * 1000;

/** Imported on demand: without the model, clips can still be prepared and listened to. */
const bundledModel = () => import('./voiceModel').then((m) => m.voiceModel());

export function createAnalysisCore(loadModel: () => Promise<Embed> = bundledModel) {
  const teachers = new Map<string, Promise<Take | null>>();

  const read = async (samples: Float32Array): Promise<Take | null> => {
    const speech = speechBounds(samples);
    const kept = keptBounds(samples);
    const prepared = prepareTake(samples);
    if (!speech || !kept || !prepared) return null;
    const embed = await loadModel();
    return {
      voice: await embed(prepared),
      speechMs: toMs(speech.end - speech.start),
      speechStartMs: toMs(speech.start),
      voiceStartMs: toMs(kept.start),
    };
  };

  return {
    async handle(req: AnalysisRequest): Promise<AnalysisResponse> {
      if (req.type === 'ready') {
        await loadModel();
        return null;
      }
      if (req.type === 'teacher') {
        const speech = speechBounds(req.samples);
        if (!speech) return { usable: false, spanMs: 0, spanStartMs: 0, runs: [] };
        // Not awaited: the clip is read while it plays.
        const take = read(req.samples);
        take.catch(() => undefined);
        teachers.set(req.key, take);
        return {
          usable: true,
          spanMs: toMs(speech.end - speech.start),
          spanStartMs: toMs(speech.start),
          runs: soundRuns(req.samples, speech),
        };
      }
      const t0 = performance.now();
      const [teacher, learner] = await Promise.all([teachers.get(req.key), read(req.samples)]);
      const result: CompareResult = !learner
        ? { ok: false, reason: 'silent' }
        : !teacher
          ? { ok: false, reason: 'failed' }
          : compareTakes(teacher, learner, req.kind);
      return { ...result, elapsedMs: Math.round(performance.now() - t0) };
    },
  };
}
