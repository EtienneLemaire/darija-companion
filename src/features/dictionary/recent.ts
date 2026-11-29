import { normalizeEnglish } from '../../domain/dictionary/normalize';

/**
 * The last dictionary searches (DICTIONARY_PLAN.md §2), in localStorage like the other
 * device-local state. `label` is the Darija found, shown next to the English.
 */
export interface RecentSearch {
  q: string;
  label?: string;
}

const KEY = 'darija.dictionaryRecent';
const MAX = 5;

export function readRecent(): RecentSearch[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown;
    return Array.isArray(raw)
      ? raw.filter((r): r is RecentSearch => !!r && typeof (r as RecentSearch).q === 'string').slice(0, MAX)
      : [];
  } catch {
    return [];
  }
}

function write(list: RecentSearch[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX)));
  } catch {
    /* best effort */
  }
}

/**
 * Put a search first. `replacing`: a shorter query typed on the way to this one (`beau` before
 * `beautiful`) is dropped, so half-typed words don't fill the list.
 */
export function addRecent(entry: RecentSearch, replacing?: string): RecentSearch[] {
  const key = normalizeEnglish(entry.q);
  if (!key) return readRecent();
  const prev = replacing ? normalizeEnglish(replacing) : '';
  const list = [
    { q: entry.q.trim(), label: entry.label },
    ...readRecent().filter((r) => {
      const k = normalizeEnglish(r.q);
      return k !== key && !(prev && k === prev && key.startsWith(prev));
    }),
  ];
  write(list);
  return list.slice(0, MAX);
}

export function clearRecent(): void {
  write([]);
}
