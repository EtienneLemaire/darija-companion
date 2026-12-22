import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useState } from 'react';
import {
  audioRepo,
  backupRepo,
  starterRepo,
  cardsRepo,
  categoriesRepo,
  itemsRepo,
  lessonsRepo,
  notesRepo,
  settingsRepo,
  toAskRepo,
  type LibraryFilters,
  type SearchFilters,
} from '../data';
import { todayIso } from '../domain/dates';
import { currentLesson, daysBetween, effectiveLessonWeekday, nextLessonDate } from '../domain/lessonDay';
import type { DarijaNumber } from '../domain/numbers';

// Live (auto-refreshing) wrappers around the repositories. `undefined` = still loading.

export const useLessonSummaries = () => useLiveQuery(() => lessonsRepo.summaries(), []);

export const useLessonSummary = (id: string | undefined) =>
  useLiveQuery(() => (id ? lessonsRepo.summary(id) : undefined), [id]);

export const useLessons = () => useLiveQuery(() => lessonsRepo.list(), []);

/** `undefined` while loading, `null` when there is no such lesson. */
export const useLesson = (id: string | undefined) =>
  useLiveQuery(async () => (id ? ((await lessonsRepo.get(id)) ?? null) : null), [id]);

export const useLessonItems = (id: string | undefined) =>
  useLiveQuery(() => (id ? lessonsRepo.itemsOf(id) : []), [id]);

export const useLessonNotes = (id: string | undefined) =>
  useLiveQuery(() => (id ? notesRepo.forLesson(id) : []), [id]);

export const useNotePhoto = (noteId: string | undefined) =>
  useLiveQuery(async () => (noteId ? ((await notesRepo.photo(noteId)) ?? null) : null), [noteId]);

/** Notebook items for Darija written in notes, keyed by the text as written (live: adding one updates the notes). */
export const useNoteTermMatches = (terms: string[]) => {
  // Terms never contain a line break (noteText.ts), so it is a safe separator.
  const key = [...new Set(terms)].sort().join('\n');
  return useLiveQuery(() => notesRepo.matchTerms(key ? key.split('\n') : []), [key]);
};

export const useMemoEntries = () => useLiveQuery(() => notesRepo.memo(), []);

/** Lesson notes matching a search (the library's "Notes de cours" group). */
export const useNoteSearch = (query: string, limit = 3) =>
  useLiveQuery(() => notesRepo.search(query, limit), [query, limit]);

/** Every lesson date (lesson weekday inference). */
export const useLessonDates = () => useLiveQuery(() => lessonsRepo.dates(), []);

export const useNextLessonNumber = () => useLiveQuery(() => lessonsRepo.nextNumber(), []);

export const useTopics = () => useLiveQuery(() => categoriesRepo.topics(), []);
export const useSituations = () => useLiveQuery(() => categoriesRepo.situations(), []);
export const useCategories = () => useLiveQuery(() => categoriesRepo.all(), []);
/** Item count per theme / situation (the theme manager). */
export const useCategoryCounts = () =>
  useLiveQuery(async () => {
    const all = await categoriesRepo.all();
    return new Map(
      await Promise.all(all.map(async (c) => [c.id, await categoriesRepo.itemCount(c.id)] as const)),
    );
  }, []);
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

/** Verbs with their saved forms (Pratiquer › Conjugaison). */
export const useConjugationPool = () => useLiveQuery(() => itemsRepo.conjugationPool(), []);

export const useStatusMap = (ids: string[]) => useLiveQuery(() => cardsRepo.statusMap(ids), [ids.join(',')]);

/** The clip to listen to (the item's recording, else the starter set's voice); null = none. */
export const useItemAudio = (itemId: string | undefined) =>
  useLiveQuery(async () => (itemId ? ((await audioRepo.toPlay(itemId)) ?? null) : null), [itemId]);

/** The item's own recording only, for the form that edits it; null = none. */
export const useOwnRecording = (itemId: string | undefined) =>
  useLiveQuery(async () => (itemId ? ((await audioRepo.forItem(itemId)) ?? null) : null), [itemId]);

/**
 * The clip to listen to for `itemId`, or undefined while it loads. Unlike `useItemAudio`, a result left over
 * from the previous id (useLiveQuery keeps it while the new query runs) is never returned: a
 * screen that acts on "no recording" must not act on another item's answer.
 */
export function useItemAudioFor(itemId: string | undefined) {
  const res = useLiveQuery(
    async () => (itemId ? { itemId, clip: (await audioRepo.toPlay(itemId)) ?? null } : undefined),
    [itemId],
  );
  return res && res.itemId === itemId ? res.clip : undefined;
}

/** Ids of the items that can be listened to (library icon). Never loads the audio. */
export const useItemIdsWithAudio = () => useLiveQuery(() => audioRepo.itemIdsWithAudio(), []);

/** Items that can be listened to, for the pronunciation game (no audio bytes). */
export const usePronunciationPool = () => useLiveQuery(() => audioRepo.practicePool(), []);

/** Total size of the recordings (export checkbox label). */
export const useAudioTotalBytes = () => useLiveQuery(() => audioRepo.totalBytes(), []);

export const useSettings = () => useLiveQuery(() => settingsRepo.get(), []);

export const useOpenQuestions = () => useLiveQuery(() => toAskRepo.open(), []);

/** Items that already have an open question ("Noté" on the review summary). */
export const useOpenQuestionItemIds = () => useLiveQuery(() => toAskRepo.openItemIds(), []);

/** Cards missed this week ("Revoir mes erreurs"). */
export const useMistakeCount = () => useLiveQuery(() => cardsRepo.countMistakes(), []);

/** Tomorrow's load (Fin de séance › Demain). */
export const useForecast = () => useLiveQuery(() => cardsRepo.forecast(), []);

export interface NextLesson {
  /** 0 = dimanche … 6 = samedi; null when unknown (no setting, no clear pattern). */
  weekday: number | null;
  /** Midnight of the next lesson day, when the weekday is known. */
  date?: Date;
  daysLeft?: number;
}

/** Next lesson from the setting or the lesson dates (REVIEW_V2_PLAN.md §6.1). */
export const useNextLesson = () =>
  useLiveQuery(async (): Promise<NextLesson> => {
    const [settings, dates] = await Promise.all([settingsRepo.get(), lessonsRepo.dates()]);
    const weekday = effectiveLessonWeekday(settings, dates);
    if (weekday === null) return { weekday };
    const today = new Date();
    const date = nextLessonDate(weekday, today, dates);
    return { weekday, date, daysLeft: daysBetween(today, date) };
  }, []);

/**
 * The lesson new items are filed into by default (Home, Dictionnaire), and the one "En cours" badge:
 * inferred from the dates (SIMPLIFICATION_PLAN.md §3.2). `null` when there is none.
 */
export const useCurrentLesson = () =>
  useLiveQuery(async () => {
    const [settings, lessons] = await Promise.all([settingsRepo.get(), lessonsRepo.list()]);
    const weekday = effectiveLessonWeekday(
      settings,
      lessons.map((l) => l.date),
    );
    return currentLesson(lessons, new Date(), weekday);
  }, []);

export interface RecentDay {
  date: Date;
  done: boolean;
  lesson: boolean;
  today: boolean;
}

/** The last 7 days, today last: reviewed or not, lesson or not (Fin de séance). No streak. */
export const useRecentDays = () =>
  useLiveQuery(async (): Promise<RecentDay[]> => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
    const [done, lessonDates] = await Promise.all([
      cardsRepo.reviewDays(from, 7),
      lessonsRepo.datesBetween(todayIso(from), todayIso(now)),
    ]);
    return done.map((d, i) => {
      const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + i);
      return { date, done: d, lesson: lessonDates.includes(todayIso(date)), today: i === 6 };
    });
  }, []);
export const useAllQuestions = () => useLiveQuery(() => toAskRepo.all(), []);

export const useBackupReminder = () => useLiveQuery(() => backupRepo.needsReminder(), []);
export const useLastBackupAt = () => useLiveQuery(() => backupRepo.lastBackupAt(), []);

/** Vocabulaire de départ added to the notebook; null = none. */
export const useStarterStatus = () => useLiveQuery(() => starterRepo.status(), []);

/** Nothing in the notebook and no Vocabulaire de départ: the welcome screen may be offered. */
export const useNotebookEmpty = () => useLiveQuery(() => starterRepo.notebookEmpty(), []);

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

/** Écriture: notebook words written only with these letters (learnt ones). */
export const useWritableWords = (letterIds: readonly string[]) =>
  useLiveQuery(() => itemsRepo.writableWith(letterIds), [letterIds.join(',')]);

/** Notebook items containing a number (numbers sheet). Pass `undefined` while the sheet is closed. */
export const useNumberExamples = (number: DarijaNumber | undefined) =>
  useLiveQuery(() => (number ? itemsRepo.withNumber(number) : []), [number]);
