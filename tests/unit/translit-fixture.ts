import { lookupKey } from '../../src/domain/translit/key';
import type { Lexicon } from '../../src/domain/translit/types';

/** A tiny hand-made lexicon (the real 2 MB file isn't loaded in tests). Keys built with lookupKey. */
const entries: Array<[string, string[]]> = [
  ['flous', ['فلوس']],
  ['l-flous', ['لفلوس', 'الفلوس']],
  ['ma', ['ما', 'ماء']],
  ['ma3ndich', ['ماعنديش']],
  ['3afak', ['عفاك', 'عافاك']],
  ['bghit', ['بغيت']],
  ['wa7d', ['واحد']],
  ['atay', ['أتاي']],
  ['qahwa', ['قهوة']],
  ['7lib', ['حليب']],
  ['kanbghi', ['كانبغي']],
  ['nbghi', ['نبغي']],
  ['srf', ['صرف']],
  ['sarf', ['سارف']],
  ['ghali', ['غالي']],
  ['bzaf', ['بزاف']],
  ['dar', ['دار']],
];

export const fixtureLexicon: Lexicon = {
  v: 1,
  doda: 'test',
  words: Object.fromEntries(entries.map(([latin, ar]) => [lookupKey(latin), ar])),
};
