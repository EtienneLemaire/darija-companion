/**
 * Turns the shared rows of ./content.ts into the items of one set (Moroccan or Algerian), ready
 * for `starterRepo.add`. Pure: no database access. Lazily imported with its content.
 */
import { STARTER_SITUATIONS } from '../seed';
import { PERSONS } from '../../domain/schemas';
import type { ItemType, Person, Tense } from '../../domain/types';
export { starterDupKey } from './key';
import { SENTENCES, VERBS, WORDS, type Dialect, type Fr, type Notes } from './content';

export type { Dialect } from './content';

/** Category keys used in ./content.ts. `@…` are situations (the Practice screen's scenes). */
export const CATEGORY: Record<string, string> = {
  base: 'Mots de base',
  greet: 'Salutations et présentations',
  family: 'Famille et personnes',
  home: 'Maison et routine',
  food: 'Nourriture et boissons',
  cafe: 'Café et restaurant',
  shop: 'Courses et argent',
  transport: 'Transport et directions',
  time: 'Temps, dates et météo',
  work: 'Travail et études',
  health: 'Santé et besoins',
  feel: 'Sentiments et opinions',
  social: 'Vie sociale et invitations',
  travel: 'Voyage et hébergement',
  '@cafe': 'Au café',
  '@market': 'Au marché',
  '@intro': 'Se présenter',
  '@way': 'Demander son chemin',
  '@family': 'La famille',
  '@day': 'Ma journée',
};

export interface StarterCategory {
  name: string;
  isSituation: boolean;
  description?: string;
}

export interface StarterEntry {
  /** `word:<french>`, `verb:<french>` or `sentence:<french>` (the first French form of a pair). */
  key: string;
  type: ItemType;
  french: string;
  darijaLatin: string;
  notes?: string;
  categories: StarterCategory[];
  /** Verb only: al-māḍī and al-muḍāriʿ at `howa`. */
  dictionaryForm?: { past: string; present: string };
  /** Verb only: every person of both tenses. */
  conjugation?: Record<Tense, Record<Person, string>>;
  /** Sentence only: keys of the words / verbs it uses. */
  uses: string[];
  /** Sentence only: key of the suggested answer to this question. */
  replyTo?: string;
}

const frKey = (fr: Fr) => (typeof fr === 'string' ? fr : fr[0]);
const frOf = (fr: Fr, d: Dialect) => (typeof fr === 'string' ? fr : d === 'ma' ? fr[0] : fr[1]);

function categories(cats: string): StarterCategory[] {
  return cats
    .split(/\s+/)
    .filter(Boolean)
    .map((key) => {
      const name = CATEGORY[key];
      if (!name) throw new Error(`Catégorie inconnue dans le vocabulaire de départ : ${key}`);
      const situation = STARTER_SITUATIONS.find((s) => s.name === name);
      return { name, isSituation: key.startsWith('@'), description: situation?.description };
    });
}

const note = (notes: Notes | undefined, d: Dialect) => notes?.[d];

/** `'ktabt ktabti …'` → one form per person, in the order of PERSONS. */
export function personForms(forms: string): Record<Person, string> {
  const list = forms.trim().split(/\s+/);
  if (list.length !== PERSONS.length) throw new Error(`Conjugaison incomplète : ${forms}`);
  return Object.fromEntries(PERSONS.map((p, i) => [p, list[i]])) as Record<Person, string>;
}

/** Words, then verbs, then sentences, each in the content's order (the order of introduction). */
export function buildPack(dialect: Dialect): StarterEntry[] {
  const words = WORDS.map(([fr, ma, dz, cats, notes]): StarterEntry => ({
    key: `word:${frKey(fr)}`,
    type: 'word',
    french: frOf(fr, dialect),
    darijaLatin: dialect === 'ma' ? ma : dz,
    notes: note(notes, dialect),
    categories: categories(cats),
    uses: [],
  }));
  const verbs = VERBS.map(([fr, ma, dz, cats, notes]): StarterEntry => {
    const [accompli, inaccompli] = dialect === 'ma' ? ma : dz;
    const conjugation = { accompli: personForms(accompli), inaccompli: personForms(inaccompli) };
    const past = conjugation.accompli.howa;
    const present = conjugation.inaccompli.howa;
    return {
      key: `verb:${fr}`,
      type: 'verb',
      french: fr,
      darijaLatin: past,
      notes: note(notes, dialect),
      categories: categories(cats),
      dictionaryForm: { past, present },
      conjugation,
      uses: [],
    };
  });
  const known = new Set([...words, ...verbs].map((e) => e.key));
  const sentences = SENTENCES.map(([fr, ma, dz, uses, cats, opts]): StarterEntry => ({
    key: `sentence:${frKey(fr)}`,
    type: 'sentence',
    french: frOf(fr, dialect),
    darijaLatin: dialect === 'ma' ? ma : dz,
    categories: categories(cats),
    uses: uses
      .split('|')
      .map((u) => u.trim())
      .filter(Boolean)
      .map((u) => (known.has(`word:${u}`) ? `word:${u}` : `verb:${u}`)),
    replyTo: opts?.reply ? `sentence:${opts.reply}` : undefined,
  }));
  return [...words, ...verbs, ...sentences];
}

/** Item counts of a set, for the Réglages text. */
export function packCounts(): Record<ItemType, number> {
  return { word: WORDS.length, verb: VERBS.length, sentence: SENTENCES.length };
}
