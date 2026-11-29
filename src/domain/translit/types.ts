/** Latin → Arabic suggestion types (ARABIC_TRANSLITERATION_PLAN.md §3). */

export type CandidateSource = 'notebook' | 'doda' | 'rules';

export interface Candidate {
  arabic: string;
  source: CandidateSource;
  /** Higher is better. Only meaningful to order candidates of one word. */
  score: number;
}

/** The generated Darija Open Dataset lexicon (src/data/lexicon/darija-lexicon.json). */
export interface Lexicon {
  v: 1;
  /** DODa commit SHA the lexicon was built from. */
  doda: string;
  /** lookup key → Arabic candidates, best first (at most 3). */
  words: Record<string, string[]>;
}

/** The user's own (Latin, Arabic) pairs, indexed by lookup key. */
export interface NotebookIndex {
  /** word key → Arabic words, most frequent first. */
  words: Map<string, string[]>;
  /** whole-text key → full Arabic text (exact re-entry of a saved item or sentence). */
  texts: Map<string, string>;
}

export interface SuggestSources {
  lexicon?: Lexicon | null;
  notebook?: NotebookIndex | null;
}

/** One output position: a word (with its candidates) or converted punctuation. */
export interface WordSuggestion {
  /** The Latin text this position covers, as typed (e.g. `b l-7lib`). */
  latin: string;
  kind: 'word' | 'punct';
  /** Best first. Never empty for a word. */
  candidates: Candidate[];
}

export interface ArabicSuggestion {
  words: WordSuggestion[];
  /** The whole text from the first candidate of each word. */
  text: string;
  /** The whole text was found as-is in the notebook. */
  wholeFromNotebook: boolean;
  /** Every word came from the letter rules only (no notebook / DODa match). */
  estimated: boolean;
}
