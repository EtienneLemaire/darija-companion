/** A verb's inaccompli at `howa` (al-muḍāriʿ): `ykteb`. */
export interface Mudari {
  latin: string;
  arabic?: string;
}

/**
 * Verbs in dictionary form, accompli / inaccompli at `howa`: `kteb / ykteb`.
 * Without a muḍāriʿ (or for words and sentences), the headword alone.
 */
export function verbHeadword(headword: string, mudari?: Mudari): string {
  return mudari ? `${headword} / ${mudari.latin}` : headword;
}

/** Same pair in Arabic script, only when both forms have it; otherwise the headword's Arabic. */
export function verbHeadwordArabic(arabic: string | undefined, mudari?: Mudari): string | undefined {
  return arabic && mudari?.arabic ? `${arabic} / ${mudari.arabic}` : arabic;
}
