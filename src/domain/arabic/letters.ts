// Arabic letters as the app teaches them (ALPHABET_PLAN.md §2). Pure data, no imports:
// the alphabet page, the review check and the keyboard share it.

export type LetterGroup = 'base' | 'darija' | 'special';
export type FormKey = 'isolated' | 'initial' | 'medial' | 'final';

export interface ArabicLetter {
  /** Stable id, used in URLs (`?lettre=ayn`). */
  id: string;
  /** Isolated form ('لا' for the lām-alif ligature). */
  char: string;
  /** Full French name ('tā marbūṭa'). */
  nameFr: string;
  /** Short name for the grid tiles ('marbūṭa'). Defaults to `nameFr`. */
  shortName?: string;
  nameAr?: string;
  /** How this app writes it in Latin, most common first. Empty for hamza. */
  latin: string[];
  /** Short French pronunciation hint. */
  sound: string;
  /** Extra note: rare in Darija, Maghrebi spelling, loanwords… */
  note?: string;
  /** Joins the letter after it. False for ا د ذ ر ز و (and ة ى ء لا). */
  connectsNext: boolean;
  /** Joins the letter before it. False only for hamza. */
  joinsPrev: boolean;
  /** Only written at the end of a word (ة ى). */
  endOnly?: boolean;
  group: LetterGroup;
}

const TATWEEL = 'ـ';

const maghrebi = (what: string) =>
  `L’écriture marocaine traditionnelle ${what}. L’app utilise la forme standard.`;

type Row = [
  id: string,
  char: string,
  nameFr: string,
  nameAr: string,
  latin: string[],
  sound: string,
  connectsNext: boolean,
  note?: string,
];

const BASE: Row[] = [
  ['alif', 'ا', 'alif', 'ألف', ['a', 'â'], 'Porte la voyelle « a » longue.', false],
  ['ba', 'ب', 'bā', 'باء', ['b'], 'Se prononce « b ».', true],
  ['ta', 'ت', 'tā', 'تاء', ['t'], 'Se prononce « t ».', true],
  [
    'tha',
    'ث',
    'thā',
    'ثاء',
    ['t', 'th'],
    'Le « th » anglais de think.',
    true,
    'Rare en darija : souvent prononcé t.',
  ],
  ['jim', 'ج', 'jīm', 'جيم', ['j'], 'Le j de « jour ».', true],
  ['hha', 'ح', 'ḥā', 'حاء', ['7', 'hh'], 'Un h fort et soufflé, du fond de la gorge.', true],
  ['kha', 'خ', 'khā', 'خاء', ['kh', '5'], 'Un « r » raclé, comme la jota espagnole.', true],
  ['dal', 'د', 'dāl', 'دال', ['d'], 'Se prononce « d ».', false],
  [
    'dhal',
    'ذ',
    'dhāl',
    'ذال',
    ['d', 'dh'],
    'Le « th » anglais de this.',
    false,
    'Rare en darija : souvent prononcé d.',
  ],
  ['ra', 'ر', 'rā', 'راء', ['r'], 'Un r roulé.', false],
  ['zay', 'ز', 'zāy', 'زاي', ['z'], 'Se prononce « z ».', false],
  ['sin', 'س', 'sīn', 'سين', ['s'], 'Se prononce « s ».', true],
  ['shin', 'ش', 'shīn', 'شين', ['ch', 'sh'], 'Le ch de « chat ».', true],
  ['sad', 'ص', 'ṣād', 'صاد', ['s'], 'Un s emphatique : bouche arrondie, son grave.', true],
  ['dad', 'ض', 'ḍād', 'ضاد', ['d'], 'Un d emphatique.', true],
  ['tta', 'ط', 'ṭā', 'طاء', ['t'], 'Un t emphatique.', true],
  ['zza', 'ظ', 'ẓā', 'ظاء', ['d', 'z'], 'Un d ou z emphatique.', true, 'Rare en darija.'],
  ['ayn', 'ع', 'ʿayn', 'عين', ['3'], 'Serrement du fond de la gorge, sans équivalent français.', true],
  ['ghayn', 'غ', 'ghayn', 'غين', ['gh'], 'Le r grasseyé parisien.', true],
  ['fa', 'ف', 'fā', 'فاء', ['f'], 'Se prononce « f ».', true, maghrebi('met le point sous le fā (ڢ)')],
  [
    'qaf',
    'ق',
    'qāf',
    'قاف',
    ['q', '9'],
    'Un k du fond de la gorge.',
    true,
    maghrebi('ne met qu’un point sur le qāf (ڧ)'),
  ],
  ['kaf', 'ك', 'kāf', 'كاف', ['k'], 'Se prononce « k ».', true],
  ['lam', 'ل', 'lām', 'لام', ['l'], 'Se prononce « l ».', true],
  ['mim', 'م', 'mīm', 'ميم', ['m'], 'Se prononce « m ».', true],
  ['nun', 'ن', 'nūn', 'نون', ['n'], 'Se prononce « n ».', true],
  ['ha', 'ه', 'hā', 'هاء', ['h'], 'Un h aspiré léger.', true],
  ['waw', 'و', 'wāw', 'واو', ['w', 'ou', 'u'], '« w » ou « ou ».', false],
  ['ya', 'ي', 'yā', 'ياء', ['y', 'i'], '« y » ou « i ».', true],
];

const fromRow =
  (group: LetterGroup) =>
  ([id, char, nameFr, nameAr, latin, sound, connectsNext, note]: Row): ArabicLetter => ({
    id,
    char,
    nameFr,
    nameAr: nameAr || undefined,
    latin,
    sound,
    note,
    connectsNext,
    joinsPrev: true,
    group,
  });

export const LETTERS: readonly ArabicLetter[] = [
  ...BASE.map(fromRow('base')),
  ...(
    [
      [
        'gaf',
        'ڭ',
        'gāf',
        '',
        ['g'],
        'Le g de « gare ».',
        true,
        'Lettre marocaine, souvent écrite ك ou ق dans l’usage courant.',
      ],
      ['ve', 'ڤ', 'vā', '', ['v'], 'Se prononce « v ».', true, 'Pour les mots empruntés au français.'],
    ] satisfies Row[]
  ).map(fromRow('darija')),
  {
    id: 'marbuta',
    char: 'ة',
    nameFr: 'tā marbūṭa',
    shortName: 'marbūṭa',
    nameAr: 'تاء مربوطة',
    latin: ['a'],
    sound: 'Le « a » final des noms féminins.',
    note: 'Exemple : الخضرة, l-khodra.',
    connectsNext: false,
    joinsPrev: true,
    endOnly: true,
    group: 'special',
  },
  {
    id: 'maqsura',
    char: 'ى',
    nameFr: 'alif maqṣūra',
    shortName: 'maqṣūra',
    nameAr: 'ألف مقصورة',
    latin: ['a'],
    sound: 'Un « a » final écrit comme un yā sans points.',
    connectsNext: false,
    joinsPrev: true,
    endOnly: true,
    group: 'special',
  },
  {
    id: 'hamza',
    char: 'ء',
    nameFr: 'hamza',
    nameAr: 'همزة',
    latin: [],
    sound: 'Un coup de glotte.',
    connectsNext: false,
    joinsPrev: false,
    group: 'special',
  },
  {
    id: 'lamalif',
    char: 'لا',
    nameFr: 'lām-alif',
    latin: ['la'],
    sound: 'ل suivi de ا s’écrit toujours لا.',
    connectsNext: false,
    joinsPrev: true,
    group: 'special',
  },
];

/** The six base letters that never join the next one (ا د ذ ر ز و). */
export const NON_JOINING_BASE = LETTERS.filter((l) => l.group === 'base' && !l.connectsNext);

/** Letters that differ only by their dots (detail sheet: tap one to switch). */
export const FAMILIES: readonly (readonly string[])[] = [
  ['ba', 'ta', 'tha', 'nun', 'ya'],
  ['jim', 'hha', 'kha'],
  ['dal', 'dhal'],
  ['ra', 'zay'],
  ['sin', 'shin'],
  ['sad', 'dad'],
  ['tta', 'zza'],
  ['ayn', 'ghayn'],
  ['fa', 'qaf'],
];

export function familyOf(id: string): readonly string[] {
  return FAMILIES.find((f) => f.includes(id)) ?? [];
}

/** Hamza seats with one line on when each is used (detail sheet). */
export const HAMZA_SEATS: readonly {
  char: string;
  title: string;
  use: string;
  example: string;
  gloss: string;
}[] = [
  { char: 'أ', title: 'Sur alif', use: 'Début de mot, son « a » ou « ou ».', example: 'أنا', gloss: 'moi' },
  { char: 'إ', title: 'Sous alif', use: 'Début de mot, son « i ».', example: 'إيه', gloss: 'oui' },
  { char: 'آ', title: 'Alif madda', use: 'Coup de glotte puis « a » long.', example: 'آمين', gloss: 'amen' },
  {
    char: 'ؤ',
    title: 'Sur wāw',
    use: 'Dans le mot, près d’un son « ou ».',
    example: 'سؤال',
    gloss: 'question',
  },
  { char: 'ئ', title: 'Sur yā sans points', use: 'Près d’un son « i ».', example: 'عائلة', gloss: 'famille' },
  {
    char: 'ء',
    title: 'Seule',
    use: 'Souvent en fin de mot, après une voyelle longue.',
    example: 'مساء',
    gloss: 'soir',
  },
];

const BY_ID = new Map(LETTERS.map((l) => [l.id, l]));
const BY_CHAR = new Map(LETTERS.map((l) => [l.char, l]));
// Variants folded into the letter the learner looks up.
const ALIASES: Record<string, string> = {
  أ: 'alif',
  إ: 'alif',
  آ: 'alif',
  ٱ: 'alif',
  ؤ: 'waw',
  ئ: 'ya',
  ی: 'ya',
  ک: 'kaf',
  گ: 'gaf',
  ڢ: 'fa',
  ڧ: 'qaf',
};

export function letterById(id: string | null | undefined): ArabicLetter | undefined {
  return id ? BY_ID.get(id) : undefined;
}

/** The letter a character belongs to (أ إ آ → alif, ؤ → waw, ئ → ya). */
export function letterOf(char: string): ArabicLetter | undefined {
  const alias = ALIASES[char];
  return alias ? BY_ID.get(alias) : BY_CHAR.get(char);
}

export interface DisplayForms {
  isolated: string;
  /** `null` when the letter has no such form (ة ى: end only; ء). */
  initial: string | null;
  medial: string | null;
  final: string | null;
}

/** The four forms, drawn with tatweel as the joining stroke (بـ ـبـ ـب). */
export function displayForms(l: ArabicLetter): DisplayForms {
  const c = l.char;
  if (!l.joinsPrev) return { isolated: c, initial: null, medial: null, final: null };
  if (l.endOnly) return { isolated: c, initial: null, medial: null, final: TATWEEL + c };
  if (!l.connectsNext) return { isolated: c, initial: c, medial: TATWEEL + c, final: TATWEEL + c };
  return { isolated: c, initial: c + TATWEEL, medial: TATWEEL + c + TATWEEL, final: TATWEEL + c };
}
