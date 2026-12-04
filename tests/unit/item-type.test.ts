import { describe, expect, it } from 'vitest';
import { inferItemType, looksLikeSentence } from '../../src/domain/itemType';

describe('Quick Add type inference', () => {
  it('keeps words and compounds as words', () => {
    expect(inferItemType('cher', 'ghali')).toBe('word');
    expect(inferItemType('pomme de terre', 'btata')).toBe('word');
    expect(inferItemType('salle de bain', 'bit l-ma')).toBe('word');
    expect(inferItemType('', '')).toBe('word');
    expect(inferItemType('vouloir', 'bgha')).toBe('word'); // verbs are never inferred
  });

  it('spots sentences by final punctuation or length', () => {
    expect(inferItemType("C'est combien ?", '')).toBe('sentence');
    expect(inferItemType('', 'Bshhal hadi?')).toBe('sentence');
    expect(inferItemType('', 'ana ma fhemtsh walo')).toBe('sentence');
    expect(inferItemType('je veux du thé', '')).toBe('sentence');
    expect(looksLikeSentence('', 'wakha.')).toBe(true);
    expect(looksLikeSentence('', 'شنو هادا؟')).toBe(true);
  });
});
