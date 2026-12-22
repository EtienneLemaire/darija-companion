// The only data API the UI sees (plan §2). Components use these through hooks.
export { lessonsRepo, type LessonSummary } from './repositories/lessons';
export { notesRepo, noteMatches, type MemoEntry } from './repositories/notes';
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
export { audioRepo, type ItemClip, type PronunciationItem } from './repositories/audio';
export { settingsRepo } from './repositories/settings';
export { toAskRepo } from './repositories/toAsk';
export { starterRepo, type StarterStatus, type Dialect } from './repositories/starter';
export { DIALECT_LABEL, VOICE_SPEAKERS } from './repositories/starterMeta';
export {
  backupRepo,
  backupFileName,
  carnetFileName,
  validateBackup,
  TABLE_LABEL,
  type Backup,
  type BackupFile,
  type BackupKind,
  type CarnetFile,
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
