import { describe, expect, it } from 'vitest';
import { itemsRepo } from '../../src/data';
import {
  arabicDigits,
  NUMBER_GROUPS,
  numberByValue,
  numberParts,
  randomPrice,
  ryalLine,
  sayNumber,
  sayRyal,
} from '../../src/domain/numbers';

describe('numbers table', () => {
  it('has the four groups of the design, each number once', () => {
    expect(NUMBER_GROUPS.map((g) => g.label)).toEqual(['0–10', '11–19', 'Dizaines', 'Grands']);
    const all = NUMBER_GROUPS.flatMap((g) => g.numbers.map((n) => n.n));
    expect(new Set(all).size).toBe(all.length);
    expect(numberByValue(15)?.latin).toBe('khmstash');
    expect(numberByValue(4242)).toBeUndefined();
  });

  it('writes Arabic-Indic digits', () => {
    expect(arabicDigits(0)).toBe('٠');
    expect(arabicDigits(2025)).toBe('٢٠٢٥');
  });
});

describe('numberParts / sayNumber', () => {
  it('says units, teens and tens', () => {
    expect(sayNumber(0)).toBe('sifr');
    expect(sayNumber(7)).toBe('sb3a');
    expect(sayNumber(10)).toBe('3shra');
    expect(sayNumber(14)).toBe('rb3tash');
    expect(sayNumber(40)).toBe('rb3in');
  });

  it('puts the unit before the ten, joined by u', () => {
    expect(numberParts(35)).toEqual([
      { word: 'khamsa', value: 5 },
      { word: 'tlatin', value: 30 },
    ]);
    expect(sayNumber(23)).toBe('tlata u 3shrin');
  });

  it('says hundreds with mya, mitin and the short forms', () => {
    expect(sayNumber(100)).toBe('mya');
    expect(sayNumber(200)).toBe('mitin');
    expect(sayNumber(500)).toBe('khms mya');
    expect(sayNumber(135)).toBe('mya u khamsa u tlatin');
    expect(sayNumber(312)).toBe('tlt mya u tnash');
    expect(sayNumber(999)).toBe('ts3 mya u tes3a u tes3in');
  });

  it('refuses what it cannot build', () => {
    expect(() => numberParts(1000)).toThrow(RangeError);
    expect(() => numberParts(-1)).toThrow(RangeError);
    expect(() => numberParts(2.5)).toThrow(RangeError);
  });
});

describe('ryal', () => {
  it('converts dirhams to ryal (×20), in words up to 999', () => {
    expect(ryalLine(35)).toBe('35 dh = 700 ryal : sb3 mya ryal');
    expect(ryalLine(50)).toBe('50 dh = 1000 ryal');
    expect(sayRyal(25)).toBe('khms mya ryal');
    expect(sayRyal(49)).toBe('ts3 mya u tmanin ryal');
    expect(sayRyal(50)).toBe('1000 ryal');
  });

  it('draws a new practice price between 2 and 49', () => {
    expect(randomPrice(undefined, () => 0)).toBe(2);
    expect(randomPrice(undefined, () => 0.9999)).toBe(49);
    const seq = [0, 0, 0.5];
    expect(randomPrice(2, () => seq.shift()!)).toBe(26);
  });
});

describe('itemsRepo.withNumber', () => {
  const word = (french: string, darijaLatin: string, extra = {}) => ({
    type: 'word' as const,
    french,
    darijaLatin,
    ...extra,
  });

  it('finds notebook items with the number as a whole word, in any usual spelling', async () => {
    const five = await itemsRepo.create(word('cinq dirhams', 'khamsa d drahm'));
    await itemsRepo.create(word('cinquante', 'khamsin'));
    const sixteen = await itemsRepo.create(word('seize', 'settash'));
    const sentence = await itemsRepo.create({
      type: 'sentence',
      french: 'Cinq minutes',
      darijaLatin: 'xi khms dqayq',
      verified: false,
    });
    const arabicOnly = await itemsRepo.create(word('cinq', 'x', { darijaArabic: 'خمسة' }));

    const found = await itemsRepo.withNumber(numberByValue(5)!);
    expect(found.map((i) => i.id).sort()).toEqual([five.id, sentence.id, arabicOnly.id].sort());
    expect(found.at(-1)?.id).toBe(sentence.id);

    // "stta" (6) must not catch "settash" (16).
    expect(await itemsRepo.withNumber(numberByValue(6)!)).toEqual([]);
    expect((await itemsRepo.withNumber(numberByValue(16)!)).map((i) => i.id)).toEqual([sixteen.id]);

    await itemsRepo.archive(five.id);
    expect((await itemsRepo.withNumber(numberByValue(5)!)).map((i) => i.id)).not.toContain(five.id);
  });

  it('matches a two-word number written in one word', async () => {
    const item = await itemsRepo.create(word('trois cents', 'tltmya'));
    expect((await itemsRepo.withNumber(numberByValue(300)!)).map((i) => i.id)).toEqual([item.id]);
  });
});
