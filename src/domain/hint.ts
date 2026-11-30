/**
 * Review hint (REVIEW_V2_PLAN.md §3): the first letter and the shape of the answer.
 * `flous` → `f····` (5 lettres), `l-flous` → `l-·····`, a sentence → first letter of the first
 * word, every other letter dotted, spaces and punctuation kept (N mots).
 * Callers pass the text to hint: a verb's māḍī (not `kteb / ykteb`), a cloze card's missing word.
 */
export interface Hint {
  /** `f····` */
  text: string;
  /** "5 lettres" / "3 mots" */
  caption: string;
  /** "Indice : commence par f, 5 lettres" */
  ariaLabel: string;
}

const LETTER = /[\p{L}\p{N}]/u;

export function hintFor(answer: string): Hint {
  const text = answer.trim();
  let first = '';
  let masked = '';
  let letters = 0;
  for (const ch of text) {
    if (!LETTER.test(ch)) {
      masked += ch;
      continue;
    }
    letters++;
    if (!first) {
      first = ch;
      masked += ch;
    } else masked += '·';
  }
  const words = text.split(/\s+/).filter((w) => LETTER.test(w)).length;
  const caption = words > 1 ? `${words} mots` : `${letters} lettre${letters > 1 ? 's' : ''}`;
  return { text: masked, caption, ariaLabel: `Indice : commence par ${first}, ${caption}` };
}
