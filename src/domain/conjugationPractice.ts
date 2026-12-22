import { checkAnswer, toUnits, type AnswerCheck } from './answerCheck';
import { conjugationParts, referenceStem, type ConjugationPart } from './conjugation';
import { PERSONS, TENSES } from './schemas';
import { TENSE_LABEL, type Person, type Rating, type Tense, type Verb, type VerbForm } from './types';

/**
 * « Conjugaison » (docs/screens/conjugation.md): verb + person + tense → the form. Pure. Only the forms
 * saved in the notebook are asked; none is ever built by the app. `howa` is never asked: it is the
 * dictionary form, already learnt on the verb's cards, and the starting point given as a hint.
 */

/** A notebook verb with its saved forms. */
export interface PracticeVerb {
  verb: Verb;
  forms: VerbForm[];
  /** Seen in a lesson, or already started in the review. */
  met: boolean;
}

export interface ConjugationQuestion {
  /** `verbId:tense:person`: stable when a form is edited (history key). */
  key: string;
  verb: Verb;
  tense: Tense;
  /** `nta` and `nti` together when they share the same form. */
  persons: Person[];
  form: VerbForm;
  /** The verb's `howa` form in this tense, when known. */
  base?: string;
  /** Every saved form of the verb, to recognise another person's form in a typed answer. */
  forms: VerbForm[];
}

export const SERIES_LENGTH = 8;

/** The French prompt says the person, not a conjugated French verb: `nketbou` alone isn't « nous écrivons ». */
const PERSON_FRENCH: Record<Person, string> = {
  ana: 'je',
  nta: 'tu (à un homme)',
  nti: 'tu (à une femme)',
  howa: 'il',
  hiya: 'elle',
  '7na': 'nous',
  ntouma: 'vous',
  homa: 'ils / elles',
};

export const TENSE_FRENCH: Record<Tense, string> = { accompli: 'passé', inaccompli: 'présent' };

export const personFrench = (persons: Person[]) => (persons.length > 1 ? 'tu' : PERSON_FRENCH[persons[0]]);
export const personDarija = (persons: Person[]) => persons.join(' / ');

/** The questions a verb can give, in table order. */
export function questionsOf({ verb, forms }: PracticeVerb): ConjugationQuestion[] {
  const out: ConjugationQuestion[] = [];
  for (const tense of TENSES) {
    const by = new Map(forms.filter((f) => f.tense === tense).map((f) => [f.person, f]));
    // The headword is the māḍī at `howa`.
    const base = by.get('howa')?.darijaLatin ?? (tense === 'accompli' ? verb.darijaLatin : undefined);
    const nta = by.get('nta');
    const merged = !!nta && nta.darijaLatin === by.get('nti')?.darijaLatin;
    for (const person of PERSONS) {
      const form = by.get(person);
      if (!form || person === 'howa' || (merged && person === 'nti')) continue;
      const persons: Person[] = merged && person === 'nta' ? ['nta', 'nti'] : [person];
      out.push({ key: `${verb.id}:${tense}:${person}`, verb, tense, persons, form, base, forms });
    }
  }
  return out;
}

/**
 * The verbs to practise: those the learner has met (a lesson, or a started card), so the conjugation of
 * an unknown verb isn't asked. When there is none yet, every verb with forms.
 */
export function practisable(verbs: PracticeVerb[]): PracticeVerb[] {
  const withForms = verbs.filter((v) => questionsOf(v).length > 0);
  const met = withForms.filter((v) => v.met);
  return met.length ? met : withForms;
}

/** Last self-rating per question, only to choose the next ones. Never a review date. */
export type ConjugationHistory = Record<string, { at: number; rating: Rating }>;

const PRIORITY: Record<Rating, number> = { again: 0, hard: 1, good: 3, easy: 3 };
const NEVER_ASKED = 2;

function shuffle<T>(xs: T[], rng: () => number): T[] {
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * One series: forgotten forms first, then hesitated, never asked, and known ones (oldest first). The
 * verbs share the series, and the same verb doesn't come twice in a row when another one can go between.
 */
export function pickSeries(
  verbs: PracticeVerb[],
  history: ConjugationHistory,
  { size = SERIES_LENGTH, rng = Math.random }: { size?: number; rng?: () => number } = {},
): ConjugationQuestion[] {
  const pool = practisable(verbs);
  if (!pool.length) return [];
  const priority = (q: ConjugationQuestion) =>
    history[q.key] ? PRIORITY[history[q.key].rating] : NEVER_ASKED;
  const ranked = shuffle(pool.flatMap(questionsOf), rng).sort(
    (a, b) =>
      priority(a) - priority(b) ||
      (priority(a) === PRIORITY.good ? history[a.key].at - history[b.key].at : 0),
  );
  const perVerb = Math.max(2, Math.ceil(size / pool.length));
  const taken = new Map<string, number>();
  const picked: ConjugationQuestion[] = [];
  const spare: ConjugationQuestion[] = [];
  for (const q of ranked) {
    const n = taken.get(q.verb.id) ?? 0;
    if (picked.length < size && n < perVerb) {
      picked.push(q);
      taken.set(q.verb.id, n + 1);
    } else spare.push(q);
  }
  picked.push(...spare.slice(0, size - picked.length));

  const left = shuffle(picked, rng);
  const series: ConjugationQuestion[] = [];
  while (left.length) {
    const last = series[series.length - 1]?.verb.id;
    // Take from the verb with the most questions left, so that it isn't stuck alone at the end.
    const count = (id: string) => left.filter((q) => q.verb.id === id).length;
    const others = left.filter((q) => q.verb.id !== last);
    const next = (others.length ? others : left).reduce((best, q) =>
      count(q.verb.id) > count(best.verb.id) ? q : best,
    );
    series.push(next);
    left.splice(left.indexOf(next), 1);
  }
  return series;
}

/** The form split in prefix · stem · ending (same colours as the fiche); null when unsure. */
export function questionParts(
  q: Pick<ConjugationQuestion, 'form' | 'tense' | 'base'>,
): ConjugationPart[] | null {
  const ref = q.base ? referenceStem(q.base, q.tense, 'latin') : null;
  return ref ? conjugationParts(q.form.darijaLatin, q.form.person, q.tense, 'latin', ref) : null;
}

const PREVERBS = ['ka', 'ta'] as const;

/**
 * The typed answer against one form, with or without the present marker: `kanketbou` answers `nketbou`
 * and the other way round, whichever the notebook has.
 */
function compare(
  typed: string,
  form: VerbForm,
  base: string | undefined,
): { check: AnswerCheck; note?: string } | null {
  const main = checkAnswer(typed, form.darijaLatin);
  if (!main) return null;
  if (main.errors === 0 || form.tense === 'accompli') return { check: main };
  const parts = questionParts({ form, tense: form.tense, base });
  const saved = parts?.[0].kind === 'preverb' ? parts[0].text : undefined;
  const bare = saved ? form.darijaLatin.slice(saved.length) : form.darijaLatin;
  const units = toUnits(typed);
  const used = PREVERBS.find((p) => units[0] === p[0] && units[1] === 'a' && units[2] === toUnits(bare)[0]);
  const other = used ? checkAnswer(typed, used + bare) : saved ? checkAnswer(typed, bare) : null;
  if (!other || other.errors >= main.errors) return { check: main };
  const note = !saved
    ? `Avec « ${used}- » devant, c’est juste aussi. Ton carnet l’écrit sans.`
    : used
      ? `« ${used}- » ou « ${saved}- », c’est la même forme.`
      : `Sans « ${saved}- », c’est la même forme. Ton carnet l’écrit avec.`;
  return { check: other, note };
}

/**
 * Compare a typed answer with the form asked (it only suggests a rating, like the review). One letter
 * can be the whole difference between two persons, so another saved form of the verb is never "presque":
 * the answer says whose form it is. Null for an empty field.
 */
export function checkForm(typed: string, q: ConjugationQuestion): AnswerCheck | null {
  const res = compare(typed, q.form, q.base);
  if (!res) return null;
  const { check, note } = res;
  if (check.errors === 0) return { ...check, variantNote: note };

  const same = q.forms.filter((f) => {
    if (f.id === q.form.id) return false;
    const base =
      f.tense === q.tense
        ? q.base
        : q.forms.find((b) => b.tense === f.tense && b.person === 'howa')?.darijaLatin;
    return compare(typed, f, base)?.check.errors === 0;
  });
  const tense = same.some((f) => f.tense === q.tense) ? q.tense : same[0]?.tense;
  if (tense) {
    const persons = PERSONS.filter((p) => same.some((f) => f.tense === tense && f.person === p));
    const line = `C’est la forme de ${persons.join(' / ')}${
      tense === q.tense ? '' : ` à l’${TENSE_LABEL[tense].toLowerCase()}`
    }`;
    return {
      ...check,
      verdict: 'wrong',
      suggestion: 'again',
      line,
      explanation: undefined,
      spoken: `Tu as tapé ${typed.trim()}. ${line}. La réponse est ${q.form.darijaLatin}.`,
    };
  }
  return { ...check, variantNote: check.verdict === 'close' ? note : undefined };
}
