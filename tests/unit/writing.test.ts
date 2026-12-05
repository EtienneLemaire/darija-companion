import { describe, expect, it } from 'vitest';
import { itemsRepo } from '../../src/data';
import { LETTERS, letterById } from '../../src/domain/arabic/letters';
import {
  currentStep,
  dictationFor,
  dueLetters,
  emptyProgress,
  isLearnt,
  knownLettersUpTo,
  levelOf,
  markKnown,
  markMissed,
  nextLetter,
  rateTry,
  REVIEW_INTERVALS,
  setLevel,
  validatedGroups,
  type WritingProgress,
} from '../../src/domain/writing/progress';
import { lettersUpTo, stepByNumber, WRITING_STEPS } from '../../src/domain/writing/steps';
import { dotsPhrase, strokesOf, strokeSteps } from '../../src/domain/writing/strokes';
import {
  joinsSentence,
  lookAlikeChoices,
  partsSentences,
  recognitionQuestions,
  writableWith,
} from '../../src/domain/writing/words';

const T = 1_000_000;

function rateMany(p: WritingProgress, id: string, oks: boolean[]): WritingProgress {
  return oks.reduce((acc, ok, i) => rateTry(acc, id, ok, T + i).progress, p);
}

describe('writing steps', () => {
  it('teach every base and Darija letter exactly once', () => {
    const taught = WRITING_STEPS.flatMap((s) => s.letters);
    const expected = LETTERS.filter((l) => l.group !== 'special').map((l) => l.id);
    expect([...taught].sort()).toEqual([...expected].sort());
    expect(new Set(taught).size).toBe(taught.length);
  });

  it('give every letter its strokes', () => {
    for (const id of WRITING_STEPS.flatMap((s) => s.letters)) {
      expect(strokesOf(id), id).toBeDefined();
      expect(strokeSteps(id).length, id).toBeGreaterThan(0);
    }
    expect(dotsPhrase('nun')).toBe('un point au-dessus');
    expect(dotsPhrase('ya')).toBe('deux points en dessous');
    expect(strokeSteps('alif')).toHaveLength(1);
  });

  it('only use letters learnt so far in a step’s words, spelt as heard', () => {
    for (const s of WRITING_STEPS) {
      const allowed = new Set(lettersUpTo(s.n));
      for (const w of s.words) {
        expect(writableWith(w.arabic, allowed), w.latin).toBe(true);
        expect(w.parts.map(([sound]) => sound).join(''), w.latin).toBe(w.latin);
        // Short vowels are written `a`, never `e` (Arabic has no e).
        expect(w.latin).not.toMatch(/e/);
      }
    }
  });
});

describe('writing progress', () => {
  it('lowers the help after two successes in a row, then learns the letter from memory', () => {
    let p = emptyProgress();
    expect(levelOf(p, 'nun')).toBe('guide');
    let r = rateTry(p, 'nun', true, T);
    expect(r.levelUp).toBeUndefined();
    r = rateTry(r.progress, 'nun', true, T);
    expect(r.levelUp).toBe('copie');
    p = rateMany(r.progress, 'nun', [true, false, true, true]);
    expect(levelOf(p, 'nun')).toBe('memoire');
    expect(isLearnt(p, 'nun')).toBe(false);
    r = rateTry(rateTry(p, 'nun', true, T).progress, 'nun', true, T);
    expect(r.learnt).toBe(true);
    expect(r.progress.letters.nun.dueAt).toBe(T + REVIEW_INTERVALS[0]);
  });

  it('spaces the reviews of a learnt letter, and brings a missed one back soon', () => {
    let p = markKnown(emptyProgress(), ['dal'], T);
    expect(p.letters.dal.dueAt).toBe(T + REVIEW_INTERVALS[1]);
    expect(dueLetters(p, T)).toEqual([]);
    expect(dueLetters(p, T + REVIEW_INTERVALS[1])).toEqual(['dal']);
    p = rateTry(p, 'dal', true, T).progress;
    expect(p.letters.dal.dueAt).toBe(T + REVIEW_INTERVALS[2]);
    p = rateTry(p, 'dal', false, T).progress;
    expect(isLearnt(p, 'dal')).toBe(true);
    expect(dueLetters(p, T + 11 * 60_000)).toEqual(['dal']);
    expect(markMissed(p, ['dal', 'ra'], T + 1).letters.dal.dueAt).toBe(T + 1);
  });

  it('lets the learner change the help, but not on a learnt letter', () => {
    let p = setLevel(emptyProgress(), 'ba', 'memoire', T);
    expect(levelOf(p, 'ba')).toBe('memoire');
    p = markKnown(p, ['ta'], T);
    expect(setLevel(p, 'ta', 'guide', T)).toBe(p);
  });

  it('follows the path step by step', () => {
    let p = emptyProgress();
    expect(currentStep(p)?.n).toBe(1);
    p = markKnown(p, stepByNumber(1)!.letters, T);
    expect(currentStep(p)?.n).toBe(2);
    p = markKnown(p, ['ba', 'ta'], T);
    expect(nextLetter(p, stepByNumber(2)!)).toBe('nun');
    p = markKnown(p, lettersUpTo(7), T);
    expect(currentStep(p)).toBeUndefined();
  });

  it('validates a group in the dictation only when its dictated letters were all right', () => {
    const asked = dictationFor([1, 2]);
    expect(asked).toHaveLength(4);
    const right = new Set(asked.slice(0, 2)); // step 1's two letters
    expect(validatedGroups([1, 2], right)).toEqual([1]);
    expect(validatedGroups([1, 2], new Set(asked))).toEqual([1, 2]);
  });
});

describe('writing words', () => {
  it('accepts a word only with the letters allowed, one word, no hamza seat or ة', () => {
    const two = new Set(lettersUpTo(2));
    expect(writableWith('بنت', two)).toBe(true);
    expect(writableWith('بِنْت', two)).toBe(true);
    expect(writableWith('خبز', two)).toBe(false);
    expect(writableWith('أب', two)).toBe(false);
    expect(writableWith('بنت بنت', two)).toBe(false);
    expect(writableWith('زيتونة', new Set(lettersUpTo(7)))).toBe(false);
  });

  it('counts keyboard variants as their letter, but never a hamza seat', () => {
    const all = new Set(lettersUpTo(7));
    expect(writableWith('بیت', new Set(lettersUpTo(2)))).toBe(true); // Persian ya
    expect(writableWith('کبیر', all)).toBe(true); // Persian kaf
    expect(writableWith('گال', all)).toBe(true); // گ for ڭ
    expect(writableWith('گال', new Set(lettersUpTo(6)))).toBe(false); // gaf is step 7
    for (const w of ['أب', 'إبن', 'آب', 'ٱبن', 'رؤوس', 'بئر']) expect(writableWith(w, all), w).toBe(false);
  });

  it('offers only the learnt letters of the steps reached', () => {
    let p = markKnown(emptyProgress(), stepByNumber(2)!.letters, T);
    expect(knownLettersUpTo(p, 2)).toEqual([...stepByNumber(2)!.letters]);
    p = markKnown(p, stepByNumber(1)!.letters, T);
    expect(knownLettersUpTo(p, 2)).toEqual(lettersUpTo(2));
    expect(knownLettersUpTo(p, 1)).toEqual(lettersUpTo(1));
  });

  it('explains short vowels, doubled consonants and joins', () => {
    const bant = stepByNumber(2)!.words.find((w) => w.latin === 'bant')!;
    expect(partsSentences(bant.parts)).toEqual([
      'Le a est une voyelle courte : on l’entend, on ne l’écrit pas.',
    ]);
    const bzzaf = stepByNumber(6)!.words.find((w) => w.latin === 'bzzaf')!;
    expect(partsSentences(bzzaf.parts)).toEqual(['Le zz ne s’écrit qu’une fois : ز.']);
    expect(joinsSentence('بنت')).toBe('Les trois lettres s’attachent : ب en début, ن au milieu, ت en fin.');
    expect(joinsSentence('باب')).toMatch(/^ا ne s’attache pas/);
  });

  it('asks to tell apart only letters with the same body', () => {
    expect(lookAlikeChoices(['alif', 'ba', 'ta', 'dal'])).toEqual(['ba', 'ta']);
    const qs = recognitionQuestions(['ba', 'ta', 'nun'], 5, () => 0.3);
    expect(qs).toHaveLength(5);
    expect(new Set(qs.map((q) => q.answer))).toEqual(new Set(['ba', 'ta', 'nun']));
    for (const q of qs) expect(q.form).toContain(letterById(q.answer)!.char);
  });
});

describe('itemsRepo.writableWith', () => {
  it('offers notebook words with the learner’s own Arabic and known letters only', async () => {
    const mine = await itemsRepo.create({
      type: 'word',
      french: 'fille',
      darijaLatin: 'bant',
      darijaArabic: 'بنت',
    });
    await itemsRepo.create({
      type: 'word',
      french: 'porte',
      darijaLatin: 'bab',
      darijaArabic: 'باب',
      arabicOrigin: 'suggested',
    });
    await itemsRepo.create({ type: 'word', french: 'pain', darijaLatin: 'khobz', darijaArabic: 'خبز' });
    const found = await itemsRepo.writableWith(lettersUpTo(2));
    expect(found.map((i) => i.id)).toEqual([mine.id]);
  });
});
