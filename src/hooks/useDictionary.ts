import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useState } from 'react';
import { itemsRepo, loadDictionary } from '../data';
import { searchDictionary, type DictResult } from '../domain/dictionary/search';
import type { DictionaryFile } from '../domain/dictionary/types';
import type { Item } from '../domain/types';

export interface DictionaryHit extends DictResult {
  /** The notebook item that already has this word (DICTIONARY_PLAN.md §4.3). */
  item?: Item;
}

export interface DictionaryState {
  status: 'loading' | 'ready' | 'error';
  /** The query the results are for (the typed one, once settled). */
  query: string;
  results: DictionaryHit[];
  retry: () => void;
}

/** Candidates looked at before the notebook reorders them and the list is capped. */
const CANDIDATES = 60;

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/**
 * English → Darija look-up: loads the dictionary chunk on first use, searches after 150 ms
 * without typing, and marks the results the notebook already has (live).
 */
export function useDictionary(query: string): DictionaryState {
  const [dict, setDict] = useState<DictionaryFile | null | undefined>(undefined);
  const [attempt, setAttempt] = useState(0);
  const settled = useDebounced(query, 150);

  useEffect(() => {
    let cancelled = false;
    void loadDictionary().then((d) => {
      if (!cancelled) setDict(d);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const candidates = useMemo(
    () => (dict ? searchDictionary(dict, settled, { limit: CANDIDATES }) : []),
    [dict, settled],
  );
  const candidateKey = candidates.map((c) => c.index).join(',');
  const matched = useLiveQuery(
    async () => ({
      key: candidateKey,
      items: await itemsRepo.matchDarija(
        candidates.map((c) => ({ latin: c.entry.latin, arabic: c.entry.ar })),
      ),
    }),
    [candidateKey],
  );

  // A result computed for an earlier query is not used for this one.
  const matches = matched?.key === candidateKey ? matched.items : undefined;

  const results = useMemo(() => {
    if (!dict) return [];
    const byIndex = new Map<number, Item>();
    candidates.forEach((c, i) => {
      const item = matches?.[i];
      if (item) byIndex.set(c.index, item);
    });
    return searchDictionary(dict, settled, { isKnown: (i) => byIndex.has(i) }).map((r) => ({
      ...r,
      item: byIndex.get(r.index),
    }));
  }, [dict, settled, candidates, matches]);

  return {
    status: dict === undefined ? 'loading' : dict === null ? 'error' : 'ready',
    query: settled,
    results,
    retry: () => {
      setDict(undefined);
      setAttempt((n) => n + 1);
    },
  };
}
