import type { CompareResult } from '../domain/audio/analysis';
import type { AnalysisRequest, AnalysisResponse, TeacherInfo } from './analysisCore';

/**
 * Pronunciation analysis client (PRONUNCIATION_PLAN.md §5, §12). Decoding stays on the main thread
 * (OfflineAudioContext); the samples are transferred to a Web Worker that runs the analysis. If no
 * worker can start, the same code runs in-thread.
 */
export interface AnalysisClient {
  /** Resolves once the speech model is loaded; rejects when this device can't run it. */
  ready(): Promise<void>;
  teacher(key: string, samples: Float32Array): Promise<TeacherInfo>;
  compare(
    key: string,
    samples: Float32Array,
    kind: 'word' | 'sentence',
  ): Promise<CompareResult & { elapsedMs: number }>;
  dispose(): void;
}

export type { TeacherInfo };

export function createAnalysisClient(): AnalysisClient {
  let worker: Worker | null = null;
  try {
    worker = new Worker(new URL('./analysisWorker.ts', import.meta.url), { type: 'module' });
  } catch {
    worker = null;
  }
  let seq = 0;
  const pending = new Map<number, { resolve: (v: AnalysisResponse) => void; reject: (e: Error) => void }>();
  let local: Promise<{ handle(req: AnalysisRequest): Promise<AnalysisResponse> }> | null = null;
  const inThread = () => (local ??= import('./analysisCore').then((m) => m.createAnalysisCore()));

  const failAll = () => {
    worker?.terminate();
    worker = null;
    const err = new Error('worker');
    pending.forEach((p) => p.reject(err));
    pending.clear();
  };
  if (worker) {
    worker.onmessage = (
      e: MessageEvent<{ id: number; ok: boolean; res?: AnalysisResponse; error?: string }>,
    ) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.res ?? null);
      else p.reject(new Error(e.data.error));
    };
    worker.onerror = failAll;
  }

  /** Samples are transferred, not copied: a request lost with a crashed worker just fails. */
  const send = (req: AnalysisRequest): Promise<AnalysisResponse> => {
    const w = worker;
    if (!w) return inThread().then((core) => core.handle(req));
    return new Promise<AnalysisResponse>((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      w.postMessage({ id, req }, 'samples' in req ? [req.samples.buffer as ArrayBuffer] : []);
    });
  };

  return {
    async ready() {
      await send({ type: 'ready' });
    },
    async teacher(key, samples) {
      return (await send({ type: 'teacher', key, samples })) as TeacherInfo;
    },
    async compare(key, samples, kind) {
      return (await send({ type: 'compare', key, samples, kind })) as CompareResult & {
        elapsedMs: number;
      };
    },
    dispose() {
      failAll();
    },
  };
}
