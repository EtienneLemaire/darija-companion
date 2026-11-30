import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { backupRepo, itemsRepo, settingsRepo, validateBackup, type Backup } from '../../src/data';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('arabicOrigin: suggested vs confirmed Arabic (plan §6)', () => {
  it('is kept on create, on the item, the prof variant and verb forms', async () => {
    const verb = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      darijaArabic: 'بغا',
      arabicOrigin: 'suggested',
      verbForms: [
        {
          tense: 'accompli',
          person: 'ana',
          darijaLatin: 'bghit',
          darijaArabic: 'بغيت',
          arabicOrigin: 'suggested',
        },
        { tense: 'accompli', person: 'nta', darijaLatin: 'bghiti', darijaArabic: 'بغيتي' },
      ],
    });
    expect(verb.arabicOrigin).toBe('suggested');
    const d = (await itemsRepo.detail(verb.id))!;
    expect(d.variants[0].arabicOrigin).toBe('suggested');
    expect(d.verbForms.find((f) => f.person === 'ana')!.arabicOrigin).toBe('suggested');
    expect(d.verbForms.find((f) => f.person === 'nta')!).not.toHaveProperty('arabicOrigin');
  });

  it('is never set without Arabic', async () => {
    const item = await itemsRepo.create({
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      arabicOrigin: 'suggested',
    });
    expect(item).not.toHaveProperty('arabicOrigin');
  });

  it('is cleared when the user edits the Arabic, kept on other edits, cleared by Confirmer', async () => {
    const item = await itemsRepo.create({
      type: 'word',
      french: "l'argent",
      darijaLatin: 'l-flous',
      darijaArabic: 'الفلوس',
      arabicOrigin: 'suggested',
    });
    let after = await itemsRepo.update(item.id, { french: 'argent', darijaArabic: 'الفلوس' });
    expect(after.arabicOrigin).toBe('suggested');

    after = await itemsRepo.update(item.id, { darijaArabic: 'الفلوس ' });
    expect(after.arabicOrigin).toBe('suggested');

    after = await itemsRepo.update(item.id, { darijaArabic: 'لفلوس' });
    expect(after).not.toHaveProperty('arabicOrigin');

    after = await itemsRepo.update(item.id, { darijaArabic: 'الفلوس', arabicOrigin: 'suggested' });
    expect(after.arabicOrigin).toBe('suggested');
    await itemsRepo.confirmArabic(item.id);
    expect(await itemsRepo.get(item.id)).not.toHaveProperty('arabicOrigin');
    expect((await itemsRepo.detail(item.id))!.variants[0]).not.toHaveProperty('arabicOrigin');
  });

  it('verb forms: editing the Arabic confirms it, editing the Latin keeps it', async () => {
    const verb = await itemsRepo.create({ type: 'verb', french: 'vouloir', darijaLatin: 'bgha' });
    const base = { tense: 'accompli' as const, person: 'ana' as const };
    let f = await itemsRepo.setVerbForm(verb.id, {
      ...base,
      darijaLatin: 'bghit',
      darijaArabic: 'بغيت',
      arabicOrigin: 'suggested',
    });
    expect(f.arabicOrigin).toBe('suggested');
    f = await itemsRepo.setVerbForm(verb.id, { ...base, darijaLatin: 'bghiit', darijaArabic: 'بغيت' });
    expect(f.arabicOrigin).toBe('suggested');
    f = await itemsRepo.setVerbForm(verb.id, {
      ...base,
      darijaLatin: 'bghit',
      darijaArabic: 'بغيت',
      arabicOrigin: null,
    });
    expect(f).not.toHaveProperty('arabicOrigin');
  });

  it('notebook pairs come from items, variants and verb forms', async () => {
    const item = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      darijaArabic: 'بغا',
      verbForms: [{ tense: 'accompli', person: 'ana', darijaLatin: 'bghit', darijaArabic: 'بغيت' }],
    });
    await itemsRepo.addVariant(item.id, { darijaLatin: 'bgha2', darijaArabic: 'بغاء', source: 'manuel' });
    const pairs = await itemsRepo.arabicPairs();
    expect(pairs).toEqual(
      expect.arrayContaining([
        { latin: 'bgha', arabic: 'بغا' },
        { latin: 'bghit', arabic: 'بغيت' },
        { latin: 'bgha2', arabic: 'بغاء' },
      ]),
    );
  });

  it('setting "Suggérer l’écriture arabe" defaults to on', async () => {
    expect((await settingsRepo.get()).suggestArabic).toBe(true);
    expect((await settingsRepo.set({ suggestArabic: false })).suggestArabic).toBe(false);
  });
});

describe('backup round-trip with arabicOrigin', () => {
  it('keeps the field through export → replace import, and through merge', async () => {
    const item = await itemsRepo.create({
      type: 'word',
      french: "l'argent",
      darijaLatin: 'l-flous',
      darijaArabic: 'الفلوس',
      arabicOrigin: 'suggested',
    });
    const plain = await itemsRepo.create({
      type: 'word',
      french: 'cher',
      darijaLatin: 'ghali',
      darijaArabic: 'غالي',
    });
    const backup = clone(await backupRepo.exportAll());
    const report = validateBackup(backup);
    expect(report.ok).toBe(true);

    await db.items.clear();
    await backupRepo.importReplace(report.backup!);
    expect((await itemsRepo.get(item.id))!.arabicOrigin).toBe('suggested');
    expect(await itemsRepo.get(plain.id)).not.toHaveProperty('arabicOrigin');

    await db.items.delete(item.id);
    await backupRepo.importMerge(report.backup!);
    expect((await itemsRepo.get(item.id))!.arabicOrigin).toBe('suggested');
  });

  it('an old backup without the field still imports', async () => {
    const now = Date.now();
    // Format 1: no recordings or notes, and variants without `updatedAt` (format 3).
    const old: Omit<Backup, 'data'> & {
      data: Omit<Backup['data'], 'audioClips' | 'variants' | 'lessonNotes' | 'notePhotos'> & {
        variants: Array<Omit<Backup['data']['variants'][number], 'updatedAt'>>;
      };
    } = {
      app: 'darija-companion',
      schemaVersion: 1,
      exportedAt: now,
      data: {
        lessons: [],
        items: [
          {
            id: 'it1',
            type: 'word',
            french: "l'argent",
            darijaLatin: 'l-flous',
            darijaArabic: 'الفلوس',
            searchTokens: ['lflous'],
            createdAt: now,
            updatedAt: now,
          },
        ],
        verbForms: [],
        variants: [
          {
            id: 'v1',
            itemId: 'it1',
            darijaLatin: 'l-flous',
            darijaArabic: 'الفلوس',
            source: 'prof',
            isPreferred: true,
            createdAt: now,
          },
        ],
        categories: [],
        itemCategories: [],
        lessonItems: [],
        links: [],
        cards: [],
        reviewLog: [],
        toAsk: [],
        meta: [
          {
            key: 'settings',
            value: { showArabicByDefault: false, dailyNewLimit: 5, sessionSize: 20, enableCloze: false },
          },
        ],
      },
    };
    const report = validateBackup(clone(old));
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect(await itemsRepo.get('it1')).not.toHaveProperty('arabicOrigin');
    expect((await db.variants.get('v1'))!.updatedAt).toBe(now);
    // Old settings without the new toggle: it defaults to on.
    expect((await settingsRepo.get()).suggestArabic).toBe(true);
  });

  it('rejects an unknown arabicOrigin value', () => {
    const now = Date.now();
    const report = validateBackup({
      app: 'darija-companion',
      schemaVersion: 1,
      exportedAt: now,
      data: {
        items: [
          {
            id: 'it1',
            type: 'word',
            french: 'x',
            darijaLatin: 'x',
            darijaArabic: 'س',
            arabicOrigin: 'guessed',
            searchTokens: [],
            createdAt: now,
            updatedAt: now,
          },
        ],
      },
    });
    expect(report.ok).toBe(false);
  });
});
