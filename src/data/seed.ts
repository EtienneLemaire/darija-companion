import type { Category } from '../domain/types';
import { newId } from '../domain/ids';

/** Starter topics (spec §7). All editable / deletable. */
export const STARTER_TOPICS = [
  'Salutations et présentations',
  'Famille et personnes',
  'Maison et routine',
  'Nourriture et boissons',
  'Café et restaurant',
  'Courses et argent',
  'Transport et directions',
  'Temps, dates et météo',
  'Travail et études',
  'Santé et besoins',
  'Sentiments et opinions',
  'Vie sociale et invitations',
  'Voyage et hébergement',
];

/** Starter situations (spec §6), flagged isSituation. Short names match the Home chips. */
export const STARTER_SITUATIONS: Array<{ name: string; description: string }> = [
  { name: 'Au café', description: 'Commander au café' },
  { name: 'Au marché', description: 'Faire les courses au marché' },
  { name: 'Se présenter', description: 'Se présenter' },
  { name: 'Demander son chemin', description: 'Demander son chemin' },
  { name: 'La famille', description: 'Parler de sa famille' },
  { name: 'Ma journée', description: 'Raconter sa journée ou son week-end' },
];

export function starterCategories(now: number): Category[] {
  // createdAt is staggered by 1 ms so the starter order is stable when sorting by it.
  return [
    ...STARTER_TOPICS.map((name, i) => ({
      id: newId(),
      name,
      isSituation: false,
      createdAt: now + i,
      updatedAt: now + i,
    })),
    ...STARTER_SITUATIONS.map((s, i) => ({
      id: newId(),
      name: s.name,
      description: s.description,
      isSituation: true,
      createdAt: now + STARTER_TOPICS.length + i,
      updatedAt: now + STARTER_TOPICS.length + i,
    })),
  ];
}
