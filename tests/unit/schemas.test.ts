import { describe, expect, it } from 'vitest';
import { itemInputSchema, itemSchema, lessonInputSchema } from '../../src/domain/schemas';

describe('itemInputSchema', () => {
  it('accepts an item with only its essential fields', () => {
    const r = itemInputSchema.parse({ type: 'word', french: ' la monnaie ', darijaLatin: 's-sarf' });
    expect(r.french).toBe('la monnaie');
    expect(r.darijaArabic).toBeUndefined();
    expect(r.categoryIds).toEqual([]);
  });

  it('requires French and Darija Latin', () => {
    expect(itemInputSchema.safeParse({ type: 'word', french: '', darijaLatin: 'x' }).success).toBe(false);
    expect(itemInputSchema.safeParse({ type: 'word', french: 'x', darijaLatin: '   ' }).success).toBe(false);
  });

  it('turns blank optional fields into undefined', () => {
    const r = itemInputSchema.parse({
      type: 'word',
      french: 'a',
      darijaLatin: 'b',
      darijaArabic: '  ',
      notes: '',
    });
    expect(r.darijaArabic).toBeUndefined();
    expect(r.notes).toBeUndefined();
  });

  it('validates verb forms', () => {
    const ok = itemInputSchema.safeParse({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      verbForms: [{ tense: 'accompli', person: 'ana', darijaLatin: 'bghit' }],
    });
    expect(ok.success).toBe(true);
    const bad = itemInputSchema.safeParse({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      verbForms: [{ tense: 'futur', person: 'ana', darijaLatin: 'ghadi nbghi' }],
    });
    expect(bad.success).toBe(false);
  });
});

describe('itemSchema (stored)', () => {
  const base = { id: 'x', french: 'a', darijaLatin: 'b', searchTokens: [], createdAt: 1, updatedAt: 1 };

  it('is a discriminated union on type', () => {
    expect(itemSchema.parse({ ...base, type: 'sentence', verified: true }).type).toBe('sentence');
    expect(itemSchema.safeParse({ ...base, type: 'idiom' }).success).toBe(false);
  });
});

describe('lessonInputSchema', () => {
  it('defaults status and coerces the number', () => {
    const r = lessonInputSchema.parse({ number: '8', title: 'Au marché', date: '2026-11-24' });
    expect(r).toMatchObject({ number: 8, status: 'in_progress' });
  });

  it('rejects malformed dates', () => {
    expect(lessonInputSchema.safeParse({ number: 1, title: 'x', date: '24/11/2026' }).success).toBe(false);
  });
});
