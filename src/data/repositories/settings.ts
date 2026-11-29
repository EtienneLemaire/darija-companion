import { db } from '../db';
import { settingsSchema } from '../../domain/schemas';
import { DEFAULT_SETTINGS, type Settings } from '../../domain/types';

const KEY = 'settings';

export const settingsRepo = {
  async get(): Promise<Settings> {
    const row = await db.meta.get(KEY);
    const parsed = settingsSchema.partial().safeParse(row?.value ?? {});
    return { ...DEFAULT_SETTINGS, ...(parsed.success ? parsed.data : {}) };
  },

  async set(patch: Partial<Settings>): Promise<Settings> {
    const next = settingsSchema.parse({ ...(await this.get()), ...patch });
    await db.meta.put({ key: KEY, value: next });
    return next;
  },

  async lastBackupAt(): Promise<number | undefined> {
    const row = await db.meta.get('lastBackupAt');
    return typeof row?.value === 'number' ? row.value : undefined;
  },
};
