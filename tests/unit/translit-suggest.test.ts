import { describe, expect, it } from 'vitest';
import { tokenize, splitArticle, skeletonKey, splitImperfective } from '../../src/domain/translit/morphology';
import { buildNotebookIndex } from '../../src/domain/translit/notebook';
import { rulesTransliterate } from '../../src/domain/translit/rules';
import { buildText, suggestArabic, wordCandidates } from '../../src/domain/translit/suggest';
import { fixtureLexicon } from './translit-fixture';

const lex = { lexicon: fixtureLexicon };
const first = (latin: string, src = lex) => wordCandidates(latin, src)[0];
const text = (latin: string, src: Parameters<typeof suggestArabic>[1] = lex) =>
  suggestArabic(latin, src)?.text;

describe('tokenize (§4.1)', () => {
  it('splits words and punctuation', () => {
    expect(tokenize('Bghit wa7d atay, 3afak.')).toEqual([
      { text: 'Bghit', kind: 'word' },
      { text: 'wa7d', kind: 'word' },
      { text: 'atay', kind: 'word' },
      { text: ',', kind: 'punct' },
      { text: '3afak', kind: 'word' },
      { text: '.', kind: 'punct' },
    ]);
  });

  it('keeps inner hyphens', () => {
    expect(tokenize('l-flous ?').map((t) => t.text)).toEqual(['l-flous', '?']);
  });
});

describe('punctuation', () => {
  it('converts ? , ; and attaches it to the previous word', () => {
    expect(text('Ghali bzzaf ?')).toBe('غالي بزاف؟');
    expect(text('ghali, bzaf; ghali.')).toBe('غالي، بزاف؛ غالي.');
    expect(text('ghali !')).toBe('غالي!');
  });

  it('returns null when there is no word', () => {
    expect(suggestArabic('  ?! ', lex)).toBeNull();
  });
});

describe('morphology (§4.2)', () => {
  it('whole-token lookup first', () => {
    expect(first('bghit')).toMatchObject({ arabic: 'بغيت', source: 'doda' });
  });

  it('article: l-flous → ال + فلوس, before DODa’s joined spelling', () => {
    const c = wordCandidates('l-flous', lex).map((x) => x.arabic);
    expect(c[0]).toBe('الفلوس');
    expect(c).not.toContain('لفلوس');
  });

  it('assimilated article: n-, s-, t-…', () => {
    expect(splitArticle('n-na3na3')).toEqual({ prefix: 'n', rest: 'na3na3' });
    expect(splitArticle('ch-chams')).toEqual({ prefix: 'ch', rest: 'chams' });
    expect(splitArticle('xyz-abc')).toBeNull();
    expect(splitArticle('ad-dar')).toEqual({ prefix: 'ad', rest: 'dar' });
    expect(splitArticle('esh-shta')).toEqual({ prefix: 'esh', rest: 'shta' });
    expect(first('ad-dar').arabic).toBe('الدار');
    expect(first('d-dar').arabic).toBe('الدار');
  });

  it('article with no hyphen when only the bare word is known', () => {
    expect(first('ldar').arabic).toBe('الدار');
  });

  it('joined preposition: b l-7lib → بالحليب, one word', () => {
    const s = suggestArabic('Wa7d l-qahwa b l-7lib, 3afak.', lex)!;
    expect(s.words.filter((w) => w.kind === 'word').map((w) => w.latin)).toEqual([
      'Wa7d',
      'l-qahwa',
      'b l-7lib',
      '3afak',
    ]);
    expect(s.text).toBe('واحد القهوة بالحليب، عفاك.');
  });

  it('negation: 3ndich → ماعنديش without ما; separate ma → ما', () => {
    expect(first('3ndich').arabic).toBe('عنديش');
    expect(first('ma3ndich').arabic).toBe('ماعنديش');
    expect(text('Ma 3ndich l-flous.')).toBe('ما عنديش الفلوس.');
  });

  it('imperfective ka-: kanbghi → ك + نبغي before كانبغي', () => {
    expect(splitImperfective('kanbghi')).toEqual({ prefix: 'ك', person: 'ن', stemKey: 'nbghi' });
    expect(wordCandidates('kanbghi', lex).map((c) => c.arabic)).toEqual(['كنبغي', 'كانبغي']);
  });

  it('vowel skeleton only fills remaining places', () => {
    expect(skeletonKey('sarf')).toBe('srf');
    expect(wordCandidates('s-sarf', lex).map((c) => c.arabic)).toEqual(['السارف', 'الصرف']);
  });
});

describe('letter rules fallback (§4.4)', () => {
  it('maps letters greedily', () => {
    expect(rulesTransliterate('bghit')).toBe('بغيت');
    expect(rulesTransliterate('3afak')).toBe('عافاك');
    expect(rulesTransliterate('7lib')).toBe('حليب');
    expect(rulesTransliterate('9alb')).toBe('قالب');
    expect(rulesTransliterate('chkoun')).toBe('شكون');
    expect(rulesTransliterate('khobz')).toBe('خوبز');
    expect(rulesTransliterate('jbel')).toBe('جبل');
  });

  it('hamza at the start, doubled consonants once, schwa dropped', () => {
    expect(rulesTransliterate('2ana')).toBe('أانا');
    expect(rulesTransliterate('bzzaf')).toBe('بزاف');
    expect(rulesTransliterate('dkhel')).toBe('دخل');
  });

  it('DODa capitals give emphatics inside a word', () => {
    expect(rulesTransliterate('khDra')).toBe('خضرا');
  });

  it('is used only when nothing else knows the word, and marked as estimation', () => {
    expect(first('zwin')).toMatchObject({ arabic: 'زوين', source: 'rules' });
    expect(suggestArabic('zwin', lex)!.estimated).toBe(true);
    expect(suggestArabic('zwin bzaf', lex)!.estimated).toBe(false);
  });
});

describe('notebook source (§4.3)', () => {
  const notebook = buildNotebookIndex([
    { latin: 'Bghit wa7d atay, 3afak.', arabic: 'بغيت واحد أتاي، عافاك.' },
    { latin: 'Bshhal hadi ?', arabic: 'بشحال هادي؟' },
    { latin: 'Wa7d l-qahwa b l-7lib, 3afak.', arabic: 'واحد القهوة بالحليب، عافاك.' },
  ]);
  const both = { lexicon: fixtureLexicon, notebook };

  it('splits sentences into words when the word counts match', () => {
    expect(notebook.words.get('bchal')).toEqual(['بشحال']);
    expect(notebook.words.get('3afak')).toEqual(['عافاك']);
    // b l-7lib: the article word is indexed without ب.
    expect(notebook.words.get('l7lib')).toEqual(['الحليب']);
  });

  it('beats DODa, and a candidate in both appears once, tagged notebook', () => {
    const c = wordCandidates('3afak', both);
    expect(c.map((x) => x.arabic)).toEqual(['عافاك', 'عفاك']);
    expect(c[0].source).toBe('notebook');
  });

  it('fills words DODa does not know', () => {
    expect(first('bshhal', both)).toMatchObject({ arabic: 'بشحال', source: 'notebook' });
  });

  it('returns a saved text as a whole', () => {
    const s = suggestArabic('bshhal hadi?', both)!;
    expect(s.wholeFromNotebook).toBe(true);
    expect(s.text).toBe('بشحال هادي؟');
  });

  it('builds a new sentence from notebook words', () => {
    expect(text('3afak, bghit atay', both)).toBe('عافاك، بغيت أتاي');
  });
});

describe('buildText', () => {
  it('uses the chosen candidate per position', () => {
    const s = suggestArabic('3afak', lex)!;
    expect(buildText(s.words, [1])).toBe('عافاك');
  });
});
