import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { useBlocker, useLocation, useNavigate } from 'react-router-dom';

/**
 * The only way screens leave themselves. Rule: a "back" / "close" / "after save" never *pushes* the
 * parent screen (Back would then return into the screen just left) and never *replaces* the current
 * entry with the previous screen (Back would then show that screen twice). It goes back in history
 * when the previous entry is the right place, and only otherwise replaces the current entry.
 *
 * react-router keeps its position in `history.state.idx`; this module remembers the path shown at
 * each position, so "is the previous entry the parent?" can be answered.
 */

const paths = new Map<number, string>();

/** Position of the current entry in this tab's history (0 = first page the app opened on). */
export const historyIndex = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0;

const pathOnly = (url: string) => url.split(/[?#]/)[0];

/** Mounted once, inside the router: records the path shown at each history position. */
export function useTrackHistory(): void {
  const { pathname, search } = useLocation();
  useLayoutEffect(() => {
    paths.set(historyIndex(), pathname + search);
  }, [pathname, search]);
}

/** Path shown `steps` entries back, if known (unknown after a reload). */
export const previousPath = (steps = 1): string | undefined => {
  const idx = historyIndex() - steps;
  return idx >= 0 ? paths.get(idx) : undefined;
};

export interface Leave {
  /** Back to wherever we came from; `fallback` (replacing this entry) when the app was opened here. */
  back: (fallback: string) => void;
  /**
   * Up to `to`: back in history when the previous entry is `to` (same path; with `exact`, same
   * query too), otherwise replace this entry with `to`.
   */
  up: (to: string, opts?: { exact?: boolean }) => void;
  /**
   * After deleting something: back past every entry that showed it (`gone(path)`), to the screen
   * before; `fallback` when there is none.
   */
  afterDelete: (gone: (path: string) => boolean, fallback: string) => void;
}

export function useLeave(): Leave {
  const navigate = useNavigate();
  const back = useCallback(
    (fallback: string) => {
      if (historyIndex() > 0) navigate(-1);
      else navigate(fallback, { replace: true });
    },
    [navigate],
  );
  const up = useCallback(
    (to: string, opts: { exact?: boolean } = {}) => {
      const prev = previousPath();
      const same = prev !== undefined && (opts.exact ? prev === to : pathOnly(prev) === pathOnly(to));
      if (same) navigate(-1);
      else navigate(to, { replace: true });
    },
    [navigate],
  );
  const afterDelete = useCallback(
    (gone: (path: string) => boolean, fallback: string) => {
      let steps = 1;
      for (;;) {
        const p = previousPath(steps);
        if (p === undefined || !gone(pathOnly(p))) break;
        steps++;
      }
      if (historyIndex() - steps >= 0) navigate(-steps);
      else navigate(fallback, { replace: true });
    },
    [navigate],
  );
  return { back, up, afterDelete };
}

/** `prefix` itself or anything under it (`/element/x`, `/element/x/modifier`). */
export const under = (prefix: string) => (path: string) => path === prefix || path.startsWith(`${prefix}/`);

/**
 * Unsaved changes: any navigation to another screen (links, tabs, browser / Android back, swipe)
 * asks first. Returns `allowLeave()`, to call just before leaving on purpose (after saving, after a
 * delete that was already confirmed).
 */
export function useUnsavedChangesGuard(dirty: boolean, message: string): () => void {
  const allowed = useRef(false);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      dirty && !allowed.current && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (blocker.state !== 'blocked') return;
    if (window.confirm(message)) blocker.proceed();
    else blocker.reset();
  }, [blocker, message]);
  return useCallback(() => {
    allowed.current = true;
  }, []);
}
