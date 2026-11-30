/**
 * Question texts written to *À demander* straight from the review (REVIEW_V2_PLAN.md §4.2, §5):
 * `daba (دابا) — maintenant : …`. The Arabic is left out when there is none.
 */
function head(darija: string, arabic: string | undefined, french: string): string {
  return `${darija}${arabic ? ` (${arabic})` : ''} — ${french}`;
}

/** "Cette carte résiste" › Demander au prof. */
export function leechQuestion(darija: string, arabic: string | undefined, french: string): string {
  return `${head(darija, arabic, french)} : je n’arrive pas à la retenir, une astuce ?`;
}

/** Fin de séance › À retravailler › À demander. */
export function reworkQuestion(darija: string, arabic: string | undefined, french: string): string {
  return `${head(darija, arabic, french)} : à revoir avec toi`;
}
