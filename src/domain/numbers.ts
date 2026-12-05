/**
 * Darija numbers (Claude Design "Nombres"): the reference table shown as a grid, the usage tip for
 * each number, and the builder that splits 0–999 999 into its spoken pieces (khamsa u tlatin).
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
    hint: 'Les bases. 2 se dit zouj (jouj au Maroc).',
    numbers: [
      num(0, 'sifr', 'صفر', 'zero'),
      num(1, 'wa7ed', 'واحد', 'wahed', 'wa7d', 'wahd'),
      num(2, 'zouj', 'زوج', 'jouj', 'juj', 'zuj'),
      num(3, 'tlata', 'تلاتة', 'tlat', 'tlt'),
      num(4, 'rab3a', 'ربعة', 'reb3a', 'rba3a', 'arba3a'),
      num(5, 'khamsa', 'خمسة', 'khmsa', 'khms', 'khemsa'),
      num(6, 'satta', 'ستة', 'setta', 'sitta'),
      num(7, 'sab3a', 'سبعة', 'seb3a', 'sab3a', 'sba3a'),
      num(8, 'tmanya', 'تمنية', 'tmenya', 'tmanya', 'tmnia'),
      num(9, 'tas3a', 'تسعة', 'ts3a', 'tis3a'),
      num(10, '3ashra', 'عشرة', '3ashra', '3achra', '3chra'),
    ],
  },
  {
    id: 'teens',
    label: '11–19',
    hint: 'Tous finissent en -tash, comme onze, douze… finissent en -ze.',
    numbers: [
      num(11, '7dash', 'حضاش', 'hdash', '7edash', 'hdach'),
      num(12, 'tnash', 'طناش', 'tnach'),
      num(13, 'tlattash', 'تلطاش', 'tletash', 'tlettash'),
      num(14, 'rab3tash', 'ربعطاش', 'rba3tash', 'rbe3tash'),
      num(15, 'khamstash', 'خمسطاش', 'khamstash', 'khemstash'),
      num(16, 'sattash', 'سطاش', 'settash'),
      num(17, 'sab3tash', 'سبعطاش', 'sba3tash', 'sbe3tash'),
      num(18, 'tmantash', 'تمنطاش', 'tmentash', 'tmantash'),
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
      num(40, 'rab3in', 'ربعين', 'reb3in', 'rba3in', 'arb3in'),
      num(50, 'khamsin', 'خمسين', 'khmsin', 'khemsin'),
      num(60, 'sattin', 'ستين', 'settin', 'sittin'),
      num(70, 'sab3in', 'سبعين', 'seb3in', 'sab3in'),
      num(80, 'tmanin', 'تمانين', 'tmanine'),
      num(90, 'tas3in', 'تسعين', 'ts3in', 'tis3in'),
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
  if (n === 2) return 'zouj + nom : zouj wlad (au Maroc : jouj d l-wlad).';
  if (n <= 10) return 'Forme courte devant un pluriel : tlt iyyam, khms dqayq.';
  return 'À partir de 11, le nom reste au singulier : 3shrin derham.';
}

/** The builder speaks with the table's spellings, so the grid and the builder never disagree. */
const latinOf = (n: number): string => {
  const found = numberByValue(n);
  if (!found) throw new Error(`Nombre absent du tableau : ${n}`);
  return found.latin;
};
const range = (from: number, to: number, step = 1): number[] =>
  Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const UNITS = range(0, 10).map(latinOf);
const TEENS = range(11, 19).map(latinOf);
const TENS = range(20, 90, 10).map(latinOf);
/** Short forms before mya (300–900). */
const SHORT = ['', '', '', 'tlt', 'rb3', 'khms', 'stt', 'sb3', 'tmn', 'ts3'];

export const BUILDER_MAX = 999_999;

export interface NumberPart {
  word: string;
  value: number;
}

/** 0–999 in speaking order (unit before ten). */
function partsBelowThousand(n: number): NumberPart[] {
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

/** The thousands as one piece: 1 alf, 2 alfin, 3–10 short form + alaf, 11+ number + alf (singular). */
function thousandsWord(t: number): string {
  if (t === 1) return 'alf';
  if (t === 2) return 'alfin';
  if (t === 10) return '3shr alaf';
  if (t < 10) return `${SHORT[t]} alaf`;
  return `${sayNumber(t)} alf`;
}

/**
 * The spoken pieces of 0–999 999, in speaking order: 135 → mya, khamsa, tlatin; 2350 → alfin, tlt mya,
 * khamsin (joined by u). The thousands stay one piece (khamsa u 3shrin alf).
 */
export function numberParts(n: number): NumberPart[] {
  if (!Number.isInteger(n) || n < 0 || n > BUILDER_MAX) throw new RangeError(`Hors limites : ${n}`);
  const t = Math.floor(n / 1000);
  const r = n % 1000;
  if (!t) return partsBelowThousand(r);
  const parts: NumberPart[] = [{ word: thousandsWord(t), value: t * 1000 }];
  return r ? [...parts, ...partsBelowThousand(r)] : parts;
}

/** 35 → "khamsa u tlatin". */
export function sayNumber(n: number): string {
  return numberParts(n)
    .map((p) => p.word)
    .join(' u ');
}

/** 25000 → "25 000" (French grouping, narrow no-break space). */
export const formatNumber = (n: number): string =>
  String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

/** 1 dirham = 20 ryal at the souk. */
export const RYAL_PER_DIRHAM = 20;

/** The ryal line of the builder: "35 dh = 700 ryal : sb3 mya ryal" (words only up to BUILDER_MAX). */
export function ryalLine(dirhams: number): string {
  const ryal = dirhams * RYAL_PER_DIRHAM;
  const line = `${formatNumber(dirhams)} dh = ${formatNumber(ryal)} ryal`;
  return ryal <= BUILDER_MAX ? `${line} : ${sayNumber(ryal)} ryal` : line;
}

/** The ryal answer of the practice card: "sb3 mya ryal", or digits past BUILDER_MAX. */
export function sayRyal(dirhams: number): string {
  const ryal = dirhams * RYAL_PER_DIRHAM;
  return ryal <= BUILDER_MAX ? `${sayNumber(ryal)} ryal` : `${formatNumber(ryal)} ryal`;
}

/** A practice price in dirhams, 2–49, different from the previous one. */
export function randomPrice(previous?: number, random: () => number = Math.random): number {
  for (;;) {
    const q = 2 + Math.floor(random() * 48);
    if (q !== previous) return q;
  }
}
