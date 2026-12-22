import { describe, expect, it } from 'vitest';
import { cardsRepo, itemsRepo, lessonsRepo } from '../../src/data';
import { conjugationQuestion } from '../../src/domain/askText';
import {
  checkForm,
  pickSeries,
  practisable,
  questionsOf,
  type ConjugationQuestion,
  type PracticeVerb,
} from '../../src/domain/conjugationPractice';
import { seededRng } from '../../src/domain/pronunciation/picker';
import type { Person, Tense, Verb, VerbForm } from '../../src/domain/types';

const PAST = { ana: 'ktebt', nta: 'ktebti', nti: 'ktebti', howa: 'kteb', hiya: 'ketbat', '7na': 'ktebna' };
const PRESENT = {
  ana: 'nkteb',
  nta: 'tkteb',
  nti: 'tketbi',
  howa: 'ykteb',
  '7na': 'nketbou',
  ntouma: 'tketbou',
};

function verb(
  id: string,
  tenses: Partial<Record<Tense, Partial<Record<Person, string>>>> = { accompli: PAST, inaccompli: PRESENT },
  met = true,
): PracticeVerb {
  const base = { createdAt: 0, updatedAt: 0 };
  const forms = Object.entries(tenses).flatMap(([tense, by]) =>
    Object.entries(by).map(
      ([person, darijaLatin]) =>
        ({ ...base, id: `${id}-${tense}-${person}`, verbId: id, tense, person, darijaLatin }) as VerbForm,
    ),
  );
  const v: Verb = { ...base, id, type: 'verb', french: id, darijaLatin: 'kteb', searchTokens: [] };
  return { verb: v, forms, met };
}
const ask = (v: PracticeVerb, tense: Tense, person: Person) =>
  questionsOf(v).find((q) => q.tense === tense && q.persons.includes(person))!;

describe('questions', () => {
  it('asks the saved forms only, never howa, and merges an identical nta / nti', () => {
    const qs = questionsOf(verb('v'));
    expect(qs.map((q) => `${q.tense} ${q.persons.join('/')}`)).toEqual([
      'accompli ana',
      'accompli nta/nti',
      'accompli hiya',
      'accompli 7na',
      'inaccompli ana',
      'inaccompli nta',
      'inaccompli nti',
      'inaccompli 7na',
      'inaccompli ntouma',
    ]);
    expect(qs[0].base).toBe('kteb');
    expect(qs[4].base).toBe('ykteb');
  });

  it('a verb with its dictionary forms only has nothing to practise', () => {
    const v = verb('v', { accompli: { howa: 'kteb' }, inaccompli: { howa: 'ykteb' } });
    expect(questionsOf(v)).toEqual([]);
    expect(practisable([v])).toEqual([]);
    expect(pickSeries([v], {})).toEqual([]);
  });

  it('keeps to the verbs already met, or takes them all when there is none', () => {
    const a = verb('a');
    const b = verb('b', undefined, false);
    expect(practisable([a, b])).toEqual([a]);
    expect(practisable([b])).toEqual([b]);
  });
});

describe('series', () => {
  const verbs = ['a', 'b', 'c', 'd'].map((id) => verb(id));

  it('shares 8 questions between the verbs, never the same verb twice in a row', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const series = pickSeries(verbs, {}, { rng: seededRng(seed) });
      expect(new Set(series.map((q) => q.key)).size).toBe(8);
      for (const v of verbs) expect(series.filter((q) => q.verb.id === v.verb.id)).toHaveLength(2);
      series.slice(1).forEach((q, i) => expect(q.verb.id).not.toBe(series[i].verb.id));
    }
  });

  it('one verb alone still fills the series', () => {
    expect(pickSeries([verb('a')], {}, { rng: seededRng(1) })).toHaveLength(8);
  });

  it('brings back what was forgotten, and leaves what is known for last', () => {
    const qs = questionsOf(verb('a'));
    const history = Object.fromEntries(qs.map((q, i) => [q.key, { at: i, rating: 'good' as const }]));
    const forgotten = qs[7].key;
    const never = qs[8].key;
    delete history[never];
    const keys = pickSeries(
      [verb('a')],
      { ...history, [forgotten]: { at: 99, rating: 'again' } },
      { size: 3, rng: seededRng(3) },
    ).map((q) => q.key);
    // Then the known one asked the longest ago.
    expect(new Set(keys)).toEqual(new Set([forgotten, never, qs[0].key]));
  });
});

describe('typed answer', () => {
  const v = verb('v');
  const check = (typed: string, q: ConjugationQuestion) => checkForm(typed, q)!;

  it('the form, with a free schwa, is right; an empty field is not compared', () => {
    expect(check('nketbou', ask(v, 'inaccompli', '7na')).verdict).toBe('perfect');
    expect(check('nktbou', ask(v, 'inaccompli', '7na')).verdict).toBe('perfect');
    expect(checkForm('  ', ask(v, 'inaccompli', '7na'))).toBeNull();
  });

  it("another person's form is never « presque », even one letter away", () => {
    const c = check('tketbou', ask(v, 'inaccompli', '7na'));
    expect(c).toMatchObject({ verdict: 'wrong', suggestion: 'again', line: 'C’est la forme de ntouma' });
    expect(check('ktebna', ask(v, 'inaccompli', '7na')).line).toBe('C’est la forme de 7na à l’accompli');
  });

  it('accepts ka- / ta- when the notebook has the bare form', () => {
    for (const typed of ['kanketbou', 'tanketbou']) {
      const c = check(typed, ask(v, 'inaccompli', '7na'));
      expect(c.verdict).toBe('perfect');
      expect(c.variantNote).toContain(`« ${typed.slice(0, 2)}- »`);
    }
    // Still the wrong person, with or without ka-.
    expect(check('katketbou', ask(v, 'inaccompli', '7na')).line).toBe('C’est la forme de ntouma');
  });

  it('accepts the bare form, or the other marker, when the notebook has ka-', () => {
    const b = verb('bgha', { inaccompli: { ana: 'kanbghi', nta: 'katbghi', howa: 'kaybghi' } });
    const ana = ask(b, 'inaccompli', 'ana');
    expect(check('kanbghi', ana).variantNote).toBeUndefined();
    expect(check('nbghi', ana)).toMatchObject({ verdict: 'perfect' });
    expect(check('tanbghi', ana)).toMatchObject({ verdict: 'perfect' });
    expect(check('tbghi', ana)).toMatchObject({ verdict: 'wrong', line: 'C’est la forme de nta' });
  });

  it('a spelling slip on the right person stays « presque »', () => {
    expect(check('nketbu', ask(v, 'inaccompli', '7na'))).toMatchObject({
      verdict: 'close',
      suggestion: 'hard',
    });
  });
});

it('the pool: live verbs, met through a lesson or a started card', async () => {
  const forms = [{ tense: 'accompli', person: 'ana', darijaLatin: 'x' }] as const;
  const make = (darijaLatin: string, lessonId?: string) =>
    itemsRepo.create({ type: 'verb', french: darijaLatin, darijaLatin, verbForms: [...forms] }, { lessonId });
  const lesson = await lessonsRepo.create({ number: 1, title: 'Un', date: '2026-12-01' });
  await make('kteb', lesson.id);
  const started = await make('qra');
  const card = (await cardsRepo.of(started.id)).find((c) => c.direction === 'dj_fr')!;
  await cardsRepo.rate(card.id, 'good');
  await make('msha');
  await itemsRepo.archive((await make('jab', lesson.id)).id);
  await itemsRepo.create({ type: 'word', french: 'pain', darijaLatin: 'khobz' });

  const pool = await itemsRepo.conjugationPool();
  expect(Object.fromEntries(pool.map((p) => [p.verb.darijaLatin, p.met]))).toEqual({
    kteb: true,
    qra: true,
    msha: false,
  });
  expect(pool.every((p) => p.forms.length === 1)).toBe(true);
});

it('the question to the teacher carries the learner’s version when there is one', () => {
  const q = { verb: 'kteb', french: 'écrire', person: '7na', tense: 'accompli', form: 'ktebna' };
  expect(conjugationQuestion(q)).toBe('Conjugaison : kteb — écrire, 7na, accompli : ktebna ?');
  expect(conjugationQuestion({ ...q, mine: ' ktebou ' })).toContain('(ma version : ktebou)');
});
