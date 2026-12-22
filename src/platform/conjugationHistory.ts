import type { ConjugationHistory } from '../domain/conjugationPractice';
import type { Rating } from '../domain/types';

/**
 * Last self-rating per conjugated form, only to choose the next series. Device-local: `localStorage`,
 * not in backups, like the pronunciation history.
 */
const KEY = 'darija.conjugation.v1';

export function readConjugationHistory(): ConjugationHistory {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? (parsed as ConjugationHistory) : {};
  } catch {
    return {};
  }
}

export function recordConjugation(key: string, rating: Rating, now = Date.now()) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...readConjugationHistory(), [key]: { at: now, rating } }));
  } catch {
    /* storage full: history is only a hint */
  }
}
