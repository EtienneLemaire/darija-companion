import { describe, expect, it } from 'vitest';
import { searchDictionary, wordForms } from '../../src/domain/dictionary/search';
import type { DictEntry, DictionaryFile } from '../../src/domain/dictionary/types';
import { normalizeEnglish } from '../../src/domain/dictionary/normalize';

function dictOf(entries: Array<Partial<DictEntry> & { en: string; latin: string[] }>): DictionaryFile {
  const full = entries.map((e) => ({ ar: 'x', pos: 'noun' as const, ...e }));
  const index: Record<string, number[]> = {};
  full.forEach((e, i) => (index[normalizeEnglish(e.en)] ??= []).push(i));
  return { v: 1, doda: 'sha', entries: full, index };
}

const DICT = dictOf([
  { en: 'dog', latin: ['kelb'] },
  { en: 'eat', latin: ['kla'], pos: 'verb', mudari: 'yakol' },
  { en: 'go out', latin: ['khrej'], pos: 'verb' },
  { en: 'go', latin: ['mcha'], pos: 'verb' },
  { en: 'speed bumps', latin: ['dos dan'] },
  { en: 'beautiful', latin: ['zwin'], pos: 'adj' },
  { en: 'berry', latin: ['tut'] },
  { en: 'make', latin: ['dar'], pos: 'verb' },
  { en: 'run', latin: ['jra'], pos: 'verb' },
  { en: 'vegetables', latin: ['khodra'] },
  { en: 'good', latin: ['mzyan'], pos: 'adj' },
  { en: 'goods', latin: ['sl3a'] },
]);

const latins = (q: string, opts = {}) => searchDictionary(DICT, q, opts).map((r) => r.entry.latin[0]);

describe('dictionary search (DICTIONARY_PLAN.md §4.2)', () => {
  it('finds the exact gloss, whatever the case, particle or punctuation', () => {
    expect(latins('eat')).toEqual(['kla']);
    expect(latins('To Eat!')).toEqual(['kla']);
    expect(latins('the dog')).toEqual(['kelb']);
  });

  it('finds simple plurals and verb forms', () => {
    expect(latins('dogs')).toEqual(['kelb']);
    expect(latins('eats')).toEqual(['kla']);
    expect(latins('eating')).toEqual(['kla']);
    expect(latins('berries')).toEqual(['tut']);
    expect(latins('making')).toEqual(['dar']);
    expect(latins('running')).toEqual(['jra']);
    expect(searchDictionary(DICT, 'dogs')[0].level).toBe('form');
  });

  it('tries the plural of the query only without an exact match', () => {
    expect(latins('vegetable')).toEqual(['khodra']);
    expect(latins('good')).toEqual(['mzyan']);
  });

  it('finds a whole word inside a multi-word gloss, after the exact match', () => {
    const go = searchDictionary(DICT, 'go');
    expect(go.map((r) => [r.entry.latin[0], r.level])).toEqual([
      ['mcha', 'exact'],
      ['khrej', 'phrase'],
    ]);
    expect(go[1].word).toBe('go');
    expect(latins('speed')).toEqual(['dos dan']);
  });

  it('falls back to a prefix only from 3 letters and only when nothing else matched', () => {
    expect(latins('beau')).toEqual(['zwin']);
    expect(searchDictionary(DICT, 'beau')[0].level).toBe('prefix');
    expect(latins('be')).toEqual([]);
    // "go" matches exactly, so "go…" prefixes (goods) are not added.
    expect(latins('go')).not.toContain('sl3a');
  });

  it('puts entries the notebook knows first within a level', () => {
    const d = dictOf([
      { en: 'money', latin: ['flous'] },
      { en: 'money', latin: ['l3a9a'] },
    ]);
    const r = searchDictionary(d, 'money', { isKnown: (i) => i === 1 });
    expect(r.map((x) => x.entry.latin[0])).toEqual(['l3a9a', 'flous']);
  });

  it('caps the list at 20 cards', () => {
    const d = dictOf(Array.from({ length: 30 }, (_, i) => ({ en: 'water', latin: [`ma${i}`] })));
    expect(searchDictionary(d, 'water')).toHaveLength(20);
    expect(searchDictionary(d, 'water', { limit: 5 })).toHaveLength(5);
  });

  it('wordForms only strips suffixes', () => {
    expect(wordForms('dogs')).toContain('dog');
    expect(wordForms('glass')).not.toContain('glas');
    expect(wordForms('go out')).toEqual([]);
  });
});
