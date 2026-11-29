import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { backupRepo, itemsRepo, validateBackup, type BackupFile } from '../../src/data';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const fromDictionary = () =>
  itemsRepo.create({
    type: 'word',
    french: 'chien',
    darijaLatin: 'kelb',
    darijaArabic: 'كلب',
    arabicOrigin: 'suggested',
    darijaOrigin: 'dictionary',
    notes: 'Anglais : dog · Dictionnaire DODa',
  });

describe('darijaOrigin: dictionary items to check (DICTIONARY_PLAN.md §5.2)', () => {
  it('is kept on create', async () => {
    const item = await fromDictionary();
    expect(item.darijaOrigin).toBe('dictionary');
    expect(item.arabicOrigin).toBe('suggested');
  });

  it('markVerified clears both origins', async () => {
    const item = await fromDictionary();
    await itemsRepo.markVerified(item.id);
    const after = (await itemsRepo.get(item.id))!;
    expect(after.darijaOrigin).toBeUndefined();
    expect(after.arabicOrigin).toBeUndefined();
    expect(after.darijaArabic).toBe('كلب');
    const prof = (await db.variants.where('itemId').equals(item.id).toArray())[0];
    expect(prof.arabicOrigin).toBeUndefined();
  });

  it('editing the Darija by hand clears it; other edits keep it', async () => {
    const item = await fromDictionary();
    await itemsRepo.update(item.id, { french: 'le chien', darijaLatin: 'kelb' });
    expect((await itemsRepo.get(item.id))!.darijaOrigin).toBe('dictionary');
    await itemsRepo.update(item.id, { darijaLatin: 'kalb' });
    expect((await itemsRepo.get(item.id))!.darijaOrigin).toBeUndefined();
  });

  it('the library "À vérifier" filter lists unverified dictionary items', async () => {
    const item = await fromDictionary();
    await itemsRepo.create({ type: 'word', french: 'chat', darijaLatin: 'mech' });
    let lib = await itemsRepo.library('', { type: 'word', toVerify: true });
    expect(lib.items.map((i) => i.id)).toEqual([item.id]);
    expect(lib.counts.toVerify).toBe(1);
    await itemsRepo.markVerified(item.id);
    lib = await itemsRepo.library('', { type: 'word', toVerify: true });
    expect(lib.items).toEqual([]);
    expect(lib.counts.toVerify).toBe(0);
  });

  it('survives export → import', async () => {
    const item = await fromDictionary();
    const backup = clone(await backupRepo.exportAll());
    const report = validateBackup(backup);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect((await itemsRepo.get(item.id))!.darijaOrigin).toBe('dictionary');
  });

  it('a backup from before the field still imports', async () => {
    const item = await itemsRepo.create({ type: 'word', french: 'chat', darijaLatin: 'mech' });
    const backup = clone(await backupRepo.exportAll()) as BackupFile;
    expect('darijaOrigin' in backup.data.items[0]).toBe(false);
    const report = validateBackup(backup);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect((await itemsRepo.get(item.id))!.darijaOrigin).toBeUndefined();
  });

  it('rejects an unknown origin in a backup', async () => {
    await fromDictionary();
    const backup = clone(await backupRepo.exportAll()) as BackupFile;
    (backup.data.items[0] as { darijaOrigin?: string }).darijaOrigin = 'internet';
    expect(validateBackup(backup).ok).toBe(false);
  });
});

describe('matchDarija: "Déjà dans ton carnet" (§4.3)', () => {
  it('matches any spelling through the lookup key, or the Arabic', async () => {
    const kelb = await itemsRepo.create({ type: 'word', french: 'chien', darijaLatin: 'kelb' });
    const flous = await itemsRepo.create({
      type: 'word',
      french: "l'argent",
      darijaLatin: 'l-flous',
      darijaArabic: 'فلوس',
    });
    const res = await itemsRepo.matchDarija([
      { latin: ['klb', 'kalb'], arabic: 'كلب' },
      { latin: ['flouss'], arabic: 'فلوس' },
      { latin: ['mech'], arabic: 'مش' },
    ]);
    expect(res.map((i) => i?.id ?? null)).toEqual([kelb.id, flous.id, null]);
  });

  it('matches a variant spelling and skips archived items', async () => {
    const item = await itemsRepo.create({ type: 'word', french: 'thé', darijaLatin: 'atay' });
    await itemsRepo.addVariant(item.id, { darijaLatin: 'ataay', source: 'manuel' });
    expect((await itemsRepo.matchDarija([{ latin: ['ataay'] }]))[0]?.id).toBe(item.id);
    await itemsRepo.archive(item.id);
    expect((await itemsRepo.matchDarija([{ latin: ['ataay'] }]))[0]).toBeNull();
  });
});
