import { letterOf, type ArabicLetter, type FormKey } from './letters';

export interface LetterInWord {
  char: string;
  /** Index of the character in the original string. */
  index: number;
  letter: ArabicLetter;
  form: FormKey;
}

// Vowel marks (tashkeel), superscript alif and tatweel: skipped, they don't break a join.
const TRANSPARENT = /[ً-ٰٟـ]/;

/**
 * The form each letter takes in `text` (ALPHABET_PLAN.md §5). A letter joins the previous one
 * when that one joins forward; it joins the next when it can and a letter follows in the word.
 * Spaces, punctuation and non-Arabic characters end the word.
 */
export function contextualForms(text: string): LetterInWord[] {
  const chars = [...text];
  const slots: Array<{ char: string; index: number; letter: ArabicLetter } | null> = [];
  let index = 0;
  for (const char of chars) {
    if (!TRANSPARENT.test(char)) {
      const letter = letterOf(char);
      slots.push(letter ? { char, index, letter } : null);
    }
    index += char.length;
  }

  const out: LetterInWord[] = [];
  slots.forEach((slot, i) => {
    if (!slot) return;
    const prev = slots[i - 1];
    const next = slots[i + 1];
    const fromPrev = !!prev && prev.letter.connectsNext && slot.letter.joinsPrev;
    const toNext = !!next && slot.letter.connectsNext && next.letter.joinsPrev;
    const form: FormKey = fromPrev ? (toNext ? 'medial' : 'final') : toNext ? 'initial' : 'isolated';
    out.push({ ...slot, form });
  });
  return out;
}
