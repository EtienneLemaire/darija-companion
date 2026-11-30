import { describe, expect, it } from 'vitest';
import { verbHeadword, verbHeadwordArabic } from '../../src/domain/verbs';
import { itemsRepo } from '../../src/data';

describe('verb headword (māḍī / muḍāriʿ)', () => {
  it('pairs the accompli with the inaccompli at howa, or keeps the headword alone', () => {
    expect(verbHeadword('kteb', { latin: 'ykteb' })).toBe('kteb / ykteb');
    expect(verbHeadword('kteb')).toBe('kteb');
    expect(verbHeadwordArabic('كتب', { latin: 'ykteb', arabic: 'يكتب' })).toBe('كتب / يكتب');
    expect(verbHeadwordArabic('كتب', { latin: 'ykteb' })).toBe('كتب');
    expect(verbHeadwordArabic(undefined, { latin: 'ykteb', arabic: 'يكتب' })).toBeUndefined();
  });

  it('the library returns the muḍāriʿ of the verbs listed', async () => {
    const kteb = await itemsRepo.create({
      type: 'verb',
      french: 'écrire',
      darijaLatin: 'kteb',
      verbForms: [
        { tense: 'accompli', person: 'howa', darijaLatin: 'kteb' },
        { tense: 'inaccompli', person: 'hiya', darijaLatin: 'tkteb' },
        { tense: 'inaccompli', person: 'howa', darijaLatin: 'ykteb' },
      ],
    });
    const fhem = await itemsRepo.create({ type: 'verb', french: 'comprendre', darijaLatin: 'fhem' });
    const lib = await itemsRepo.library('', { type: 'verb' });
    expect(lib.mudari.get(kteb.id)).toEqual({ latin: 'ykteb', arabic: undefined });
    expect(lib.mudari.has(fhem.id)).toBe(false);
  });
});
