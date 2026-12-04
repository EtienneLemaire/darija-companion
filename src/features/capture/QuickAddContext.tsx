import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import type { ItemType } from '../../domain/types';
import { BottomSheet, Button, ItemRow, ListGroup } from '../../ui';
import { QuickAddSheet } from './QuickAddSheet';
import { draftHasContent, readDraft, type Draft, type DraftPrefill } from './draft';
import s from './QuickAddSheet.module.css';

export interface QuickAddOptions {
  /**
   * Preset type. Without it the sheet opens as Mot, with a Mot / Verbe / Phrase control, and switches
   * to Phrase by itself while the learner hasn't touched the control (SIMPLIFICATION_PLAN.md §3.1).
   */
  type?: ItemType;
  /** Save once and close (dictionary "Ajouter", adding one form). Default: save and stay for the next one. */
  closeOnSave?: boolean;
  /** Lesson preselected in the chip (null = no lesson). */
  lessonId?: string | null;
  /**
   * Fields filled in by the dictionary (DICTIONARY_PLAN.md §5.1). The sheet opens with French
   * focused and the details open. An unsaved draft is never dropped without asking.
   */
  prefill?: DraftPrefill;
}

interface QuickAddApi {
  open: (opts?: QuickAddOptions) => void;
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
  const [confirm, setConfirm] = useState<{ opts: QuickAddOptions; draft: Draft } | null>(null);

  const start = useCallback((opts: QuickAddOptions) => {
    setState((s) => ({ opts, session: (s?.session ?? 0) + 1 }));
  }, []);

  const open = useCallback(
    (opts: QuickAddOptions = {}) => {
      const saved = opts.prefill ? readDraft() : null;
      if (saved && draftHasContent(saved) && !samePrefill(saved, opts.prefill!)) setConfirm({ opts, draft: saved });
      else start(opts);
    },
    [start],
  );
  const api = useMemo(() => ({ open }), [open]);

  return (
    <QuickAddContext.Provider value={api}>
      {children}
      {state && (
        <QuickAddSheet
          key={state.session}
          initialType={state.opts.type}
          closeOnSave={!!state.opts.closeOnSave}
          initialLessonId={state.opts.lessonId ?? null}
          prefill={state.opts.prefill}
          onClose={() => setState(null)}
        />
      )}
      {confirm && (
        <ReplaceDraftSheet
          draft={confirm.draft}
          replacement={confirm.opts.prefill!.darijaLatin}
          onKeep={() => setConfirm(null)}
          onReplace={() => {
            setConfirm(null);
            start(confirm.opts);
          }}
        />
      )}
    </QuickAddContext.Provider>
  );
}

/** The saved draft is this very prefill, untouched: nothing would be lost. */
function samePrefill(d: Draft, p: DraftPrefill): boolean {
  return (
    d.darijaOrigin === p.darijaOrigin &&
    d.darijaLatin === p.darijaLatin &&
    !d.french.trim() &&
    d.darijaArabic === (p.darijaArabic ?? '')
  );
}

function ReplaceDraftSheet({
  draft,
  replacement,
  onKeep,
  onReplace,
}: {
  draft: Draft;
  replacement: string;
  onKeep: () => void;
  onReplace: () => void;
}) {
  return (
    <BottomSheet
      open
      auto
      title="Remplacer le brouillon en cours ?"
      closeLabel="Annuler"
      onClose={onKeep}
      footer={
        <>
          <Button size="lg" block onClick={onKeep}>
            Garder mon brouillon
          </Button>
          <Button variant="secondary" block onClick={onReplace}>
            Remplacer par « {replacement} »
          </Button>
        </>
      }
    >
      <p className={s.replaceText}>
        Tu n’as pas encore enregistré ce brouillon. Si tu le remplaces par « {replacement} », il sera perdu.
      </p>
      <ListGroup>
        <ItemRow
          title={draft.darijaLatin.trim() || draft.french.trim() || 'Brouillon'}
          subtitle={[draft.darijaLatin.trim() ? draft.french.trim() : '', 'brouillon non enregistré']
            .filter(Boolean)
            .join(' · ')}
        />
      </ListGroup>
    </BottomSheet>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const useQuickAdd = () => useContext(QuickAddContext);
