import { describe, expect, it } from 'vitest';
import {
  bestMatch,
  capSuggestion,
  checkAnswer,
  EXPLANATION_RULES,
  toUnits,
} from '../../src/domain/answerCheck';

describe('toUnits', () => {
  it('treats ch/sh/kh/gh as one unit, ignores in-word separators and punctuation', () => {
    expect(toUnits('chrab')).toEqual(['ch', 'r', 'a', 'b']);
    expect(toUnits('l-flous')).toEqual(['l', 'f', 'l', 'o', 'u', 's']);
    expect(toUnits('Ghali bzzaf !')).toEqual(['gh', 'a', 'l', 'i', ' ', 'b', 'z', 'z', 'a', 'f']);
    expect(toUnits('   ')).toEqual([]);
  });
});

describe('checkAnswer', () => {
  it('the helping vowel before the article is free: ad-dar = ed-dar = d-dar = ddar', () => {
    for (const typed of ['ad-dar', 'ed-dar', 'd-dar', 'ddar', 'eddar', 'addar'])
      expect(checkAnswer(typed, 'ad-dar')!.errors, typed).toBe(0);
    expect(checkAnswer('l-khobz', 'al-khobz')!.errors).toBe(0);
    expect(checkAnswer('Fin as-sarout ?', 'Fin s-sarout ?')!.verdict).toBe('perfect');
    const ops = checkAnswer('ed-dar', 'ad-dar')!.ops;
    expect(ops[0]).toEqual({ op: 'equiv', typed: 'e', expected: 'a' });
  });

  it('only before the article: a real « a » still counts', () => {
    expect(checkAnswer('dar', 'adar')!.errors).toBe(1);
    expect(checkAnswer('bghit', 'abghit')!.errors).toBe(1);
  });

  it('flous / flous → Parfait, Su', () => {
    const c = checkAnswer('flous', 'flous')!;
    expect(c.verdict).toBe('perfect');
    expect(c.line).toBe('Parfait');
    expect(c.suggestion).toBe('good');
    expect(c.explanation).toBeUndefined();
  });

  it('flus / flous → 1 missing o, Presque, the "ou" explanation, Hésité', () => {
    const c = checkAnswer('flus', 'flous')!;
    expect(c.errors).toBe(1);
    expect(c.ops).toEqual([
      { op: 'ok', typed: 'f', expected: 'f' },
      { op: 'ok', typed: 'l', expected: 'l' },
      { op: 'missing', expected: 'o' },
      { op: 'ok', typed: 'u', expected: 'u' },
      { op: 'ok', typed: 's', expected: 's' },
    ]);
    expect(c.line).toBe('Presque : 1 lettre manquante');
    expect(c.explanation).toMatch(/« ou » s’écrit avec deux lettres/);
    expect(c.suggestion).toBe('hard');
    expect(c.spoken).toBe('Tu as tapé flus, la réponse est flous : il manque un « o ».');
  });

  it.each([
    ['lflous', 'l-flous'],
    ['l flous', 'l-flous'],
    ['chrab', 'shrab'],
    ['xrab', 'shrab'],
    ['9ahwa', 'qahwa'],
    ['5obz', 'khobz'],
    ['ktb', 'kteb'],
    ['Flous', 'flous'],
  ])('%s / %s → Parfait', (typed, expected) => {
    expect(checkAnswer(typed, expected)!.verdict).toBe('perfect');
  });

  it('marks equivalent units as equiv, not ok', () => {
    expect(checkAnswer('chrab', 'shrab')!.ops[0]).toEqual({ op: 'equiv', typed: 'ch', expected: 'sh' });
  });

  it('bzaf / bzzaf → 1 missing, doubled-letter note', () => {
    const c = checkAnswer('bzaf', 'bzzaf')!;
    expect(c.errors).toBe(1);
    expect(c.verdict).toBe('close');
    expect(c.explanation).toBe('Lettre doublée : bzzaf.');
  });

  it('one extra and one different letter', () => {
    expect(checkAnswer('flouus', 'flous')!.line).toBe('Presque : 1 lettre en trop');
    expect(checkAnswer('flois', 'flous')!.line).toBe('Presque : 1 lettre différente');
    expect(checkAnswer('fliis', 'l-flous')!.verdict).toBe('wrong');
  });

  it('two differences on a long enough answer are still "Presque"', () => {
    const c = checkAnswer('mzian bzaf', 'mzyan bzzaf')!;
    expect(c.errors).toBe(2);
    expect(c.line).toBe('Presque : 2 différences');
    expect(c.suggestion).toBe('hard');
    // …but not on a short one (≤ 25 % of the expected units).
    expect(checkAnswer('sokar', 'sukkar')!.verdict).toBe('wrong');
  });

  it('something unrelated → Pas tout à fait, Oublié', () => {
    const c = checkAnswer('atay', 'flous')!;
    expect(c.verdict).toBe('wrong');
    expect(c.line).toBe('Pas tout à fait');
    expect(c.suggestion).toBe('again');
  });

  it('a sentence with a missing word is not close', () => {
    const c = checkAnswer('Bghit atay', 'Bghit wa7d atay')!;
    expect(c.verdict).toBe('wrong');
    expect(
      c.ops
        .filter((o) => o.op === 'missing')
        .map((o) => o.expected)
        .join(''),
    ).toBe('wa7d');
  });

  it('an empty field gives no comparison', () => {
    expect(checkAnswer('', 'flous')).toBeNull();
    expect(checkAnswer(' - ', 'flous')).toBeNull();
    expect(bestMatch('', [{ text: 'flous' }])).toBeNull();
  });
});

describe('explanation rules', () => {
  const explain = (typed: string, expected: string) => checkAnswer(typed, expected)!.explanation;
  it('has one test per rule', () => {
    expect(EXPLANATION_RULES.map((r) => r.id)).toEqual(['ou', 'double', 'h7', 'kq', 'ain']);
  });
  it('ou', () => expect(explain('flus', 'flous')).toMatch(/« ou »/));
  it('names the word as written, in a sentence', () =>
    expect(explain('Ghali bzaf !', 'Ghali bzzaf !')).toBe('Lettre doublée : bzzaf.'));
  it('a plain different letter has no teaching line', () =>
    expect(explain('l-flous mzian', 'l-flous mzyan')).toBeUndefined());
  it('no teaching line on an unrelated answer', () => {
    const c = checkAnswer('flus', 's-sarf')!;
    expect(c.verdict).toBe('wrong');
    expect(c.explanation).toBeUndefined();
  });
  it('double on a hyphenated word', () =>
    expect(explain('s-sarf-a', 's-sarrf-a')).toBe('Lettre doublée : s-sarrf-a.'));
  it('double', () => expect(explain('sukar', 'sukkar')).toBe('Lettre doublée : sukkar.'));
  it('double, the other way', () =>
    expect(explain('bzzzaf', 'bzzaf')).toBe('Pas de lettre doublée : bzzaf.'));
  it('h / 7', () => expect(explain('hlib', '7lib')).toBe('7 (ح) et h sont deux sons différents.'));
  it('k / q', () => expect(explain('kahwa', 'qahwa')).toMatch(/k \(ك\) et q \/ 9/));
  it('missing 3', () => expect(explain('afak', '3afak')).toMatch(/Le 3 \(ع\)/));
});

describe('bestMatch', () => {
  it('picks a variant and says so', () => {
    const c = bestMatch('flouss', [{ text: 'l-flous' }, { text: 'flouss', variant: true }])!;
    expect(c.verdict).toBe('perfect');
    expect(c.answer).toBe('flouss');
    expect(c.variantNote).toBe('Variante : flouss');
  });

  it('keeps the main answer on a tie', () => {
    const c = bestMatch('flous', [{ text: 'flous' }, { text: 'flous', variant: true }])!;
    expect(c.variantNote).toBeUndefined();
  });

  it('a verb: bgha is accepted for bgha / ybghi', () => {
    const answers = [{ text: 'bgha / ybghi' }, { text: 'bgha' }];
    const c = bestMatch('bgha', answers)!;
    expect(c.verdict).toBe('perfect');
    expect(c.variantNote).toBeUndefined();
    expect(bestMatch('bgha ybghi', answers)!.verdict).toBe('perfect');
  });
});

describe('capSuggestion', () => {
  it('caps at Hésité after a hint, keeps Oublié', () => {
    expect(capSuggestion('good', true)).toBe('hard');
    expect(capSuggestion(undefined, true)).toBe('hard');
    expect(capSuggestion('again', true)).toBe('again');
    expect(capSuggestion('good', false)).toBe('good');
    expect(capSuggestion(undefined, false)).toBeUndefined();
  });
});
