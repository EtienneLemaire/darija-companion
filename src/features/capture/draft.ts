import type { DarijaOrigin, Gender, ItemType, Person, Tense } from '../../domain/types';

/**
 * Quick-add draft. Kept in localStorage rather than sessionStorage: Android may kill the
 * backgrounded WebView, which also wipes sessionStorage, and the point is to survive that.
 */
export interface Draft {
  open: boolean;
  type: ItemType;
  /**
   * The type was picked (by the learner in the sheet, or preset by the caller). Until then the sheet
   * infers Mot / Phrase from what is typed (SIMPLIFICATION_PLAN.md §3.1). Missing in older drafts:
   * treated as picked, so a restored draft keeps its type.
   */
  typeChosen?: boolean;
  lessonId: string | null;
  french: string;
  darijaLatin: string;
  darijaArabic: string;
  /** The suggestion the user tapped; the Arabic is saved as "suggested" while it still matches. */
  arabicSuggested?: string;
  notes: string;
  /** Word only. */
  gender?: Gender;
  categoryIds: string[];
  forms: Record<Tense, Partial<Record<Person, { latin: string; arabic: string; suggested?: string }>>>;
  linkedItemIds: string[];
  verified: boolean;
  /** Prefilled from the dictionary (DICTIONARY_PLAN.md §5): saved as "à vérifier". */
  darijaOrigin?: DarijaOrigin;
  /** The English looked up, shown in the sheet ("Anglais : dog"). */
  dictionaryEn?: string;
  /** The recorded take, base64 (a few KB), so it survives Android killing the WebView too. */
  audio?: DraftAudio;
}

export interface DraftAudio {
  b64: string;
  mime: string;
  durationMs: number;
  trimStartMs?: number;
  trimEndMs?: number;
  bytes: number;
  wave?: number[];
  kept?: [number, number];
}

/** What the dictionary hands to Quick Add (DICTIONARY_PLAN.md §5.1). */
export interface DraftPrefill {
  darijaLatin: string;
  /** Also kept as arabicSuggested, so it is saved as 'suggested'. */
  darijaArabic?: string;
  notes?: string;
  /** The muḍāriʿ at inaccompli / howa. */
  forms?: Draft['forms'];
  darijaOrigin: DarijaOrigin;
  dictionaryEn?: string;
}

const KEY = 'darija.quickAddDraft';

export const emptyForms = (): Draft['forms'] => ({ accompli: {}, inaccompli: {} });

export function readDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const d = JSON.parse(raw) as Draft;
    return typeof d === 'object' && d && typeof d.type === 'string' ? d : null;
  } catch {
    return null;
  }
}

export function writeDraft(d: Draft): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* storage full / disabled: drafts are best-effort */
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

export function draftHasContent(d: Draft): boolean {
  return !!(
    d.french.trim() ||
    d.darijaLatin.trim() ||
    d.darijaArabic.trim() ||
    d.notes.trim() ||
    d.linkedItemIds.length ||
    d.audio ||
    Object.values(d.forms).some((t) => Object.values(t).some((f) => f && (f.latin.trim() || f.arabic.trim())))
  );
}
