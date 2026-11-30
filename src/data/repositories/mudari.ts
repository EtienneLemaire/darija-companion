import { db } from '../db';
import type { Mudari } from '../../domain/verbs';

/** Inaccompli at `howa` (muḍāriʿ) of each verb that has one: `kteb / ykteb` headwords. */
export async function mudariOf(verbIds: string[]): Promise<Map<string, Mudari>> {
  if (!verbIds.length) return new Map();
  const forms = await db.verbForms
    .where('[verbId+tense+person]')
    .anyOf(verbIds.map((id) => [id, 'inaccompli', 'howa']))
    .toArray();
  return new Map(forms.map((f) => [f.verbId, { latin: f.darijaLatin, arabic: f.darijaArabic }]));
}
