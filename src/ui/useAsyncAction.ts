import { useCallback, useRef, useState } from 'react';
import { useToast } from './Toast';

/**
 * A button that saves: `run(fn)` ignores taps while `fn` is still running (no double lesson on a
 * double tap) and turns a failure into a toast instead of an unhandled rejection. Disable the
 * button with `busy`.
 */
export function useAsyncAction(): { busy: boolean; run: (fn: () => Promise<void>) => Promise<void> } {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const run = useCallback(
    async (fn: () => Promise<void>) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      try {
        await fn();
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Erreur à l’enregistrement');
      } finally {
        running.current = false;
        setBusy(false);
      }
    },
    [toast],
  );
  return { busy, run };
}
