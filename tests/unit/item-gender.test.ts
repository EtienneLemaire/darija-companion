import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { backupRepo, itemsRepo, validateBackup } from '../../src/data';
import { genderOf } from '../../src/domain/types';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('word gender (m. / f.)', () => {
  it('is saved on a word and absent when not set', async () => {
    const qahwa = await itemsRepo.create({ type: 'word', french: 'café', darijaLatin: 'qahwa', gender: 'f' });
    const atay = await itemsRepo.create({ type: 'word', french: 'thé', darijaLatin: 'atay' });
    expect(genderOf(qahwa)).toBe('f');
    expect(genderOf(atay)).toBeUndefined();
    expect('gender' in atay).toBe(false);
  });

  it('is ignored on verbs and sentences', async () => {
    const verb = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      gender: 'm',
    });
    const sentence = await itemsRepo.create({
      type: 'sentence',
      french: "C'est combien ?",
      darijaLatin: 'Bshhal hadi ?',
      gender: 'f',
    });
    expect('gender' in verb).toBe(false);
    expect('gender' in sentence).toBe(false);
    await itemsRepo.update(verb.id, { gender: 'f' });
    expect('gender' in (await itemsRepo.get(verb.id))!).toBe(false);
  });

  it('can be set, changed and cleared; other edits keep it', async () => {
    const dar = await itemsRepo.create({ type: 'word', french: 'maison', darijaLatin: 'dar' });
    await itemsRepo.update(dar.id, { gender: 'f' });
    expect(genderOf((await itemsRepo.get(dar.id))!)).toBe('f');
    await itemsRepo.update(dar.id, { notes: 'féminin sans -a' });
    expect(genderOf((await itemsRepo.get(dar.id))!)).toBe('f');
    await itemsRepo.update(dar.id, { gender: 'm' });
    expect(genderOf((await itemsRepo.get(dar.id))!)).toBe('m');
    await itemsRepo.update(dar.id, { gender: null });
    const cleared = (await itemsRepo.get(dar.id))!;
    expect('gender' in cleared).toBe(false);
  });

  it('survives a backup round trip', async () => {
    const ras = await itemsRepo.create({ type: 'word', french: 'tête', darijaLatin: 'ras', gender: 'm' });
    const backup = clone(await backupRepo.exportAll());
    db.close();
    await db.delete();
    await db.open();
    const report = validateBackup(backup);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect(genderOf((await itemsRepo.get(ras.id))!)).toBe('m');
  });

  it('rejects an unknown gender in a backup', async () => {
    await itemsRepo.create({ type: 'word', french: 'tête', darijaLatin: 'ras' });
    const backup = clone(await backupRepo.exportAll()) as unknown as {
      data: { items: Record<string, unknown>[] };
    };
    backup.data.items[0].gender = 'x';
    expect(validateBackup(backup).ok).toBe(false);
  });
});
