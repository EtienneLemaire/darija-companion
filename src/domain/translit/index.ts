export { lookupKey, normalizeArabic, hasArabicLetter } from './key.ts';
export { rulesTransliterate } from './rules.ts';
export { tokenize, groupWords, splitArticle } from './morphology.ts';
export { buildNotebookIndex, type NotebookPair } from './notebook.ts';
export { suggestArabic, wordCandidates, buildText } from './suggest.ts';
export type {
  ArabicSuggestion,
  Candidate,
  CandidateSource,
  Lexicon,
  NotebookIndex,
  SuggestSources,
  WordSuggestion,
} from './types.ts';
