import type { z } from 'zod';
import type * as s from './schemas';

export type ItemType = z.infer<typeof s.itemTypeSchema>;
export type LessonStatus = z.infer<typeof s.lessonStatusSchema>;
export type Tense = z.infer<typeof s.tenseSchema>;
export type Person = z.infer<typeof s.personSchema>;
export type Direction = z.infer<typeof s.directionSchema>;
export type CardState = z.infer<typeof s.cardStateSchema>;
export type Rating = z.infer<typeof s.ratingSchema>;
export type LinkKind = z.infer<typeof s.linkKindSchema>;
export type ArabicOrigin = z.infer<typeof s.arabicOriginSchema>;
export type DarijaOrigin = z.infer<typeof s.darijaOriginSchema>;
export type Gender = z.infer<typeof s.genderSchema>;

export type Lesson = z.infer<typeof s.lessonSchema>;
export type Item = z.infer<typeof s.itemSchema>;
export type Word = z.infer<typeof s.wordSchema>;
export type Verb = z.infer<typeof s.verbSchema>;
export type Sentence = z.infer<typeof s.sentenceSchema>;
export type VerbForm = z.infer<typeof s.verbFormSchema>;
export type Variant = z.infer<typeof s.variantSchema>;
export type Category = z.infer<typeof s.categorySchema>;
export type ItemCategory = z.infer<typeof s.itemCategorySchema>;
export type LessonItem = z.infer<typeof s.lessonItemSchema>;
export type Link = z.infer<typeof s.linkSchema>;
export type Card = z.infer<typeof s.cardSchema>;
export type ReviewLog = z.infer<typeof s.reviewLogSchema>;
export type ToAsk = z.infer<typeof s.toAskSchema>;
export type ToAskReason = NonNullable<ToAsk['reason']>;
export type Settings = z.infer<typeof s.settingsSchema>;
export type Meta = z.infer<typeof s.metaSchema>;
export type AudioClip = z.infer<typeof s.audioClipSchema>;
export type AudioClipFileRow = z.infer<typeof s.audioClipFileSchema>;
export type AudioInput = z.infer<typeof s.audioInputSchema>;

export type NoteKind = z.infer<typeof s.noteKindSchema>;
export type NoteExample = z.infer<typeof s.noteExampleSchema>;
export type LessonNote = z.infer<typeof s.lessonNoteSchema>;
export type LessonNoteInput = z.input<typeof s.lessonNoteInputSchema>;
export type NotePhoto = z.infer<typeof s.notePhotoSchema>;
export type NotePhotoFileRow = z.infer<typeof s.notePhotoFileSchema>;
export type PhotoInput = z.infer<typeof s.photoInputSchema>;

/** Eyebrow of a note card, and the editor's type chips. */
export const NOTE_KIND_LABEL: Record<NoteKind, string> = {
  context: 'Contexte',
  grammar: 'Grammaire',
  culture: 'Culture',
  trap: 'Piège',
  tip: 'Astuce',
  board: 'Tableau',
};

/** Mémo filter chips and section titles. */
export const NOTE_KIND_PLURAL: Record<NoteKind, string> = {
  context: 'Contextes',
  grammar: 'Grammaire',
  culture: 'Culture',
  trap: 'Pièges',
  tip: 'Astuces',
  board: 'Tableaux',
};

export type LessonInput = z.input<typeof s.lessonInputSchema>;
export type ItemInput = z.input<typeof s.itemInputSchema>;
export type ItemPatch = z.infer<typeof s.itemPatchSchema>;
export type VerbFormInput = z.input<typeof s.verbFormInputSchema>;

/** Item-level review status derived from its cards (library dots). */
export type ItemStatus = 'new' | 'learning' | 'due' | 'known';

export const ITEM_TYPE_LABEL: Record<ItemType, string> = {
  word: 'Mot',
  verb: 'Verbe',
  sentence: 'Phrase',
};

export const ITEM_TYPE_TAG: Record<ItemType, string | null> = {
  word: null,
  verb: 'VERBE',
  sentence: 'PHRASE',
};

export const LESSON_STATUS_LABEL: Record<LessonStatus, string> = {
  in_progress: 'En cours',
  completed: 'Terminée',
};

export const TENSE_LABEL: Record<Tense, string> = {
  accompli: 'Accompli',
  inaccompli: 'Inaccompli',
};

export const GENDER_LABEL: Record<Gender, string> = {
  m: 'masculin',
  f: 'féminin',
};

/** Dictionary abbreviation shown next to the Darija (`mdrasa f.`). */
export const GENDER_ABBR: Record<Gender, string> = {
  m: 'm.',
  f: 'f.',
};

/** A word's gender, if set (verbs and sentences have none). */
export const genderOf = (item: Item): Gender | undefined => (item.type === 'word' ? item.gender : undefined);

export const STATUS_LABEL: Record<ItemStatus, string> = {
  new: 'Nouveau',
  due: 'À réviser',
  learning: 'En apprentissage',
  known: 'Acquis',
};

export const DEFAULT_SETTINGS: Settings = {
  showArabicByDefault: false,
  dailyNewLimit: 5,
  sessionSize: 20,
  enableCloze: false,
  suggestArabic: true,
  autoPlayAudio: true,
  lessonWeekday: null,
};

export const DIRECTION_LABEL: Record<Direction, string> = {
  fr_dj: 'Français → Darija',
  dj_fr: 'Darija → Français',
  cloze: 'Phrase à compléter',
};
