import { describe, expect, it } from 'vitest';
import { buildDictionary, mudariFromHowa, orderSpellings, type CsvFile } from '../../src/domain/dictionary/build';

const row = (eng: string, darija_ar: string, ...variants: string[]) => ({
  ...Object.fromEntries(variants.map((v, i) => [`n${i + 1}`, v])),
  darija_ar,
  eng,
});

/** A few DODa rows, shaped like the real CSV files. */
const FIXTURE: CsvFile[] = [
  { path: 'semantic categories/animals.csv', rows: [row('dog', 'كلب', 'klb', 'kalb', 'kelb'), row('bear', 'دبّ', 'dobb', 'dob')] },
  { path: 'semantic categories/malenames.csv', rows: [{ name: 'aala', darija_name: 'علاء' }] },
  { path: 'semantic categories/femalenames.csv', rows: [row('name', 'عفاف', 'aafaf')] },
  { path: 'syntactic categories/nouns.csv', rows: [row('dog', 'كلب', 'kelb'), row('Water', 'ماء', 'ma')] },
  {
    path: 'syntactic categories/verbs.csv',
    rows: [
      row('eat', 'كلا', 'kla'),
      row('bear', 'تحمّل', 't7mmel'),
      row('write', 'كتب', 'ktb', 'kteb'),
      row('read', 'قرا', '9ra'),
      row('go out', 'خرج', '5rej'),
      row('fly', 'طار', 'Tar'),
    ],
  },
  {
    path: 'syntactic categories/conjug_present.csv',
    rows: [
      { root: 'kla', howa: 'kayakol' },
      { root: 'kteb', howa: 'taykteb' },
      { root: '9ra', howa: 'kay9ra' },
      { root: 'khrej', howa: 'kaykhrej' },
    ],
  },
];

const build = () => buildDictionary(FIXTURE, 'sha').dictionary;
const find = (en: string) => {
  const d = build();
  return (d.index[en] ?? []).map((i) => d.entries[i]);
};

describe('dictionary build (DICTIONARY_PLAN.md §3)', () => {
  it('merges the same Arabic + gloss across files, spellings combined', () => {
    const dogs = find('dog');
    expect(dogs).toHaveLength(1);
    expect(dogs[0].latin.sort()).toEqual(['kalb', 'kelb', 'klb']);
    expect(dogs[0].ar).toBe('كلب');
    // The syntactic list gives the part of speech; the theme comes from the semantic list.
    expect(dogs[0].pos).toBe('noun');
    expect(dogs[0].theme).toBe('animals');
  });

  it('keeps homographs apart', () => {
    const bears = find('bear');
    expect(bears.map((e) => [e.latin[0], e.pos])).toEqual([
      ['t7mmel', 'verb'],
      ['dobb', 'noun'],
    ]);
  });

  it('excludes the name lists', () => {
    const all = build().entries;
    expect(all.some((e) => e.ar === 'علاء' || e.ar === 'عفاف')).toBe(false);
  });

  it('keys glosses through the English normaliser', () => {
    expect(find('water')[0].latin).toEqual(['ma']);
    expect(find('go out')[0].latin[0]).toBe('khrej');
  });

  it('finds the muḍāriʿ from conjug_present (howa without ka- / ta-)', () => {
    expect(mudariFromHowa('kayakol')).toBe('yakol');
    expect(mudariFromHowa('taykteb')).toBe('ykteb');
    expect(mudariFromHowa('kaychrb')).toBe('ychrb');
    expect(mudariFromHowa('kay9ra')).toBe('yqra');
    expect(find('eat')[0].mudari).toBe('yakol');
    expect(find('write')[0].mudari).toBe('ykteb');
    // Joined through the lookup key: 5rej ↔ khrej.
    expect(find('go out')[0].mudari).toBe('ykhrej');
  });

  it('leaves a verb without a match without a muḍāriʿ and lists it', () => {
    const { dictionary, stats } = buildDictionary(FIXTURE, 'sha');
    const fly = dictionary.entries[dictionary.index.fly[0]];
    expect(fly.mudari).toBeUndefined();
    expect(stats.unmatchedVerbs).toEqual(['t7mmel', 'Tar']);
    expect(stats.verbs).toBe(6);
  });
});

describe('default spelling (§3.4)', () => {
  it('prefers no digit other than 3 / 7', () => {
    expect(orderSpellings(['d5el', 'dkhel'])[0]).toBe('dkhel');
    expect(orderSpellings(['3la', '7ta'])[0]).toBe('3la');
  });

  it('then a written vowel between consonants, then DODa order', () => {
    expect(orderSpellings(['klb', 'kelb'])).toEqual(['kelb', 'klb']);
    expect(orderSpellings(['klb', 'kalb', 'kelb'])).toEqual(['kalb', 'klb', 'kelb']);
  });

  it('maps 9 / 5 / 8 on the default only, unless a variant already gives that form', () => {
    expect(orderSpellings(['9ra'])).toEqual(['qra', '9ra']);
    expect(orderSpellings(['5obz', 'khobz'])).toEqual(['khobz', '5obz']);
    expect(orderSpellings(['8awa'])).toEqual(['hawa', '8awa']);
    // ch is not rewritten (French loanwords).
    expect(orderSpellings(['chreb'])).toEqual(['chreb']);
  });

  it('applies to built entries', () => {
    expect(find('read')[0].latin).toEqual(['qra', '9ra']);
    expect(find('write')[0].latin[0]).toBe('kteb');
  });
});
