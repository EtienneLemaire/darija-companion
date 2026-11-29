import { describe, expect, it } from 'vitest';
import { itemsRepo } from '../../src/data';
import { loadSampleData } from '../../src/data/devSeed';
import { contextualForms } from '../../src/domain/arabic/forms';
import {
  displayForms,
  LETTERS,
  letterById,
  letterOf,
  NON_JOINING_BASE,
} from '../../src/domain/arabic/letters';

const formsOf = (word: string) => contextualForms(word).map((l) => `${l.char}:${l.form}`);

describe('letters', () => {
  it('has the 28 base letters, unique ids and chars, and six non-joiners', () => {
    expect(LETTERS.filter((l) => l.group === 'base')).toHaveLength(28);
    expect(new Set(LETTERS.map((l) => l.id)).size).toBe(LETTERS.length);
    expect(new Set(LETTERS.map((l) => l.char)).size).toBe(LETTERS.length);
    expect(NON_JOINING_BASE.map((l) => l.char).join('')).toBe('ادذرزو');
  });

  it('draws the four forms with tatweel', () => {
    expect(displayForms(letterById('ayn')!)).toEqual({
      isolated: 'ع',
      initial: 'عـ',
      medial: 'ـعـ',
      final: 'ـع',
    });
    expect(displayForms(letterById('dal')!)).toEqual({
      isolated: 'د',
      initial: 'د',
      medial: 'ـد',
      final: 'ـد',
    });
    expect(displayForms(letterById('marbuta')!)).toEqual({
      isolated: 'ة',
      initial: null,
      medial: null,
      final: 'ـة',
    });
  });

  it('folds hamza seats into their letter', () => {
    expect(letterOf('أ')?.id).toBe('alif');
    expect(letterOf('إ')?.id).toBe('alif');
    expect(letterOf('ؤ')?.id).toBe('waw');
    expect(letterOf('ء')?.id).toBe('hamza');
    expect(letterOf('x')).toBeUndefined();
  });
});

describe('contextualForms', () => {
  it('follows the joining rules', () => {
    expect(formsOf('الفلوس')).toEqual([
      'ا:isolated',
      'ل:initial',
      'ف:medial',
      'ل:medial',
      'و:final',
      'س:isolated',
    ]);
    expect(formsOf('عافاك')).toEqual(['ع:initial', 'ا:final', 'ف:initial', 'ا:final', 'ك:isolated']);
    expect(formsOf('بغيت')).toEqual(['ب:initial', 'غ:medial', 'ي:medial', 'ت:final']);
    expect(formsOf('دار')).toEqual(['د:isolated', 'ا:isolated', 'ر:isolated']);
  });

  it('splits words on spaces and punctuation and skips tashkeel', () => {
    expect(formsOf('بَغيت واحد')).toEqual([
      'ب:initial',
      'غ:medial',
      'ي:medial',
      'ت:final',
      'و:isolated',
      'ا:isolated',
      'ح:initial',
      'د:final',
    ]);
    expect(contextualForms('بَغ')[1].index).toBe(2);
  });

  it('hamza joins neither side', () => {
    expect(formsOf('مساء')).toEqual(['م:initial', 'س:medial', 'ا:final', 'ء:isolated']);
  });
});

describe('itemsRepo.withArabicLetter', () => {
  it('finds sample words with the form the letter takes', async () => {
    await loadSampleData();
    const ayn = await itemsRepo.withArabicLetter('ع');
    const afak = ayn.find((e) => e.item.darijaArabic?.includes('عافاك'));
    expect(afak?.form).toBe('initial');
    expect(afak && afak.item.darijaArabic!.slice(afak.index, afak.index + afak.length)).toBe('ع');

    const lamAlif = await itemsRepo.withArabicLetter('لا');
    expect(lamAlif.every((e) => e.item.darijaArabic!.slice(e.index, e.index + 2) === 'لا')).toBe(true);
    expect(await itemsRepo.withArabicLetter('x')).toEqual([]);
  });
});
