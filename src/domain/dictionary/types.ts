/**
 * English → Darija dictionary built from DODa (DICTIONARY_PLAN.md §3.2). Erasable TypeScript:
 * the build script (Node, type stripping) imports this module too.
 */

export type DictPos = 'noun' | 'verb' | 'adj' | 'adv' | 'prep' | 'pron' | 'other';

export interface DictEntry {
  /** Gloss as in DODa ("go out"). */
  en: string;
  /** DODa spellings, display order (§3.4); [0] is the default. */
  latin: string[];
  /** darija_ar */
  ar: string;
  pos: DictPos;
  /** DODa semantic category file name ("animals"), for the label. */
  theme?: string;
  /** Verbs only: the muḍāriʿ, e.g. "yakol" (§3.3). */
  mudari?: string;
}

export interface DictionaryFile {
  v: 1;
  /** DODa commit SHA. */
  doda: string;
  entries: DictEntry[];
  /** Normalised English key → indexes into entries, best first. */
  index: Record<string, number[]>;
}
