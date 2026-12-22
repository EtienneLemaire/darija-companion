/// <reference lib="webworker" />
import { createAnalysisCore, type AnalysisRequest } from './analysisCore';

/** Worker entry: bundled by Vite, keeps the speech model off the UI thread. */
const core = createAnalysisCore();

self.onmessage = async (e: MessageEvent<{ id: number; req: AnalysisRequest }>) => {
  const { id, req } = e.data;
  try {
    self.postMessage({ id, ok: true, res: await core.handle(req) });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err instanceof Error ? err.message : String(err) });
  }
};
