import { describe, expect, it } from 'vitest';
import { hintFor } from '../../src/domain/hint';

describe('hintFor', () => {
  it('word: first letter, a dot per remaining letter', () => {
    expect(hintFor('flous')).toEqual({
      text: 'f····',
      caption: '5 lettres',
      ariaLabel: 'Indice : commence par f, 5 lettres',
    });
  });
  it('hyphenated word keeps the separator', () => {
    expect(hintFor('l-flous').text).toBe('l-·····');
    expect(hintFor('l-flous').caption).toBe('6 lettres');
  });
  it('verb: on the māḍī the caller passes', () => {
    expect(hintFor('bgha').text).toBe('b···');
  });
  it('sentence: first letter of the first word, spaces kept, word count', () => {
    const h = hintFor('Ghali bzzaf !');
    expect(h.text).toBe('G···· ····· !');
    expect(h.caption).toBe('2 mots');
  });
  it('cloze: the missing word', () => {
    expect(hintFor('atay')).toMatchObject({ text: 'a···', caption: '4 lettres' });
    expect(hintFor('a').caption).toBe('1 lettre');
  });
});
