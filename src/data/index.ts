// The only data API the UI sees (plan §2). Components use these through hooks.
export { lessonsRepo, type LessonSummary } from './repositories/lessons';
export {
  itemsRepo,
  type ItemDetail,
  type SearchFilters,
  type DuplicateMatch,
  type LetterExample,
  type LibraryFilters,
  type LibraryResult,
  type SituationView,
} from './repositories/items';
export { cardsRepo, type ReviewEntry, type SessionPlan, type RateResult } from './repositories/cards';
export { categoriesRepo } from './repositories/categories';
export { settingsRepo } from './repositories/settings';
export { toAskRepo } from './repositories/toAsk';
export {
  backupRepo,
  backupFileName,
  validateBackup,
  TABLE_LABEL,
  type Backup,
  type ValidationReport,
  type ImportResult,
  type TableName,
} from './backup';
export { requestPersistentStorage } from './db';
export { loadLexicon, loadDictionary } from './lexicon/load';
export {
  loadSampleData,
  wipeAllData,
  getPersistenceProbe,
  bumpPersistenceProbe,
  loadBulkData,
} from './devSeed';
