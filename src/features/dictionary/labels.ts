import type { DictEntry, DictPos } from '../../domain/dictionary/types';

export const POS_TAG: Record<DictPos, string> = {
  noun: 'NOM',
  verb: 'VERBE',
  adj: 'ADJECTIF',
  adv: 'ADVERBE',
  prep: 'PRÉPOSITION',
  pron: 'PRONOM',
  other: 'MOT',
};

/** DODa semantic category file → French label. */
const THEME_LABEL: Record<string, string> = {
  animals: 'Animaux',
  art: 'Art',
  clothes: 'Vêtements',
  colors: 'Couleurs',
  economy: 'Argent',
  education: 'École',
  emotions: 'Émotions',
  environment: 'Nature',
  family: 'Famille',
  food: 'Nourriture',
  health: 'Santé',
  humanbody: 'Corps',
  numbers: 'Nombres',
  places: 'Lieux',
  plants: 'Plantes',
  professions: 'Métiers',
  religion: 'Religion',
  sport: 'Sport',
  time: 'Temps',
};

export const themeLabel = (theme: string | undefined) => (theme ? (THEME_LABEL[theme] ?? theme) : undefined);

/** `kla / yakol` for a verb with its muḍāriʿ, the default spelling otherwise. */
export const headword = (e: DictEntry) => (e.mudari ? `${e.latin[0]} / ${e.mudari}` : e.latin[0]);

/** The *À demander* question for a result: « dog : kelb (كلب) ? » */
export const askText = (e: DictEntry) => `${e.en} : ${headword(e)}${e.ar ? ` (${e.ar})` : ''} ?`;

/** The *À demander* question when nothing was found: « Comment dit-on “xyz” ? » */
export const notFoundText = (query: string) => `Comment dit-on « ${query.trim()} » ?`;

/** The dictionary screen, already filled in (Bibliothèque › « Chercher dans le dictionnaire »). */
export const dictionaryLink = (q: string) => `/dictionnaire?${new URLSearchParams({ q: q.trim() }).toString()}`;
