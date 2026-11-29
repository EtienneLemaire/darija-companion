import { describe, expect, it } from 'vitest';
import { spellingHints, tokenise } from '../../src/domain/pronunciation/spelling';

const texts = (latin: string) => tokenise(latin).map((u) => u.text);

describe('spellingHints', () => {
  it('mmi: initial continuant geminate, onset interval, checked', () => {
    const h = spellingHints('mmi');
    expect(h.geminates).toEqual([
      { text: 'mm', interval: 0, kind: 'continuant', atStart: true, checkable: true },
    ]);
    expect(h.vowelGroups).toBe(1);
    expect(h.clusters).toEqual([]);
  });

  it('3llem: the geminate after a consonant carries an unwritten vowel → interval 1', () => {
    const h = spellingHints('3llem');
    expect(h.geminates.map((g) => [g.text, g.interval])).toEqual([['ll', 1]]);
    expect(h.vowelGroups).toBe(2);
  });

  it('kteb: an initial cluster', () => {
    const h = spellingHints('kteb');
    expect(h.clusters).toEqual([{ text: 'kt', interval: 0 }]);
    expect(h.geminates).toEqual([]);
    expect(h.vowelGroups).toBe(1);
  });

  it('ma fhemtsh: clusters per word, with their intervals', () => {
    const h = spellingHints('ma fhemtsh');
    expect(h.clusters).toEqual([
      { text: 'fh', interval: 1 },
      { text: 'mtsh', interval: 2 },
    ]);
    expect(h.vowelGroups).toBe(2);
  });

  it('l-lil: the hyphen is dropped, the assimilated article shows its geminate', () => {
    expect(spellingHints('l-lil').geminates.map((g) => g.text)).toEqual(['ll']);
  });

  it('bghit tkhdem: a geminate across a space; clusters stay within a word', () => {
    const h = spellingHints('bghit tkhdem');
    expect(h.geminates).toEqual([{ text: 'tt', interval: 1, kind: 'stop', atStart: false, checkable: true }]);
    expect(h.clusters).toEqual([
      { text: 'bgh', interval: 0 },
      { text: 'tkhd', interval: 1 },
    ]);
  });

  it('an initial stop geminate is not checked', () => {
    expect(spellingHints('tteffa7').geminates[0]).toMatchObject({
      kind: 'stop',
      atStart: true,
      checkable: false,
    });
  });

  it('digraphs, digits and ou', () => {
    expect(texts('shkhghch')).toEqual(['sh', 'kh', 'gh', 'ch']);
    expect(texts('3a7a9a5')).toEqual(['3', 'a', '7', 'a', '9', 'a', '5']);
    expect(
      tokenise('zoujou')
        .filter((u) => u.vowel)
        .map((u) => u.text),
    ).toEqual(['ou', 'ou']);
    expect(spellingHints('shshi').geminates.map((g) => g.text)).toEqual(['shsh']);
  });

  it('punctuation and case are ignored', () => {
    expect(spellingHints('Fin kayn l-7mmam ?').geminates.map((g) => g.text)).toEqual(['mm']);
  });
});
