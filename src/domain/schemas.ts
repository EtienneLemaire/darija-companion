import { z } from 'zod';

/** Epoch milliseconds. */
const timestamp = z.number().int().nonnegative();
const id = z.string().min(1);
const requiredText = z.string().trim().min(1, 'Champ obligatoire');
const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : undefined));

export const ITEM_TYPES = ['word', 'verb', 'sentence'] as const;
export const itemTypeSchema = z.enum(ITEM_TYPES);

export const LESSON_STATUSES = ['in_progress', 'completed'] as const;
export const lessonStatusSchema = z.enum(LESSON_STATUSES);

export const TENSES = ['accompli', 'inaccompli'] as const;
export const tenseSchema = z.enum(TENSES);

export const PERSONS = ['ana', 'nta', 'nti', 'howa', 'hiya', '7na', 'ntouma', 'homa'] as const;
export const personSchema = z.enum(PERSONS);

export const DIRECTIONS = ['fr_dj', 'dj_fr', 'cloze'] as const;
export const directionSchema = z.enum(DIRECTIONS);
/** Directions every item gets. `cloze` (sentence completion) is opt-in, sentences only. */
export const BASE_DIRECTIONS = ['fr_dj', 'dj_fr'] as const;

export const CARD_STATES = ['new', 'learning', 'review', 'relearning'] as const;
export const cardStateSchema = z.enum(CARD_STATES);

export const RATINGS = ['again', 'hard', 'good', 'easy'] as const;
export const ratingSchema = z.enum(RATINGS);

export const LINK_KINDS = ['example', 'related'] as const;
export const linkKindSchema = z.enum(LINK_KINDS);

/** YYYY-MM-DD, a calendar date in the learner's local time. */
/**
 * Arabic that came from a suggestion (ARABIC_TRANSLITERATION_PLAN.md §6). Absent = typed or
 * confirmed by the user. Never used as an answer key while set. Not indexed (no Dexie bump).
 */
export const arabicOriginSchema = z.literal('suggested');

/**
 * The Darija came from the English → Darija dictionary (DICTIONARY_PLAN.md §5): to check with
 * the teacher. Cleared by "Vérifié" or by editing the Darija by hand. Not indexed (no Dexie bump).
 */
export const darijaOriginSchema = z.literal('dictionary');

/**
 * Grammatical gender of a word (masculin / féminin). Optional, set by the learner (never guessed
 * from the ending: `dar` is feminine). Words only. Not indexed (no Dexie bump).
 */
export const GENDERS = ['m', 'f'] as const;
export const genderSchema = z.enum(GENDERS);

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date invalide');

// ---------------------------------------------------------------------------
// Stored records

export const lessonSchema = z.object({
  id,
  number: z.number().int().positive(),
  title: requiredText,
  date: isoDateSchema,
  reference: optionalText,
  notes: optionalText,
  status: lessonStatusSchema,
  createdAt: timestamp,
  updatedAt: timestamp,
});

const itemBase = {
  id,
  french: requiredText,
  darijaLatin: requiredText,
  darijaArabic: optionalText,
  arabicOrigin: arabicOriginSchema.optional(),
  darijaOrigin: darijaOriginSchema.optional(),
  notes: optionalText,
  searchTokens: z.array(z.string()),
  createdAt: timestamp,
  updatedAt: timestamp,
  archivedAt: timestamp.optional(),
};

export const wordSchema = z.object({ ...itemBase, type: z.literal('word'), gender: genderSchema.optional() });
export const verbSchema = z.object({ ...itemBase, type: z.literal('verb') });
export const sentenceSchema = z.object({
  ...itemBase,
  type: z.literal('sentence'),
  verified: z.boolean().optional(),
  /** This sentence is a question you might hear; replyToId is the suggested answer. */
  replyToId: id.optional(),
});
export const itemSchema = z.discriminatedUnion('type', [wordSchema, verbSchema, sentenceSchema]);

export const verbFormSchema = z.object({
  id,
  verbId: id,
  tense: tenseSchema,
  person: personSchema,
  darijaLatin: requiredText,
  darijaArabic: optionalText,
  arabicOrigin: arabicOriginSchema.optional(),
  notes: optionalText,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const variantSchema = z.object({
  id,
  itemId: id,
  darijaLatin: requiredText,
  darijaArabic: optionalText,
  arabicOrigin: arabicOriginSchema.optional(),
  /** 'prof' | 'manuel' | free text (region, speaker…) */
  source: requiredText,
  notes: optionalText,
  isPreferred: z.boolean(),
  createdAt: timestamp,
  /** Since Dexie v3 / backup format 3 (older rows and files: createdAt). Backup merge: newest wins. */
  updatedAt: timestamp,
});

export const categorySchema = z.object({
  id,
  name: requiredText,
  description: optionalText,
  isSituation: z.boolean(),
  createdAt: timestamp,
  /** Since Dexie v3 / backup format 3 (older rows and files: createdAt). Backup merge: newest wins. */
  updatedAt: timestamp,
});

export const itemCategorySchema = z.object({ itemId: id, categoryId: id });
export const lessonItemSchema = z.object({ lessonId: id, itemId: id, addedAt: timestamp });
export const linkSchema = z.object({ fromId: id, toId: id, kind: linkKindSchema, createdAt: timestamp });

export const cardSchema = z.object({
  id,
  itemId: id,
  direction: directionSchema,
  state: cardStateSchema,
  due: timestamp,
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  lastReviewedAt: timestamp.optional(),
  /** Scheduler-specific JSON (ts-fsrs card state, Phase 6). */
  schedulerState: z.unknown().optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const reviewLogSchema = z.object({
  id,
  cardId: id,
  itemId: id,
  rating: ratingSchema,
  reviewedAt: timestamp,
  elapsedMs: z.number().int().nonnegative().optional(),
  /** Card state before this rating ('new' = the day the card was introduced). */
  previousState: cardStateSchema.optional(),
  /** Practice-mode rating (situation test on a card that was not due): scheduling untouched. */
  practice: z.boolean().optional(),
  /** Rated after the review hint (REVIEW_V2_PLAN.md §3): "Su" wasn't offered. Not indexed. */
  hinted: z.boolean().optional(),
});

export const toAskSchema = z.object({
  id,
  text: requiredText,
  categoryId: id.optional(),
  /** The item the question is about, when it came from the review (REVIEW_V2_PLAN.md §1). */
  itemId: id.optional(),
  /** leech: "Cette carte résiste" › Demander au prof · rework: Fin de séance › À demander. */
  reason: z.enum(['leech', 'rework']).optional(),
  createdAt: timestamp,
  doneAt: timestamp.optional(),
  /** Since Dexie v3 / backup format 3 (older rows and files: doneAt ?? createdAt). Backup merge: newest wins. */
  updatedAt: timestamp,
});

export const settingsSchema = z.object({
  showArabicByDefault: z.boolean(),
  dailyNewLimit: z.number().int().min(0).max(100),
  sessionSize: z.number().int().min(1).max(200),
  /** Sentence-completion cards (third direction), off by default. */
  enableCloze: z.boolean(),
  /** Propose the Arabic script from the Latin (notebook + DODa), on by default. */
  suggestArabic: z.boolean(),
  /** Play the item's recording at reveal (or with a Darija prompt), on by default. */
  autoPlayAudio: z.boolean(),
  /** Weekday of the lesson, 0 = dimanche … 6 = samedi; null = inferred from the lessons. */
  lessonWeekday: z.number().int().min(0).max(6).nullable(),
});

// ---------------------------------------------------------------------------
// Audio recordings (AUDIO_PLAN.md §5)

/** A recording is at most 512 KB (a 30 s sentence at 24 kbps is ~90 KB). */
export const MAX_AUDIO_BYTES = 512 * 1024;
const audioMime = z.string().regex(/^audio\//, 'Type audio attendu');
const isArrayBuffer = (v: unknown): v is ArrayBuffer =>
  v instanceof ArrayBuffer || Object.prototype.toString.call(v) === '[object ArrayBuffer]';

const audioClipBase = {
  id,
  /** v1: always 'item'. Later: 'verbForm' | 'variant'. */
  ownerType: z.literal('item'),
  ownerId: id,
  mime: audioMime,
  durationMs: z.number().int().positive(),
  bytes: z.number().int().positive().max(MAX_AUDIO_BYTES, 'Enregistrement trop lourd'),
  /** Fallback path only (no AudioEncoder): the original take is kept with its trim offsets. */
  trimStartMs: z.number().int().nonnegative().optional(),
  trimEndMs: z.number().int().positive().optional(),
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const audioClipSchema = z.object({
  ...audioClipBase,
  data: z.custom<ArrayBuffer>(isArrayBuffer, 'Données audio attendues'),
});

/** In a backup file the bytes are a base64 string; `bytes` must match the decoded length. */
export const audioClipFileSchema = z.object({ ...audioClipBase, data: z.string().base64() });

/** What a form hands to the repository to save with an item. */
export const audioInputSchema = z.object({
  data: z.custom<ArrayBuffer>(isArrayBuffer, 'Données audio attendues'),
  mime: audioMime,
  durationMs: z.number().int().positive(),
  trimStartMs: z.number().int().nonnegative().optional(),
  trimEndMs: z.number().int().positive().optional(),
});

export const metaSchema = z.object({ key: z.string(), value: z.unknown() });

// ---------------------------------------------------------------------------
// Lesson notes (the "Cours" tab: what the teacher explained, Dexie v4)

/**
 * context: the scene of the lesson (shown first) · grammar · culture · trap (piège) · tip (astuce)
 * · board: a photo of the board, with a caption.
 */
export const NOTE_KINDS = ['context', 'grammar', 'culture', 'trap', 'tip', 'board'] as const;
export const noteKindSchema = z.enum(NOTE_KINDS);

/** An example sentence written in the note. Matched with the notebook by its Darija, never stored as a link. */
export const noteExampleSchema = z.object({ darija: requiredText, french: optionalText });

export const lessonNoteSchema = z.object({
  id,
  lessonId: id,
  kind: noteKindSchema,
  title: optionalText,
  /** Light markup (src/domain/noteText.ts): **gras**, [darija], lines starting with "- ". */
  body: z.string(),
  examples: z.array(noteExampleSchema),
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const lessonNoteInputSchema = z.object({
  kind: noteKindSchema,
  title: optionalText,
  body: z.string().trim().default(''),
  examples: z
    .array(z.object({ darija: z.string().trim(), french: optionalText }))
    .default([])
    .transform((rows) => rows.filter((r) => r.darija)),
});

/** A photo is resized before it is stored (src/platform/image.ts): ~200–400 KB. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const photoMime = z.string().regex(/^image\//, 'Type image attendu');

const notePhotoBase = {
  id,
  /** One photo per note. */
  noteId: id,
  mime: photoMime,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  bytes: z.number().int().positive().max(MAX_PHOTO_BYTES, 'Photo trop lourde'),
  createdAt: timestamp,
  updatedAt: timestamp,
};

export const notePhotoSchema = z.object({
  ...notePhotoBase,
  data: z.custom<ArrayBuffer>(isArrayBuffer, 'Données image attendues'),
});

/** In a backup file the bytes are a base64 string; `bytes` must match the decoded length. */
export const notePhotoFileSchema = z.object({ ...notePhotoBase, data: z.string().base64() });

export const photoInputSchema = z.object({
  data: z.custom<ArrayBuffer>(isArrayBuffer, 'Données image attendues'),
  mime: photoMime,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
});

// ---------------------------------------------------------------------------
// Inputs (forms, repository API)

export const lessonInputSchema = z.object({
  number: z.coerce.number().int().positive('Numéro invalide'),
  title: requiredText,
  date: isoDateSchema,
  reference: optionalText,
  notes: optionalText,
  status: lessonStatusSchema.default('in_progress'),
});

export const verbFormInputSchema = z.object({
  tense: tenseSchema,
  person: personSchema,
  darijaLatin: requiredText,
  darijaArabic: optionalText,
  arabicOrigin: arabicOriginSchema.optional(),
});

export const itemInputSchema = z.object({
  type: itemTypeSchema,
  french: requiredText,
  darijaLatin: requiredText,
  darijaArabic: optionalText,
  arabicOrigin: arabicOriginSchema.optional(),
  darijaOrigin: darijaOriginSchema.optional(),
  notes: optionalText,
  /** Word only. */
  gender: genderSchema.optional(),
  categoryIds: z.array(id).default([]),
  /** Verb only. */
  verbForms: z.array(verbFormInputSchema).default([]),
  /** Sentence only: words / verbs used in the sentence. */
  linkedItemIds: z.array(id).default([]),
  /** Sentence only. */
  verified: z.boolean().optional(),
  replyToId: id.optional(),
});

export const itemPatchSchema = z
  .object({
    french: requiredText,
    darijaLatin: requiredText,
    darijaArabic: z.string().trim(),
    /** 'suggested' marks a tapped suggestion; null confirms it. Omitted: editing the Arabic confirms it. */
    arabicOrigin: arabicOriginSchema.nullable(),
    notes: z.string().trim(),
    /** Word only. null clears it. */
    gender: genderSchema.nullable(),
    verified: z.boolean(),
    replyToId: z.string(),
  })
  .partial();
