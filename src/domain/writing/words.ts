// Words the learner can already write by hand, and what to say about them.
import { contextualForms } from '../arabic/forms';
import { familyOf, letterById, letterOf, type FormKey } from '../arabic/letters';
import type { WordPart } from './steps';

// Vowel marks, superscript alif, tatweel: not letters to write.
const TRANSPARENT = /[ً-ٰٟـ]/;
// Hamza seats (and wasla): letterOf folds them into alif / waw / ya, but the steps don't teach them.
// Other aliases are mere spelling variants from some keyboards (ک ی گ) and count as their letter.
const HAMZA_SEATS = new Set(['أ', 'إ', 'آ', 'ٱ', 'ؤ', 'ئ']);

/**
 * True when every letter of `arabic` is in `allowed` (letter ids): one word only (no space), at most
 * `maxLetters` letters, nothing the steps don't teach (ة, hamza seats, digits…).
 */
export function writableWith(arabic: string, allowed: ReadonlySet<string>, maxLetters = 6): boolean {
  const text = arabic.trim();
  if (!text || /\s/.test(text)) return false;
  let n = 0;
  for (const ch of text) {
    if (TRANSPARENT.test(ch)) continue;
    if (HAMZA_SEATS.has(ch)) return false;
    const l = letterOf(ch);
    if (!l || !allowed.has(l.id)) return false;
    n++;
  }
  return n > 0 && n <= maxLetters;
}

const FORM_FR: Record<FormKey, string> = {
  isolated: 'seule',
  initial: 'en début',
  medial: 'au milieu',
  final: 'en fin',
};

/** « Les trois lettres s'attachent : ب en début, ن au milieu, ت en fin. » or the pieces when one doesn't. */
export function joinsSentence(arabic: string): string {
  const forms = contextualForms(arabic);
  if (forms.length < 2) return '';
  const breaks = forms.filter((f, i) => i < forms.length - 1 && !f.letter.connectsNext);
  const list = forms.map((f) => `${f.char} ${FORM_FR[f.form]}`).join(', ');
  if (breaks.length === 0) {
    const n = forms.length === 2 ? 'Les deux' : forms.length === 3 ? 'Les trois' : 'Toutes les';
    return `${n} lettres s’attachent : ${list}.`;
  }
  const names = [...new Set(breaks.map((f) => f.char))].join(' et ');
  return `${names} ne s’attache${breaks.length > 1 ? 'nt' : ''} pas à la lettre suivante : le mot se coupe en morceaux (${list}).`;
}

/** What the sound-by-sound breakdown teaches: short vowels not written, doubled consonants once. */
export function partsSentences(parts: readonly WordPart[]): string[] {
  const out: string[] = [];
  const silent = [...new Set(parts.filter(([, id]) => id === null).map(([s]) => s))];
  if (silent.length)
    out.push(
      `Le ${silent.join(' et le ')} ${silent.length > 1 ? 'sont des voyelles courtes' : 'est une voyelle courte'} : on l’entend, on ne l’écrit pas.`,
    );
  const doubled = parts.filter(([s, id]) => id && s.length === 2 && s[0] === s[1]);
  for (const [s, id] of doubled) out.push(`Le ${s} ne s’écrit qu’une fois : ${letterById(id!)!.char}.`);
  return out;
}

export interface RecognitionQuestion {
  /** The form shown, with tatweel (ـيـ). */
  form: string;
  where: string;
  answer: string;
}

const WHERE: Record<FormKey, string> = {
  isolated: 'Seule',
  initial: 'En début de mot',
  medial: 'Au milieu d’un mot',
  final: 'En fin de mot',
};
const TATWEEL = 'ـ';

/**
 * « Reconnaître les points »: the letters among `ids` that share their body with another one of `ids`
 * (ب ت ن ي ث, ج ح خ…). Fewer than two: nothing to tell apart.
 */
export function lookAlikeChoices(ids: readonly string[]): string[] {
  return ids.filter((id) => familyOf(id).some((other) => other !== id && ids.includes(other)));
}

/** `count` questions over `choices`, each letter at least once when possible, initial and medial forms first. */
export function recognitionQuestions(
  choices: readonly string[],
  count: number,
  random: () => number = Math.random,
): RecognitionQuestion[] {
  const order = [...choices].sort(() => random() - 0.5);
  const out: RecognitionQuestion[] = [];
  for (let i = 0; i < count && order.length; i++) {
    const id = order[i % order.length];
    const l = letterById(id)!;
    // Joined forms are where the dots alone tell letters apart (ن and ي keep their own isolated shape).
    const forms: FormKey[] = l.connectsNext ? ['initial', 'medial'] : ['isolated', 'final'];
    const form = forms[Math.floor(random() * forms.length)];
    const glyph =
      form === 'initial'
        ? l.char + TATWEEL
        : form === 'medial'
          ? TATWEEL + l.char + TATWEEL
          : form === 'final'
            ? TATWEEL + l.char
            : l.char;
    out.push({ form: glyph, where: WHERE[form], answer: id });
  }
  return out;
}
