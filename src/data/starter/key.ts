import { normalizeChars } from '../../domain/search-normalize';
import type { ItemType } from '../../domain/types';

/**
 * Same item for the set: same type, same Darija once case, accents and separators are ignored
 * (`l-flous` ≡ `lflous`). Doubled letters count (`3am` année ≠ `3amm` oncle), unlike the
 * notebook's duplicate warning.
 */
export function starterDupKey(type: ItemType, darija: string): string {
  return `${type}:${normalizeChars(darija).replace(/[^a-z0-9؀-ۿ]+/g, '')}`;
}
