import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import {
  audioRepo,
  backupRepo,
  cardsRepo,
  categoriesRepo,
  itemsRepo,
  lessonsRepo,
  settingsRepo,
  toAskRepo,
  type LibraryFilters,
  type SearchFilters,
} from '../data';
import { startOfWeek } from '../domain/dates';
import type { DarijaNumber } from '../domain/numbers';

// Live (auto-refreshing) wrappers around the repositories. `undefined` = still loading.

export const useLessonSummaries = () => useLiveQuery(() => lessonsRepo.summaries(), []);

export const useLessonSummary = (id: string | undefined) =>
  useLiveQuery(() => (id ? lessonsRepo.summary(id) : undefined), [id]);

export const useLessons = () => useLiveQuery(() => lessonsRepo.list(), []);

export const useLesson = (id: string | undefined) =>
  useLiveQuery(() => (id ? lessonsRepo.get(id) : undefined), [id]);

export const useLessonItems = (id: string | undefined) =>
  useLiveQuery(() => (id ? lessonsRepo.itemsOf(id) : []), [id]);

export const useNextLessonNumber = () => useLiveQuery(() => lessonsRepo.nextNumber(), []);

export const useTopics = () => useLiveQuery(() => categoriesRepo.topics(), []);
export const useSituations = () => useLiveQuery(() => categoriesRepo.situations(), []);
export const useCategories = () => useLiveQuery(() => categoriesRepo.all(), []);
export const useCategory = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await categoriesRepo.get(id)) ?? null) : null), [id]);

export const useItemCounts = () => useLiveQuery(() => itemsRepo.counts(), []);

export const useItemDetail = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await itemsRepo.detail(id)) ?? null) : null), [id]);

export const useSearch = (query: string, filters: SearchFilters = {}) =>
  useLiveQuery(
    () => itemsRepo.search(query, filters),

    [query, JSON.stringify(filters)],
  );

export const useLibrary = (query: string, filters: LibraryFilters) =>
  useLiveQuery(
    () => itemsRepo.library(query, filters),

    [query, JSON.stringify(filters)],
  );

/** Due / new counts for today's session (Home hero, sidebar). */
export const useCardCounts = () => useLiveQuery(() => cardsRepo.todayCounts(), []);

export const useItemCards = (itemId: string | undefined) =>
  useLiveQuery(async () => {
    if (!itemId) return undefined;
    const [cards, status, reviews] = await Promise.all([
      cardsRepo.of(itemId),
      cardsRepo.statusOf(itemId),
      cardsRepo.reviewCount(itemId),
    ]);
    return { cards, status, reviews };
  }, [itemId]);

/** Verbs' inaccompli at `howa`, for `kteb / ykteb` headwords (see domain/verbs). */
export const useMudari = (verbIds: string[]) =>
  useLiveQuery(() => itemsRepo.mudariOf(verbIds), [verbIds.join(',')]);

export const useStatusMap = (ids: string[]) => useLiveQuery(() => cardsRepo.statusMap(ids), [ids.join(',')]);

export const useWeekReviewDays = () => useLiveQuery(() => cardsRepo.reviewDaysOfWeek(startOfWeek()), []);

/** The item's recording; null = none. */
export const useItemAudio = (itemId: string | undefined) =>
  useLiveQuery(async () => (itemId ? ((await audioRepo.forItem(itemId)) ?? null) : null), [itemId]);

/**
 * The recording of `itemId`, or undefined while it loads. Unlike `useItemAudio`, a result left over
 * from the previous id (useLiveQuery keeps it while the new query runs) is never returned: a
 * screen that acts on "no recording" must not act on another item's answer.
 */
export function useItemAudioFor(itemId: string | undefined) {
  const res = useLiveQuery(
    async () => (itemId ? { itemId, clip: (await audioRepo.forItem(itemId)) ?? null } : undefined),
    [itemId],
  );
  return res && res.itemId === itemId ? res.clip : undefined;
}

/** Ids of the items that have a recording (library icon). Never loads the audio. */
export const useItemIdsWithAudio = () => useLiveQuery(() => audioRepo.itemIdsWithAudio(), []);

/** Items with a recording, for the pronunciation game (no audio bytes). */
export const usePronunciationPool = () => useLiveQuery(() => audioRepo.practicePool(), []);

/** Total size of the recordings (export checkbox label). */
export const useAudioTotalBytes = () => useLiveQuery(() => audioRepo.totalBytes(), []);

export const useSettings = () => useLiveQuery(() => settingsRepo.get(), []);

export const useOpenQuestions = () => useLiveQuery(() => toAskRepo.open(), []);
export const useAllQuestions = () => useLiveQuery(() => toAskRepo.all(), []);

export const useBackupReminder = () => useLiveQuery(() => backupRepo.needsReminder(), []);
export const useLastBackupAt = () => useLiveQuery(() => backupRepo.lastBackupAt(), []);

/** True when the viewport matches (e.g. the desktop library from 900px). */
export function useMediaQuery(query: string): boolean {
  const get = () => typeof window !== 'undefined' && !!window.matchMedia?.(query).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    const mql = window.matchMedia?.(query);
    if (!mql) return;
    const on = () => setMatches(mql.matches);
    on();
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, [query]);
  return matches;
}

export const useSituation = (categoryId: string | undefined) =>
  useLiveQuery(() => (categoryId ? itemsRepo.situation(categoryId) : undefined), [categoryId]);

/** Situations with their item counts (practice hub). */
export const useSituationSummaries = () =>
  useLiveQuery(async () => {
    const situations = await categoriesRepo.situations();
    return Promise.all(
      situations.map(async (c) => ({ category: c, count: await categoriesRepo.itemCount(c.id) })),
    );
  }, []);

export const useTemplateExamples = (templateId: string | undefined, itemId: string | undefined) =>
  useLiveQuery(
    async () => (templateId ? itemsRepo.templateExamples(templateId, itemId) : []),
    [templateId, itemId],
  );

export const useKnownWords = () => useLiveQuery(() => itemsRepo.knownWords(), []);

/** Notebook items containing a letter (alphabet sheet). Pass `undefined` while the sheet is closed. */
export const useLetterExamples = (char: string | undefined) =>
  useLiveQuery(() => (char ? itemsRepo.withArabicLetter(char) : []), [char]);

/** Notebook items containing a number (numbers sheet). Pass `undefined` while the sheet is closed. */
export const useNumberExamples = (number: DarijaNumber | undefined) =>
  useLiveQuery(() => (number ? itemsRepo.withNumber(number) : []), [number]);
