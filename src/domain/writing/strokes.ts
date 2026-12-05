// How each letter is drawn by hand: its body (the letter without dots), then its dots.
import { familyOf, letterById } from '../arabic/letters';

export type DotPlace = 'dessus' | 'dessous' | 'dedans';

export interface LetterStrokes {
  /** The body alone, without dots (ٮ for ب ت ث). */
  body: string;
  /** How to draw the body, in one sentence. */
  bodyHow: string;
  dots: number;
  place?: DotPlace;
}

const BOAT = 'un bateau plat, tracé de droite à gauche, posé sur la ligne.';
const HOOK = 'un petit trait vers la gauche, puis une grande courbe qui revient sous la ligne.';

const S: Record<string, LetterStrokes> = {
  alif: { body: 'ا', bodyHow: 'un trait droit, de haut en bas.', dots: 0 },
  ba: { body: 'ٮ', bodyHow: BOAT, dots: 1, place: 'dessous' },
  ta: { body: 'ٮ', bodyHow: BOAT, dots: 2, place: 'dessus' },
  tha: { body: 'ٮ', bodyHow: BOAT, dots: 3, place: 'dessus' },
  nun: {
    body: 'ں',
    bodyHow: 'une coupe ronde, tracée de droite à gauche, qui passe sous la ligne.',
    dots: 1,
    place: 'dessus',
  },
  ya: {
    body: 'ى',
    bodyHow: 'une boucle qui plonge sous la ligne et revient vers la droite.',
    dots: 2,
    place: 'dessous',
  },
  jim: { body: 'ح', bodyHow: HOOK, dots: 1, place: 'dedans' },
  hha: { body: 'ح', bodyHow: HOOK, dots: 0 },
  kha: { body: 'ح', bodyHow: HOOK, dots: 1, place: 'dessus' },
  dal: { body: 'د', bodyHow: 'un petit angle : un trait qui descend, puis la base vers la gauche.', dots: 0 },
  dhal: {
    body: 'د',
    bodyHow: 'un petit angle : un trait qui descend, puis la base vers la gauche.',
    dots: 1,
    place: 'dessus',
  },
  ra: { body: 'ر', bodyHow: 'une courbe courte qui glisse sous la ligne.', dots: 0 },
  zay: { body: 'ر', bodyHow: 'une courbe courte qui glisse sous la ligne.', dots: 1, place: 'dessus' },
  sin: { body: 'س', bodyHow: 'trois petites dents, puis une coupe ronde sous la ligne.', dots: 0 },
  shin: {
    body: 'س',
    bodyHow: 'trois petites dents, puis une coupe ronde sous la ligne.',
    dots: 3,
    place: 'dessus',
  },
  sad: { body: 'ص', bodyHow: 'une boucle couchée, puis une coupe ronde sous la ligne.', dots: 0 },
  dad: {
    body: 'ص',
    bodyHow: 'une boucle couchée, puis une coupe ronde sous la ligne.',
    dots: 1,
    place: 'dessus',
  },
  tta: {
    body: 'ط',
    bodyHow: 'une boucle couchée sur la ligne, puis le trait droit, de haut en bas.',
    dots: 0,
  },
  zza: {
    body: 'ط',
    bodyHow: 'une boucle couchée sur la ligne, puis le trait droit, de haut en bas.',
    dots: 1,
    place: 'dessus',
  },
  ayn: { body: 'ع', bodyHow: 'une petite tête ouverte, puis une grande courbe sous la ligne.', dots: 0 },
  ghayn: {
    body: 'ع',
    bodyHow: 'une petite tête ouverte, puis une grande courbe sous la ligne.',
    dots: 1,
    place: 'dessus',
  },
  fa: {
    body: 'ڡ',
    bodyHow: 'une petite boucle, puis un bateau plat sur la ligne.',
    dots: 1,
    place: 'dessus',
  },
  qaf: {
    body: 'ٯ',
    bodyHow: 'une petite boucle, puis une coupe ronde sous la ligne.',
    dots: 2,
    place: 'dessus',
  },
  kaf: {
    body: 'ك',
    bodyHow: 'un grand angle posé sur la ligne, puis le petit trait ondulé à l’intérieur.',
    dots: 0,
  },
  lam: { body: 'ل', bodyHow: 'un trait de haut en bas, puis une coupe ronde sous la ligne.', dots: 0 },
  mim: { body: 'م', bodyHow: 'une petite boucle sur la ligne, puis une queue qui descend.', dots: 0 },
  ha: { body: 'ه', bodyHow: 'une boucle ronde et fermée.', dots: 0 },
  waw: { body: 'و', bodyHow: 'une petite boucle, puis une queue qui descend sous la ligne.', dots: 0 },
  gaf: {
    body: 'ك',
    bodyHow: 'le corps du ك : un grand angle posé sur la ligne.',
    dots: 3,
    place: 'dessus',
  },
  ve: {
    body: 'ڡ',
    bodyHow: 'le corps du ف : une petite boucle, puis un bateau plat.',
    dots: 3,
    place: 'dessus',
  },
};

export function strokesOf(id: string): LetterStrokes | undefined {
  return S[id];
}

const PLACE: Record<DotPlace, string> = { dessus: 'au-dessus', dessous: 'en dessous', dedans: 'dedans' };
const NUM = ['', 'un', 'deux', 'trois'];

/** « un point au-dessus », « deux points en dessous », « pas de point ». */
export function dotsPhrase(id: string): string {
  const st = S[id];
  if (!st || st.dots === 0 || !st.place) return 'pas de point';
  return `${NUM[st.dots]} point${st.dots > 1 ? 's' : ''} ${PLACE[st.place]}`;
}

/** « 1 dessus », « 2 dessous », « aucun » (compact label under a glyph). */
export function dotsShort(id: string): string {
  const st = S[id];
  if (!st || st.dots === 0 || !st.place) return 'aucun point';
  return `${st.dots} ${st.place}`;
}

/** The ordered strokes shown on « Découvrir une lettre »: body, then dots if any. */
export function strokeSteps(id: string): { glyph: string; text: string }[] {
  const st = S[id];
  const l = letterById(id);
  if (!st || !l) return [];
  if (st.dots === 0) return [{ glyph: l.char, text: `D’un seul geste : ${st.bodyHow}` }];
  const dots = dotsPhrase(id);
  return [
    { glyph: st.body, text: `Le corps : ${st.bodyHow}` },
    {
      glyph: l.char,
      text: `${dots.charAt(0).toUpperCase()}${dots.slice(1)}, ajouté${st.dots > 1 ? 's' : ''} une fois le corps fini.`,
    },
  ];
}

/** What to look at after « Comparer au modèle ». */
export function judgeQuestion(id: string): string {
  const st = S[id];
  if (!st || st.dots === 0)
    return 'La forme est-elle la même que le modèle ? Les proportions sont-elles proches ?';
  return `La forme est-elle la même que le modèle ? As-tu bien ${dotsPhrase(id)} ?`;
}

/** Letters easily mixed up with this one: same body, other dots (ALPHABET's families). */
export function lookAlikes(id: string): string[] {
  return [...familyOf(id)];
}
