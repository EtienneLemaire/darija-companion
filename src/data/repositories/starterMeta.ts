import { db } from '../db';
import type { Dialect } from '../starter/content';

/** Meta row of the Vocabulaire de départ (exported with backups): which items came from the set. */
export const STARTER_META_KEY = 'starterPack';

export const DIALECT_LABEL: Record<Dialect, string> = {
  ma: 'Darija marocaine',
  dz: 'Darija algérienne',
};

/** Everyone heard in ../starter/voices.json, credited in Réglages › À propos (checked by a unit test). */
export const VOICE_SPEAKERS = [
  'Fenakhay',
  'Anass Sedrati',
  'XANA000',
  'Ideophagous',
  'derdakiilias',
  'Oumaima Loudini',
] as const;

export interface StarterMeta {
  dialect: Dialect;
  itemIds: string[];
  addedAt: number;
}

function readMeta(value: unknown): StarterMeta | undefined {
  const v = value as Partial<StarterMeta> | undefined;
  if (!v || (v.dialect !== 'ma' && v.dialect !== 'dz') || !Array.isArray(v.itemIds)) return undefined;
  return {
    dialect: v.dialect,
    itemIds: v.itemIds.filter((id): id is string => typeof id === 'string'),
    addedAt: typeof v.addedAt === 'number' ? v.addedAt : 0,
  };
}

export async function getStarterMeta(): Promise<StarterMeta | undefined> {
  return readMeta((await db.meta.get(STARTER_META_KEY))?.value);
}
