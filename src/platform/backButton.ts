import { useEffect, useRef } from 'react';

/**
 * Android back button: overlays (sheets, dialogs) register a handler while open; the most
 * recent one wins. With no overlay open, the router goes back, and Home exits the app.
 */
type Handler = () => void;
const stack: Handler[] = [];

export function pushBackHandler(handler: Handler): () => void {
  stack.push(handler);
  return () => {
    const i = stack.lastIndexOf(handler);
    if (i >= 0) stack.splice(i, 1);
  };
}

/** Run the top overlay handler. Returns false when there is none. */
export function handleOverlayBack(): boolean {
  const top = stack[stack.length - 1];
  if (!top) return false;
  top();
  return true;
}

export function useBackHandler(active: boolean, handler: Handler): void {
  const ref = useRef(handler);
  ref.current = handler;
  useEffect(() => {
    if (!active) return;
    return pushBackHandler(() => ref.current());
  }, [active]);
}
