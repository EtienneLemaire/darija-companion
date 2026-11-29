import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ItemType } from '../../domain/types';
import { QuickAddSheet } from './QuickAddSheet';
import { draftHasContent, readDraft } from './draft';

export interface QuickAddOptions {
  type: ItemType;
  /** Lesson preselected in the chip (null = no lesson). */
  lessonId?: string | null;
}

interface QuickAddApi {
  open: (opts: QuickAddOptions) => void;
}

const QuickAddContext = createContext<QuickAddApi>({ open: () => {} });

/** Hosts the single quick-add sheet. Reopens an unfinished draft after the app was killed in background. */
export function QuickAddProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<{ opts: QuickAddOptions; session: number } | null>(() => {
    const draft = readDraft();
    return draft?.open && draftHasContent(draft)
      ? { opts: { type: draft.type, lessonId: draft.lessonId }, session: 0 }
      : null;
  });

  const open = useCallback((opts: QuickAddOptions) => {
    setState((s) => ({ opts, session: (s?.session ?? 0) + 1 }));
  }, []);
  const api = useMemo(() => ({ open }), [open]);

  return (
    <QuickAddContext.Provider value={api}>
      {children}
      {state && (
        <QuickAddSheet
          key={state.session}
          initialType={state.opts.type}
          initialLessonId={state.opts.lessonId ?? null}
          onClose={() => setState(null)}
        />
      )}
    </QuickAddContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useQuickAdd = () => useContext(QuickAddContext);
