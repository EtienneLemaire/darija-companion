import { describe, expect, it } from 'vitest';
import { lookupKey, normalizeArabic } from '../../src/domain/translit/key';

describe('lookupKey (plan §1 table)', () => {
  it('ش: ch, sh and x share one key', () => {
    expect(lookupKey('chrb')).toBe(lookupKey('shrb'));
    expect(lookupKey('xrb')).toBe(lookupKey('chrb'));
    expect(lookupKey('shra')).toBe('chra');
  });

  it('ق: q and 9 share one key', () => {
    expect(lookupKey('qahwa')).toBe(lookupKey('9ahwa'));
  });

  it('خ: kh and 5 share one key', () => {
    expect(lookupKey('khodra')).toBe(lookupKey('5odra'));
  });

  it('ه: h and 8 share one key', () => {
    expect(lookupKey('m3aha')).toBe(lookupKey('m3a8a'));
  });

  it('emphatic capitals are lower-cased', () => {
    expect(lookupKey('khDra')).toBe(lookupKey('khdra'));
    expect(lookupKey('DaSr')).toBe('dasr');
  });

  it('ou / u / o share one key', () => {
    expect(lookupKey('flous')).toBe(lookupKey('flos'));
    expect(lookupKey('sukkar')).toBe(lookupKey('sokar'));
  });

  it('drops the schwa e', () => {
    expect(lookupKey('dkhel')).toBe(lookupKey('dkhl'));
  });

  it('collapses doubled letters', () => {
    expect(lookupKey('bzzaf')).toBe(lookupKey('bzaf'));
  });

  it('ignores case, accents, hyphens and punctuation', () => {
    expect(lookupKey('L-Flous!')).toBe('lflos');
    expect(lookupKey('marché')).toBe(lookupKey('march'));
  });
});

describe('normalizeArabic', () => {
  it('strips tashkeel, tatweel and punctuation, keeps hamza and ة', () => {
    expect(normalizeArabic('الفُلُوس')).toBe('الفلوس');
    expect(normalizeArabic('بـــزاف!')).toBe('بزاف');
    expect(normalizeArabic('بغيت واحد أتاي، عافاك.')).toBe('بغيت واحد أتاي عافاك');
    expect(normalizeArabic('قهوة')).toBe('قهوة');
  });
});
