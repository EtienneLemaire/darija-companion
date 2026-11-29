import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { itemsRepo, loadLexicon } from '../data';
import { buildNotebookIndex } from '../domain/translit/notebook';
import { suggestArabic } from '../domain/translit/suggest';
import type { ArabicSuggestion, Lexicon, SuggestSources } from '../domain/translit/types';
import { useSettings } from './data';

/**
 * Suggestion sources (ARABIC_TRANSLITERATION_PLAN.md §4.3): the user's notebook pairs (live:
 * recomputed when items change) and the DODa lexicon (lazy chunk, loaded on first use).
 * `null` while the setting "Suggérer l'écriture arabe" is off or settings are loading.
 */
export function useArabicSources(active = true): SuggestSources | null {
  const settings = useSettings();
  const enabled = active && !!settings?.suggestArabic;
  const [lexicon, setLexicon] = useState<Lexicon | null>(null);
  const pairs = useLiveQuery(() => (enabled ? itemsRepo.arabicPairs() : []), [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void loadLexicon().then((lex) => {
      if (!cancelled) setLexicon(lex);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const notebook = useMemo(() => (pairs ? buildNotebookIndex(pairs) : null), [pairs]);
  return useMemo(() => (enabled ? { lexicon, notebook } : null), [enabled, lexicon, notebook]);
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * The suggestion for a Latin text, computed after 300 ms without typing. `null` when there is
 * nothing to suggest, suggestions are off, or the Latin is empty.
 */
export function useArabicSuggestion(latin: string, sources: SuggestSources | null): ArabicSuggestion | null {
  const settled = useDebounced(latin, 300);
  return useMemo(() => {
    if (!sources || !settled.trim() || settled !== latin) return null;
    return suggestArabic(settled, sources);
  }, [settled, latin, sources]);
}
