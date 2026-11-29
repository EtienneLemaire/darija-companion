import { describe, expect, it } from 'vitest';
import { normalizeEnglish } from '../../src/domain/dictionary/normalize';

describe('normalizeEnglish (DICTIONARY_PLAN.md §4.1)', () => {
  it('lower-cases, trims, collapses spaces and strips a leading to / the / a / an', () => {
    expect(normalizeEnglish('To Eat')).toBe('eat');
    expect(normalizeEnglish('  the   dog ')).toBe('dog');
    expect(normalizeEnglish('a cat')).toBe('cat');
    expect(normalizeEnglish('an apple')).toBe('apple');
    expect(normalizeEnglish('go   out')).toBe('go out');
  });

  it('strips punctuation but keeps the apostrophe inside a word, ’ counting as \'', () => {
    expect(normalizeEnglish('eat!')).toBe('eat');
    expect(normalizeEnglish('don’t')).toBe("don't");
    expect(normalizeEnglish("don't")).toBe("don't");
    expect(normalizeEnglish('"dog"')).toBe('dog');
    expect(normalizeEnglish("'tea'")).toBe('tea');
  });

  it('keeps a lone particle and only strips the first one', () => {
    expect(normalizeEnglish('to')).toBe('to');
    expect(normalizeEnglish('a')).toBe('a');
    expect(normalizeEnglish('to the top')).toBe('the top');
  });
});
