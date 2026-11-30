import { describe, expect, it } from 'vitest';
import { conjugationParts, referenceStem, type Script } from '../../src/domain/conjugation';
import type { Person, Tense } from '../../src/domain/types';

/** Parts as `kind:text` joined by " · ", or null. */
function split(form: string, person: Person, tense: Tense, howa: string, script: Script = 'latin') {
  const ref = referenceStem(howa, tense, script);
  if (!ref) return 'no-ref';
  const parts = conjugationParts(form, person, tense, script, ref);
  if (parts) expect(parts.map((p) => p.text).join('')).toBe(form);
  return parts && parts.map((p) => `${p.kind[0]}:${p.text}`).join(' ');
}

describe('referenceStem', () => {
  it('accompli: the howa form as is', () => {
    expect(referenceStem('kteb', 'accompli', 'latin')).toMatchObject({
      consonants: ['k', 't', 'b'],
      leadingVowel: false,
      trailingVowels: 0,
    });
    expect(referenceStem('bgha', 'accompli', 'latin')).toMatchObject({
      consonants: ['b', 'G'],
      trailingVowels: 1,
    });
  });

  it('inaccompli: minus preverb and howa prefix', () => {
    expect(referenceStem('ykteb', 'inaccompli', 'latin')?.consonants).toEqual(['k', 't', 'b']);
    expect(referenceStem('kaybghi', 'inaccompli', 'latin')?.consonants).toEqual(['b', 'G']);
    expect(referenceStem('yakol', 'inaccompli', 'latin')).toMatchObject({
      consonants: ['k', 'l'],
      leadingVowel: true,
    });
    expect(referenceStem('يكتب', 'inaccompli', 'arabic')?.consonants).toEqual(['ك', 'ت', 'ب']);
  });

  it('null without a prefix, for a multi-word form or no consonant', () => {
    expect(referenceStem('3anduh', 'inaccompli', 'latin')).toBeNull();
    expect(referenceStem('kan 3anduh', 'accompli', 'latin')).toBeNull();
    expect(referenceStem('', 'accompli', 'latin')).toBeNull();
    expect(referenceStem('a', 'accompli', 'latin')).toBeNull();
  });
});

describe('conjugationParts — worked cases (§3.4)', () => {
  it.each([
    ['yketbo', 'homa', 'inaccompli', 'ykteb', 'p:y s:ketb e:o'],
    ['nekteb', 'ana', 'inaccompli', 'ykteb', 'p:ne s:kteb'],
    ['bghit', 'ana', 'accompli', 'bgha', 's:bghi e:t'],
    ['bghat', 'hiya', 'accompli', 'bgha', 's:bgha e:t'],
    ['bghaw', 'homa', 'accompli', 'bgha', 's:bgha e:w'],
    ['tmshi', 'nti', 'inaccompli', 'ymshi', 'p:t s:mshi'],
    ['kanbghi', 'ana', 'inaccompli', 'kaybghi', 'p:ka p:n s:bghi'],
    ['ttsenna', 'nta', 'inaccompli', 'ytsenna', 'p:t s:tsenna'],
    ['nn3es', 'ana', 'inaccompli', 'yn3es', 'p:n s:n3es'],
    ['naklo', '7na', 'inaccompli', 'yakol', 'p:n s:akl e:o'],
    ['jat', 'hiya', 'accompli', 'ja', 's:ja e:t'],
    ['7ebbit', 'ana', 'accompli', '7ebb', 's:7ebb e:it'],
    ['nchouf', 'ana', 'inaccompli', 'ychouf', 'p:n s:chouf'],
    ['يكتبو', 'homa', 'inaccompli', 'يكتب', 'p:ي s:كتب e:و'],
    ['تمشي', 'nti', 'inaccompli', 'يمشي', 'p:ت s:مشي'],
    ['حبيت', 'ana', 'accompli', 'حب', 's:حب e:يت'],
  ] as const)('%s (%s, %s, howa %s)', (form, person, tense, howa, expected) => {
    const script = /[a-z0-9]/i.test(form) ? 'latin' : 'arabic';
    expect(split(form, person, tense, howa, script)).toBe(expected);
  });

  it('kanbghi: the preverb is its own part', () => {
    const ref = referenceStem('kaybghi', 'inaccompli', 'latin')!;
    expect(conjugationParts('kanbghi', 'ana', 'inaccompli', 'latin', ref)).toEqual([
      { kind: 'preverb', text: 'ka' },
      { kind: 'prefix', text: 'n' },
      { kind: 'stem', text: 'bghi' },
    ]);
  });

  it('plain: multi-word, or the tense has no reference', () => {
    const ref = referenceStem('ykteb', 'inaccompli', 'latin')!;
    expect(conjugationParts('kan 3andna', '7na', 'inaccompli', 'latin', ref)).toBeNull();
    expect(split('3andna', '7na', 'inaccompli', '3anduh')).toBe('no-ref');
  });
});

describe('conjugationParts — full regular verb kteb / ykteb', () => {
  it.each([
    ['ktebt', 'ana', 's:kteb e:t'],
    ['ktebti', 'nta', 's:kteb e:ti'],
    ['ktebti', 'nti', 's:kteb e:ti'],
    ['kteb', 'howa', 's:kteb'],
    ['ketbat', 'hiya', 's:ketb e:at'],
    ['ketbet', 'hiya', 's:ketb e:et'],
    ['ktebna', '7na', 's:kteb e:na'],
    ['ktebtiw', 'ntouma', 's:kteb e:tiw'],
    ['ktebtou', 'ntouma', 's:kteb e:tou'],
    ['ketbou', 'homa', 's:ketb e:ou'],
    ['ketbo', 'homa', 's:ketb e:o'],
    ['ketbu', 'homa', 's:ketb e:u'],
  ] as const)('accompli %s (%s)', (form, person, expected) => {
    expect(split(form, person, 'accompli', 'kteb')).toBe(expected);
  });

  it.each([
    ['nkteb', 'ana', 'p:n s:kteb'],
    ['nekteb', 'ana', 'p:ne s:kteb'],
    ['tkteb', 'nta', 'p:t s:kteb'],
    ['tketbi', 'nti', 'p:t s:ketb e:i'],
    ['ykteb', 'howa', 'p:y s:kteb'],
    ['tkteb', 'hiya', 'p:t s:kteb'],
    ['nketbou', '7na', 'p:n s:ketb e:ou'],
    ['tketbo', 'ntouma', 'p:t s:ketb e:o'],
    ['yketbu', 'homa', 'p:y s:ketb e:u'],
    ['kayketbo', 'homa', 'p:ka p:y s:ketb e:o'],
  ] as const)('inaccompli %s (%s)', (form, person, expected) => {
    expect(split(form, person, 'inaccompli', 'ykteb')).toBe(expected);
  });

  it('rejects endings of another person', () => {
    expect(split('ktebna', 'ana', 'accompli', 'kteb')).toBeNull();
    expect(split('ktebt', 'hiya', 'accompli', 'kteb')).toBeNull(); // hiya `t` only after a vowel
    expect(split('yketbw', 'homa', 'inaccompli', 'ykteb')).toBeNull(); // `w` only after a vowel
    expect(split('nkteb', 'nta', 'inaccompli', 'ykteb')).toBeNull();
  });

  it('Arabic', () => {
    expect(split('كتبت', 'ana', 'accompli', 'كتب', 'arabic')).toBe('s:كتب e:ت');
    expect(split('كتبات', 'hiya', 'accompli', 'كتب', 'arabic')).toBe('s:كتب e:ات');
    expect(split('كتبتيو', 'ntouma', 'accompli', 'كتب', 'arabic')).toBe('s:كتب e:تيو');
    expect(split('كتبوا', 'homa', 'accompli', 'كتب', 'arabic')).toBe('s:كتب e:وا');
    expect(split('نكتبو', '7na', 'inaccompli', 'يكتب', 'arabic')).toBe('p:ن s:كتب e:و');
    expect(split('كيكتب', 'howa', 'inaccompli', 'كيكتب', 'arabic')).toBe('p:ك p:ي s:كتب');
  });
});

describe('verbs ending in a vowel', () => {
  it.each([
    ['bghit', 'ana', 'accompli', 'bgha', 's:bghi e:t'],
    ['bghina', '7na', 'accompli', 'bgha', 's:bghi e:na'],
    ['bghitiw', 'ntouma', 'accompli', 'bgha', 's:bghi e:tiw'],
    ['nbghi', 'ana', 'inaccompli', 'ybghi', 'p:n s:bghi'],
    ['ybghiw', 'homa', 'inaccompli', 'ybghi', 'p:y s:bghi e:w'],
    ['ybghiou', 'homa', 'inaccompli', 'ybghi', 'p:y s:bghi e:ou'],
    ['mshit', 'ana', 'accompli', 'msha', 's:mshi e:t'],
    ['mshat', 'hiya', 'accompli', 'msha', 's:msha e:t'],
    ['nmshiw', '7na', 'inaccompli', 'ymshi', 'p:n s:mshi e:w'],
    ['3titi', 'nta', 'accompli', '3ta', 's:3ti e:ti'],
    ['n3ti', 'ana', 'inaccompli', 'y3ti', 'p:n s:3ti'],
    ['shrit', 'ana', 'accompli', 'shra', 's:shri e:t'],
    ['chrina', '7na', 'accompli', 'shra', 's:chri e:na'],
    ['nxri', 'ana', 'inaccompli', 'yshri', 'p:n s:xri'],
    ['qrit', 'ana', 'accompli', 'qra', 's:qri e:t'],
    ['9rat', 'hiya', 'accompli', 'qra', 's:9ra e:t'],
    ['nqra', 'ana', 'inaccompli', 'yqra', 'p:n s:qra'],
    ['yqraw', 'homa', 'inaccompli', 'yqra', 'p:y s:qra e:w'],
  ] as const)('%s (%s, %s)', (form, person, tense, howa, expected) => {
    expect(split(form, person, tense, howa)).toBe(expected);
  });

  it('Arabic', () => {
    expect(split('بغيت', 'ana', 'accompli', 'بغا', 'arabic')).toBe('s:بغي e:ت');
    expect(split('بغات', 'hiya', 'accompli', 'بغا', 'arabic')).toBe('s:بغا e:ت');
    expect(split('بغاو', 'homa', 'accompli', 'بغا', 'arabic')).toBe('s:بغا e:و');
    expect(split('مشيت', 'ana', 'accompli', 'مشى', 'arabic')).toBe('s:مشي e:ت');
    expect(split('تمشي', 'nta', 'inaccompli', 'يمشي', 'arabic')).toBe('p:ت s:مشي');
  });
});

describe('hollow verbs', () => {
  it.each([
    ['shoft', 'ana', 'accompli', 'shaf', 's:shof e:t'],
    ['nchouf', 'ana', 'inaccompli', 'ychouf', 'p:n s:chouf'],
    ['dert', 'ana', 'accompli', 'dar', 's:der e:t'],
    ['ndir', 'ana', 'inaccompli', 'ydir', 'p:n s:dir'],
    ['galt', 'ana', 'accompli', 'gal', 's:gal e:t'],
    ['ngoul', 'ana', 'inaccompli', 'ygoul', 'p:n s:goul'],
    ['ygoulou', 'homa', 'inaccompli', 'ygoul', 'p:y s:goul e:ou'],
  ] as const)('%s (%s, %s)', (form, person, tense, howa, expected) => {
    expect(split(form, person, tense, howa)).toBe(expected);
  });

  it('Arabic', () => {
    expect(split('شفت', 'ana', 'accompli', 'شاف', 'arabic')).toBe('s:شف e:ت');
    expect(split('نشوفو', '7na', 'inaccompli', 'يشوف', 'arabic')).toBe('p:ن s:شوف e:و');
    expect(split('نگول', 'ana', 'inaccompli', 'يگول', 'arabic')).toBe('p:ن s:گول');
  });
});

describe('dev sample bgha (ka- forms)', () => {
  const acc: Array<[Person, string, string, string, string]> = [
    ['ana', 'bghit', 'بغيت', 's:bghi e:t', 's:بغي e:ت'],
    ['nta', 'bghiti', 'بغيتي', 's:bghi e:ti', 's:بغي e:تي'],
    ['howa', 'bgha', 'بغا', 's:bgha', 's:بغا'],
    ['hiya', 'bghat', 'بغات', 's:bgha e:t', 's:بغا e:ت'],
    ['7na', 'bghina', 'بغينا', 's:bghi e:na', 's:بغي e:نا'],
  ];
  const inacc: Array<[Person, string, string, string, string]> = [
    ['ana', 'kanbghi', 'كنبغي', 'p:ka p:n s:bghi', 'p:ك p:ن s:بغي'],
    ['nta', 'katbghi', 'كتبغي', 'p:ka p:t s:bghi', 'p:ك p:ت s:بغي'],
    ['nti', 'katbghi', 'كتبغي', 'p:ka p:t s:bghi', 'p:ك p:ت s:بغي'],
    ['howa', 'kaybghi', 'كيبغي', 'p:ka p:y s:bghi', 'p:ك p:ي s:بغي'],
  ];
  it.each(acc)('accompli %s', (person, latin, arabic, el, ea) => {
    expect(split(latin, person, 'accompli', 'bgha')).toBe(el);
    expect(split(arabic, person, 'accompli', 'بغا', 'arabic')).toBe(ea);
  });
  it.each(inacc)('inaccompli %s', (person, latin, arabic, el, ea) => {
    expect(split(latin, person, 'inaccompli', 'kaybghi')).toBe(el);
    expect(split(arabic, person, 'inaccompli', 'كيبغي', 'arabic')).toBe(ea);
  });
});

describe('real notebook: 3andi stays plain', () => {
  const forms: Array<[Tense, Person, string]> = [
    ['accompli', 'ana', 'kan 3andi'],
    ['accompli', 'nta', 'kan 3andak'],
    ['accompli', 'nti', 'kan 3andki'],
    ['accompli', 'howa', 'kan 3anduh'],
    ['accompli', 'hiya', 'kan 3andha'],
    ['accompli', '7na', 'kan 3andna'],
    ['accompli', 'ntouma', 'kan 3andkum'],
    ['accompli', 'homa', 'kan 3andhum'],
    ['inaccompli', 'ana', '3andi'],
    ['inaccompli', 'nta', '3andak'],
    ['inaccompli', 'nti', '3andki'],
    ['inaccompli', 'howa', '3anduh'],
    ['inaccompli', 'hiya', '3andha'],
    ['inaccompli', '7na', '3andna'],
    ['inaccompli', 'ntouma', '3andkum'],
    ['inaccompli', 'homa', '3andhum'],
  ];
  it.each(['accompli', 'inaccompli'] as const)('%s has no reference', (tense) => {
    const howa = forms.find(([t, p]) => t === tense && p === 'howa')![2];
    expect(referenceStem(howa, tense, 'latin')).toBeNull();
  });
  it('and no form is coloured even against a borrowed reference', () => {
    for (const [tense, person, form] of forms) {
      const ref = referenceStem(tense === 'accompli' ? 'kteb' : 'ykteb', tense, 'latin')!;
      expect(conjugationParts(form, person, tense, 'latin', ref)).toBeNull();
    }
  });
});

describe('safety', () => {
  it('two passing readings give null', () => {
    // Stem `akol` can start at `e` (prefix n) or at `a` (prefix ne): unsure.
    expect(split('neaklo', '7na', 'inaccompli', 'yakol')).toBeNull();
  });

  it('a reference of another tense or script gives null', () => {
    const ref = referenceStem('kteb', 'accompli', 'latin')!;
    expect(conjugationParts('nkteb', 'ana', 'inaccompli', 'latin', ref)).toBeNull();
    expect(conjugationParts('كتبت', 'ana', 'accompli', 'arabic', ref)).toBeNull();
  });

  it('keeps the original text: capitals and tashkeel', () => {
    const ref = referenceStem('Ykteb', 'inaccompli', 'latin')!;
    expect(conjugationParts('KetbOu', 'homa', 'accompli', 'latin', referenceStem('Kteb', 'accompli', 'latin')!)).toEqual([
      { kind: 'stem', text: 'Ketb' },
      { kind: 'ending', text: 'Ou' },
    ]);
    expect(conjugationParts('NKTEB', 'ana', 'inaccompli', 'latin', ref)).toEqual([
      { kind: 'prefix', text: 'N' },
      { kind: 'stem', text: 'KTEB' },
    ]);
    const ar = referenceStem('يَكْتُبْ', 'inaccompli', 'arabic')!;
    const parts = conjugationParts('يَكْتْبُو', 'homa', 'inaccompli', 'arabic', ar)!;
    expect(parts.map((p) => p.text)).toEqual(['يَ', 'كْتْبُ', 'و']);
    expect(parts.map((p) => p.text).join('')).toBe('يَكْتْبُو');
  });

  it('other characters: plain', () => {
    const ref = referenceStem('ykteb', 'inaccompli', 'latin')!;
    expect(conjugationParts("n'kteb", 'ana', 'inaccompli', 'latin', ref)).toBeNull();
    expect(conjugationParts('n-kteb', 'ana', 'inaccompli', 'latin', ref)).toBeNull();
    expect(conjugationParts(' nkteb', 'ana', 'inaccompli', 'latin', ref)).toBeNull();
  });
});
