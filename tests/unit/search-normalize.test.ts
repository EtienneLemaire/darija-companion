import { describe, expect, it } from 'vitest';
import {
  buildSearchTokens,
  collapseDoubles,
  duplicateKey,
  matchesQuery,
  normalizeChars,
  queryTerms,
} from '../../src/domain/search-normalize';

const finds = (stored: string | string[], query: string) =>
  matchesQuery(buildSearchTokens(Array.isArray(stored) ? stored : [stored]), queryTerms(query));

describe('normalizeChars', () => {
  it('lower-cases and strips French accents', () => {
    expect(normalizeChars('Marché Œuvre Çà')).toBe('marche oeuvre ca');
  });

  it('strips Arabic tashkeel and tatweel', () => {
    expect(normalizeChars('الفُلُوس')).toBe('الفلوس');
    expect(normalizeChars('بـــزاف')).toBe('بزاف');
  });

  it('normalises alef forms, alef maqsura and ta marbuta', () => {
    expect(normalizeChars('أتاي')).toBe('اتاي');
    expect(normalizeChars('إسم آخر')).toBe('اسم اخر');
    expect(normalizeChars('مقهى')).toBe('مقهي');
    expect(normalizeChars('قهوة')).toBe('قهوه');
  });
});

describe('collapseDoubles', () => {
  it('collapses repeated letters', () => {
    expect(collapseDoubles('bzzaf')).toBe('bzaf');
    expect(collapseDoubles('sukkar')).toBe('sukar');
    expect(collapseDoubles('n-na3na3')).toBe('n-na3na3');
  });
});

describe('search matching', () => {
  it('ignores accents both ways', () => {
    expect(finds('le marché', 'marche')).toBe(true);
    expect(finds('le marche', 'marché')).toBe(true);
    expect(finds('les légumes', 'LEGUMES')).toBe(true);
  });

  it('matches l-flous, lflous and l flous interchangeably', () => {
    expect(finds('l-flous', 'lflous')).toBe(true);
    expect(finds('l-flous', 'l flous')).toBe(true);
    expect(finds('l-flous', 'flous')).toBe(true);
    expect(finds('l-flous', 'l-flous')).toBe(true);
    expect(finds('l flous', 'lflous')).toBe(true);
    expect(finds('lflous', 'l-flous')).toBe(true);
  });

  it('handles French apostrophes', () => {
    expect(finds("l'argent", 'argent')).toBe(true);
    expect(finds("l'argent", "l'argent")).toBe(true);
    expect(finds('l’argent', "l'argent")).toBe(true);
    expect(finds("l'argent", 'largent')).toBe(true);
  });

  it('keeps 3/7/9/2 as letters', () => {
    expect(finds('3afak', '3afak')).toBe(true);
    expect(finds('7lib', '7li')).toBe(true);
    expect(finds('Ma 3ndich l-flous.', '3ndich')).toBe(true);
    expect(finds('3afak', 'afak')).toBe(false);
  });

  it('matches doubled / single letters both ways', () => {
    expect(finds('bzzaf', 'bzaf')).toBe(true);
    expect(finds('bzaf', 'bzzaf')).toBe(true);
    expect(finds('Ghali bzzaf !', 'bzzaf')).toBe(true);
  });

  it('matches prefixes (partial typing)', () => {
    expect(finds('l-khodra', 'kho')).toBe(true);
    expect(finds('les légumes', 'lég')).toBe(true);
    expect(finds('الفلوس', 'الف')).toBe(true);
  });

  it('matches Arabic regardless of diacritics and hamza forms', () => {
    expect(finds('الفُلُوس', 'الفلوس')).toBe(true);
    expect(finds('الفلوس', 'الفُلُوس')).toBe(true);
    expect(finds('أتاي', 'اتاي')).toBe(true);
    expect(finds('قهوة', 'قهوه')).toBe(true);
    expect(finds('بشحال هادي؟', 'هادي')).toBe(true);
  });

  it('requires every query word (AND)', () => {
    expect(finds('Bghit wa7d atay, 3afak.', 'atay 3afak')).toBe(true);
    expect(finds('Bghit wa7d atay, 3afak.', 'atay qahwa')).toBe(false);
  });

  it('does not match unrelated text', () => {
    expect(finds('ghali', 'rkhis')).toBe(false);
  });

  it('ignores punctuation in queries', () => {
    expect(finds('Bshhal hadi ?', 'bshhal hadi?')).toBe(true);
    expect(queryTerms('  ?!  ')).toEqual([]);
  });
});

describe('duplicateKey', () => {
  it('treats spelling noise as the same Darija', () => {
    expect(duplicateKey('l-flous', 'dj')).toBe(duplicateKey('L flous', 'dj'));
    expect(duplicateKey('l-flous', 'dj')).toBe(duplicateKey('lflouss', 'dj'));
    expect(duplicateKey('bzzaf', 'dj')).toBe(duplicateKey('bzaf', 'dj'));
  });

  it('ignores a leading French article', () => {
    expect(duplicateKey("l'argent", 'fr')).toBe(duplicateKey('argent', 'fr'));
    expect(duplicateKey('la monnaie', 'fr')).toBe(duplicateKey('Monnaie', 'fr'));
    expect(duplicateKey('le thé', 'fr')).toBe(duplicateKey('thé', 'fr'));
  });

  it('keeps different words apart', () => {
    expect(duplicateKey('ghali', 'dj')).not.toBe(duplicateKey('rkhis', 'dj'));
  });
});
