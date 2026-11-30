/**
 * A card that resists (REVIEW_V2_PLAN.md §4): every LEECH_LAPSES lapses (4, 8, 12…), the review
 * offers to change approach instead of repeating. Anki uses 8; 4 suits one lesson a week.
 * `lapses` only grows on "Oublié" from the review state: a card learnt, then forgotten.
 */
export const LEECH_LAPSES = 4;

export function isLeechMoment(before: { lapses: number }, after: { lapses: number }): boolean {
  return (
    after.lapses > before.lapses &&
    Math.floor(after.lapses / LEECH_LAPSES) > Math.floor(before.lapses / LEECH_LAPSES)
  );
}
