/**
 * Darija numbers (Claude Design "Nombres"): the reference table shown as a grid, the usage tip for
 * each number, and the builder that splits 0–999 into its spoken pieces (khamsa u tlatin).
 * Pure data and functions, no notebook access.
 */

export type NumberGroupId = 'base' | 'teens' | 'tens' | 'big';

export interface DarijaNumber {
  n: number;
  /** Darija in Latin letters, the app's usual chat spelling (3 = ع, 7 = ح). */
  latin: string;
  arabic: string;
  /** Other common Latin spellings, used to find the number in the notebook. */
  variants: string[];
}

export interface NumberGroup {
  id: NumberGroupId;
  label: string;
  hint: string;
  numbers: DarijaNumber[];
}

const num = (n: number, latin: string, arabic: string, ...variants: string[]): DarijaNumber => ({
  n,
  latin,
  arabic,
  variants,
});

export const NUMBER_GROUPS: NumberGroup[] = [
  {
    id: 'base',
    label: '0–10',
    hint: 'Les bases. Pour compter des choses, 2 se dit jouj.',
    numbers: [
      num(0, 'sifr', 'صفر', 'zero'),
      num(1, 'wa7ed', 'واحد', 'wahed', 'wa7d', 'wahd'),
      num(2, 'jouj', 'جوج', 'juj', 'zouj', 'zuj'),
      num(3, 'tlata', 'تلاتة', 'tlat', 'tlt'),
      num(4, 'rb3a', 'ربعة', 'reb3a', 'rba3a', 'arba3a'),
      num(5, 'khamsa', 'خمسة', 'khmsa', 'khms', 'khemsa'),
      num(6, 'stta', 'ستة', 'setta', 'sitta'),
      num(7, 'sb3a', 'سبعة', 'seb3a', 'sab3a', 'sba3a'),
      num(8, 'tmnya', 'تمنية', 'tmenya', 'tmanya', 'tmnia'),
      num(9, 'tes3a', 'تسعة', 'ts3a', 'tis3a'),
      num(10, '3shra', 'عشرة', '3ashra', '3achra', '3chra'),
    ],
  },
  {
    id: 'teens',
    label: '11–19',
    hint: 'Tous finissent en -tash, comme onze, douze… finissent en -ze.',
    numbers: [
      num(11, '7dash', 'حضاش', 'hdash', '7edash', 'hdach'),
      num(12, 'tnash', 'طناش', 'tnach'),
      num(13, 'tlttash', 'تلطاش', 'tletash', 'tlettash'),
      num(14, 'rb3tash', 'ربعطاش', 'rba3tash', 'rbe3tash'),
      num(15, 'khmstash', 'خمسطاش', 'khamstash', 'khemstash'),
      num(16, 'sttash', 'سطاش', 'settash'),
      num(17, 'sb3tash', 'سبعطاش', 'sba3tash', 'sbe3tash'),
      num(18, 'tmntash', 'تمنطاش', 'tmentash', 'tmantash'),
      num(19, 'ts3tash', 'تسعطاش', 'tsa3tash', 'tse3tash'),
    ],
  },
  {
    id: 'tens',
    label: 'Dizaines',
    hint: 'Toutes finissent en -in. L’unité vient avant : 23 = tlata u 3shrin.',
    numbers: [
      num(20, '3shrin', 'عشرين', '3ashrin', '3echrin', '3chrin'),
      num(30, 'tlatin', 'تلاتين', 'tlatine'),
      num(40, 'rb3in', 'ربعين', 'reb3in', 'rba3in', 'arb3in'),
      num(50, 'khamsin', 'خمسين', 'khmsin', 'khemsin'),
      num(60, 'sttin', 'ستين', 'settin', 'sittin'),
      num(70, 'sb3in', 'سبعين', 'seb3in', 'sab3in'),
      num(80, 'tmanin', 'تمانين', 'tmanine'),
      num(90, 'tes3in', 'تسعين', 'ts3in', 'tis3in'),
    ],
  },
  {
    id: 'big',
    label: 'Grands',
    hint: 'De 300 à 900 : forme courte + mya (tlt mya, khms mya).',
    numbers: [
      num(100, 'mya', 'مية', 'mia', 'miya'),
      num(200, 'mitin', 'ميتين', 'mitayn', 'miyatayn'),
      num(300, 'tlt mya', 'تلت مية', 'tlatmya', 'tletmya'),
      num(1000, 'alf', 'ألف', 'alef'),
      num(2000, 'alfin', 'ألفين', 'alfayn'),
    ],
  },
];

const ALL = NUMBER_GROUPS.flatMap((g) => g.numbers);

export function numberByValue(n: number | null | undefined): DarijaNumber | undefined {
  return n == null ? undefined : ALL.find((x) => x.n === n);
}

const INDIC = '٠١٢٣٤٥٦٧٨٩';

/** The number in Arabic-Indic digits: 25 → ٢٥ (still written left to right). */
export const arabicDigits = (n: number): string =>
  String(n)
    .split('')
    .map((c) => INDIC[Number(c)])
    .join('');

/** How to use the number with a noun. */
export function nounTip(n: number): string {
  if (n === 0) return 'Zéro se dit aussi zero, comme en français.';
  if (n === 1) return 'Après le nom : ktab wa7ed.';
  if (n === 2) return 'jouj + d + nom : jouj d l-wlad.';
  if (n <= 10) return 'Forme courte devant un pluriel : tlt iyyam, khms dqayq.';
  return 'À partir de 11, le nom reste au singulier : 3shrin derham.';
}

const UNITS = ['sifr', 'wa7ed', 'jouj', 'tlata', 'rb3a', 'khamsa', 'stta', 'sb3a', 'tmnya', 'tes3a', '3shra'];
const TEENS = ['7dash', 'tnash', 'tlttash', 'rb3tash', 'khmstash', 'sttash', 'sb3tash', 'tmntash', 'ts3tash'];
const TENS = ['3shrin', 'tlatin', 'rb3in', 'khamsin', 'sttin', 'sb3in', 'tmanin', 'tes3in'];
/** Short forms before mya (300–900). */
const SHORT = ['', '', '', 'tlt', 'rb3', 'khms', 'stt', 'sb3', 'tmn', 'ts3'];

export const BUILDER_MAX = 999;

export interface NumberPart {
  word: string;
  value: number;
}

/** The spoken pieces of 0–999, in speaking order: 135 → mya, khamsa, tlatin (joined by u). */
export function numberParts(n: number): NumberPart[] {
  if (!Number.isInteger(n) || n < 0 || n > BUILDER_MAX) throw new RangeError(`Hors limites : ${n}`);
  const parts: NumberPart[] = [];
  const h = Math.floor(n / 100);
  const r = n % 100;
  if (h) parts.push({ word: h === 1 ? 'mya' : h === 2 ? 'mitin' : `${SHORT[h]} mya`, value: h * 100 });
  if (r || !h) {
    if (r <= 10) parts.push({ word: UNITS[r], value: r });
    else if (r < 20) parts.push({ word: TEENS[r - 11], value: r });
    else {
      const u = r % 10;
      if (u) parts.push({ word: UNITS[u], value: u });
      parts.push({ word: TENS[Math.floor(r / 10) - 2], value: r - u });
    }
  }
  return parts;
}

/** 35 → "khamsa u tlatin". */
export const sayNumber = (n: number): string =>
  numberParts(n)
    .map((p) => p.word)
    .join(' u ');

/** 1 dirham = 20 ryal at the souk. */
export const RYAL_PER_DIRHAM = 20;

/** The ryal line of the builder: "35 dh = 700 ryal : sb3 mya ryal" (words only up to 999). */
export function ryalLine(dirhams: number): string {
  const ryal = dirhams * RYAL_PER_DIRHAM;
  return ryal <= BUILDER_MAX
    ? `${dirhams} dh = ${ryal} ryal : ${sayNumber(ryal)} ryal`
    : `${dirhams} dh = ${ryal} ryal`;
}

/** The ryal answer of the practice card: "sb3 mya ryal", or digits past 999. */
export function sayRyal(dirhams: number): string {
  const ryal = dirhams * RYAL_PER_DIRHAM;
  return ryal <= BUILDER_MAX ? `${sayNumber(ryal)} ryal` : `${ryal} ryal`;
}

/** A practice price in dirhams, 2–49, different from the previous one. */
export function randomPrice(previous?: number, random: () => number = Math.random): number {
  for (;;) {
    const q = 2 + Math.floor(random() * 48);
    if (q !== previous) return q;
  }
}
