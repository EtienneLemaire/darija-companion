import type { ItemType } from './types';

const words = (x: string) => x.trim().split(/\s+/).filter(Boolean).length;
const endsLikeSentence = (x: string) => /[?!.…؟]\s*$/.test(x.trim());

/**
 * Does what the learner typed look like a sentence (SIMPLIFICATION_PLAN.md §3.1)? Final `? ! .` in
 * either field, 3+ words of Darija, or 4+ words of French. French compounds ("pomme de terre",
 * "salle de bain") and Darija pairs ("bit l-ma") stay words.
 */
export function looksLikeSentence(french: string, darija: string): boolean {
  return endsLikeSentence(french) || endsLikeSentence(darija) || words(darija) >= 3 || words(french) >= 4;
}

/**
 * The type Quick Add shows while the learner hasn't picked one: Mot or Phrase. A verb is never
 * inferred (a French infinitive is one word, like a noun): the learner picks Verbe.
 */
export function inferItemType(french: string, darija: string): ItemType {
  return looksLikeSentence(french, darija) ? 'sentence' : 'word';
}
