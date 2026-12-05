// Écriture (Claude Design "Écriture — apprendre à écrire l'arabe"): the alphabet learnt by hand, a few
// letters at a time. Pure data, no imports beyond the letter table.
import { letterById, type ArabicLetter } from '../arabic/letters';

/** One sound of a word and the letter that writes it; `null` = heard, not written (short vowel). */
export type WordPart = [sound: string, letterId: string | null];

export interface WritingWord {
  latin: string;
  french: string;
  arabic: string;
  /** What the learner hears, sound by sound, and what they write. */
  parts: WordPart[];
}

export interface WritingStep {
  n: number;
  title: string;
  /** One line under the letters in the path. */
  about: string;
  letters: readonly string[];
  /** Words written with this step's letters and the earlier ones (fallback when the notebook has none). */
  words: readonly WritingWord[];
}

// Short vowels are written `a` (the app's convention: Arabic has no `e`), as in the starter content.
export const WRITING_STEPS: readonly WritingStep[] = [
  {
    n: 1,
    title: 'Les lettres qui restent seules',
    about: 'Elles ne s’attachent jamais à la lettre suivante',
    letters: ['alif', 'dal', 'dhal', 'ra', 'zay', 'waw'],
    words: [
      {
        latin: 'dar',
        french: 'maison',
        arabic: 'دار',
        parts: [
          ['d', 'dal'],
          ['a', 'alif'],
          ['r', 'ra'],
        ],
      },
    ],
  },
  {
    n: 2,
    title: 'Un corps, des points',
    about: 'Le même corps, seuls les points changent',
    letters: ['ba', 'ta', 'nun', 'ya', 'tha'],
    words: [
      {
        latin: 'bant',
        french: 'fille',
        arabic: 'بنت',
        parts: [
          ['b', 'ba'],
          ['a', null],
          ['n', 'nun'],
          ['t', 'ta'],
        ],
      },
      {
        latin: 'bab',
        french: 'porte',
        arabic: 'باب',
        parts: [
          ['b', 'ba'],
          ['a', 'alif'],
          ['b', 'ba'],
        ],
      },
      {
        latin: 'zit',
        french: 'huile',
        arabic: 'زيت',
        parts: [
          ['z', 'zay'],
          ['i', 'ya'],
          ['t', 'ta'],
        ],
      },
      {
        latin: 'bit',
        french: 'chambre',
        arabic: 'بيت',
        parts: [
          ['b', 'ba'],
          ['i', 'ya'],
          ['t', 'ta'],
        ],
      },
    ],
  },
  {
    n: 3,
    title: 'Trois crochets',
    about: 'Ton 7 du chat, c’est ح',
    letters: ['jim', 'hha', 'kha'],
    words: [
      {
        latin: 'khobz',
        french: 'pain',
        arabic: 'خبز',
        parts: [
          ['kh', 'kha'],
          ['o', null],
          ['b', 'ba'],
          ['z', 'zay'],
        ],
      },
      {
        latin: '7bib',
        french: 'ami',
        arabic: 'حبيب',
        parts: [
          ['7', 'hha'],
          ['b', 'ba'],
          ['i', 'ya'],
          ['b', 'ba'],
        ],
      },
    ],
  },
  {
    n: 4,
    title: 'Des dents et des boucles',
    about: 'Des dents, avec ou sans boucle',
    letters: ['sin', 'shin', 'sad', 'dad'],
    words: [],
  },
  {
    n: 5,
    title: 'Deux paires de plus',
    about: 'Ton 3 du chat, c’est ع',
    letters: ['tta', 'zza', 'ayn', 'ghayn'],
    words: [],
  },
  {
    n: 6,
    title: 'Les dernières lettres',
    about: 'Et le lien obligatoire لا',
    letters: ['fa', 'qaf', 'kaf', 'lam', 'mim', 'ha'],
    words: [
      {
        latin: '7lib',
        french: 'lait',
        arabic: 'حليب',
        parts: [
          ['7', 'hha'],
          ['l', 'lam'],
          ['i', 'ya'],
          ['b', 'ba'],
        ],
      },
      {
        latin: 'bzzaf',
        french: 'beaucoup',
        arabic: 'بزاف',
        parts: [
          ['b', 'ba'],
          ['zz', 'zay'],
          ['a', 'alif'],
          ['f', 'fa'],
        ],
      },
      {
        latin: 'fin',
        french: 'où',
        arabic: 'فين',
        parts: [
          ['f', 'fa'],
          ['i', 'ya'],
          ['n', 'nun'],
        ],
      },
    ],
  },
  {
    n: 7,
    title: 'Les lettres du marocain',
    about: 'Le g et le v propres au marocain',
    letters: ['gaf', 've'],
    words: [],
  },
];

export const stepByNumber = (n: number): WritingStep | undefined => WRITING_STEPS.find((s) => s.n === n);

export const stepOfLetter = (id: string): WritingStep | undefined =>
  WRITING_STEPS.find((s) => s.letters.includes(id));

/** Every letter of the steps up to `n`, included. */
export function lettersUpTo(n: number): string[] {
  return WRITING_STEPS.filter((s) => s.n <= n).flatMap((s) => s.letters);
}

export const stepLetters = (step: WritingStep): ArabicLetter[] => step.letters.map((id) => letterById(id)!);

/** The step's letters as one line: « ب ت ن ي ث ». */
export const stepGlyphs = (step: WritingStep): string =>
  stepLetters(step)
    .map((l) => l.char)
    .join(' ');
