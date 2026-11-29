/// <reference lib="webworker" />
import { createAnalysisCore, type AnalysisRequest } from './analysisCore';

/** Worker entry (PRONUNCIATION_PLAN.md §5): bundled by Vite, keeps the analysis off the UI thread. */
const core = createAnalysisCore();

self.onmessage = (e: MessageEvent<{ id: number; req: AnalysisRequest }>) => {
  const { id, req } = e.data;
  try {
    self.postMessage({ id, ok: true, res: core.handle(req) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
