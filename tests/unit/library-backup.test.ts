import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import {
  backupRepo,
  cardsRepo,
  categoriesRepo,
  itemsRepo,
  lessonsRepo,
  settingsRepo,
  toAskRepo,
  validateBackup,
  audioRepo,
  type Backup,
} from '../../src/data';
import { BACKUP_SCHEMA_VERSION } from '../../src/data/backup';
import { loadBulkData, loadSampleData } from '../../src/data/devSeed';

const lesson = (n = 8, title = 'Au marché') => lessonsRepo.create({ number: n, title, date: '2026-11-24' });
const word = (french: string, darijaLatin: string, extra = {}) => ({
  type: 'word' as const,
  french,
  darijaLatin,
  ...extra,
});
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('variants', () => {
  it('marking a variant preferred changes the shown form, keeps every variant and the prof form', async () => {
    const item = await itemsRepo.create(word("l'argent", 'l-flous', { darijaArabic: 'الفلوس' }));
    const v = await itemsRepo.addVariant(item.id, { darijaLatin: 'flouss', source: 'manuel' });
    await itemsRepo.setPreferredVariant(v.id);
    let d = (await itemsRepo.detail(item.id))!;
    expect(d.item.darijaLatin).toBe('flouss');
    expect(d.item.darijaArabic).toBe('الفلوس');
    expect(d.variants.find((x) => x.source === 'prof')).toMatchObject({
      darijaLatin: 'l-flous',
      isPreferred: false,
    });
    expect(d.variants.find((x) => x.id === v.id)!.isPreferred).toBe(true);
    // Still findable by both spellings.
    expect((await itemsRepo.search('lflous')).map((i) => i.id)).toEqual([item.id]);

    const prof = d.variants.find((x) => x.source === 'prof')!;
    await itemsRepo.setPreferredVariant(prof.id);
    d = (await itemsRepo.detail(item.id))!;
    expect(d.item.darijaLatin).toBe('l-flous');
    expect(d.variants).toHaveLength(2);
  });

  it('never deletes or respells the teacher form', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    const prof = (await itemsRepo.detail(item.id))!.variants[0];
    await expect(itemsRepo.deleteVariant(prof.id)).rejects.toThrow(/prof/);
    await itemsRepo.updateVariant(prof.id, { darijaLatin: 'ghaali', darijaArabic: 'غالي' });
    const after = (await itemsRepo.detail(item.id))!.variants[0];
    expect(after).toMatchObject({ darijaLatin: 'ghali', darijaArabic: 'غالي', source: 'prof' });
  });

  it('editing the main Darija keeps the prof variant and moves the preferred flag', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    await itemsRepo.update(item.id, { darijaLatin: 'ghaali' });
    const d = (await itemsRepo.detail(item.id))!;
    expect(d.item.darijaLatin).toBe('ghaali');
    expect(d.variants).toEqual([
      expect.objectContaining({ source: 'prof', darijaLatin: 'ghali', isPreferred: false }),
    ]);
  });
});

describe('items — lessons, links, deletion', () => {
  it('an item can belong to several lessons and themes', async () => {
    const l5 = await lesson(5, 'Courses');
    const l8 = await lesson(8);
    const item = await itemsRepo.create(word('cher', 'ghali'), { lessonId: l5.id });
    await itemsRepo.setLessons(item.id, [l5.id, l8.id]);
    const topics = await categoriesRepo.topics();
    await itemsRepo.setCategories(item.id, [topics[0].id, topics[1].id]);
    const d = (await itemsRepo.detail(item.id))!;
    expect(d.lessons.map((l) => l.number)).toEqual([5, 8]);
    expect(d.categories).toHaveLength(2);
    await itemsRepo.setLessons(item.id, [l8.id]);
    expect((await itemsRepo.detail(item.id))!.lessons.map((l) => l.number)).toEqual([8]);
  });

  it('related links work both ways and can be removed', async () => {
    const a = await itemsRepo.create(word("l'argent", 'l-flous'));
    const b = await itemsRepo.create(word('payer', 'khlles'));
    await itemsRepo.linkRelated(a.id, b.id);
    expect((await itemsRepo.detail(b.id))!.related.map((i) => i.id)).toEqual([a.id]);
    await itemsRepo.unlinkRelated(b.id, a.id);
    expect((await itemsRepo.detail(a.id))!.related).toEqual([]);
  });

  it('permanent deletion removes the item and everything attached', async () => {
    const l = await lesson();
    const w = await itemsRepo.create(word('le thé', 'atay'), { lessonId: l.id });
    const s = await itemsRepo.create({
      type: 'sentence',
      french: 'Un thé',
      darijaLatin: 'Wa7d atay',
      linkedItemIds: [w.id],
    });
    const q = await itemsRepo.create({
      type: 'sentence',
      french: 'Tu veux ?',
      darijaLatin: 'Bghiti ?',
      replyToId: s.id,
    });
    for (const c of await cardsRepo.of(w.id)) await cardsRepo.rate(c.id, 'good');
    await itemsRepo.deletePermanently(w.id);
    expect(await itemsRepo.get(w.id)).toBeUndefined();
    expect(await db.cards.where('itemId').equals(w.id).count()).toBe(0);
    expect(await db.reviewLog.count()).toBe(0);
    expect(await db.links.count()).toBe(0);
    expect(await lessonsRepo.itemsOf(l.id)).toEqual([]);
    await itemsRepo.deletePermanently(s.id);
    const question = await itemsRepo.get(q.id);
    expect(question && question.type === 'sentence' && question.replyToId).toBeFalsy();
  });
});

describe('library()', () => {
  it('returns rows with status, lesson numbers and chip counts', async () => {
    const l = await lesson(8);
    const a = await itemsRepo.create(word('cher', 'ghali', { darijaArabic: 'غالي' }), { lessonId: l.id });
    const b = await itemsRepo.create(word('bon marché', 'rkhis'), { lessonId: l.id });
    for (const c of await cardsRepo.of(a.id))
      await cardsRepo.rate(c.id, 'good', { now: Date.now() - 400 * 86_400_000 });
    const all = await itemsRepo.library('', { type: 'word' });
    expect(all.counts).toEqual({ due: 1, incomplete: 1, toVerify: 0 });
    expect(all.statuses.get(a.id)).toBe('due');
    expect(all.statuses.get(b.id)).toBe('new');
    expect(all.lessonNumbers.get(a.id)).toEqual([8]);
    expect((await itemsRepo.library('', { type: 'word', status: 'due' })).items.map((i) => i.id)).toEqual([
      a.id,
    ]);
    expect((await itemsRepo.library('', { type: 'word', incomplete: true })).items.map((i) => i.id)).toEqual([
      b.id,
    ]);
    await itemsRepo.archive(b.id);
    expect(
      (await itemsRepo.library('', { type: 'word', archivedOnly: true })).items.map((i) => i.id),
    ).toEqual([b.id]);
  });

  it('stays fast with ~2 000 items (performance check)', async () => {
    await loadBulkData(2000);
    expect(await db.items.count()).toBe(2000);
    let t = performance.now();
    const r = await itemsRepo.library('', { type: 'word', limit: 100 });
    const listMs = performance.now() - t;
    expect(r.items).toHaveLength(100);
    expect(r.total).toBe(1200);
    t = performance.now();
    const found = await itemsRepo.search('marche 1');
    const searchMs = performance.now() - t;
    expect(found.length).toBeGreaterThan(0);
    // Generous bounds for fake-indexeddb in CI; the WebView is much faster.
    expect(listMs).toBeLessThan(5000);
    expect(searchMs).toBeLessThan(2000);
  }, 30_000);
});

describe('situation view', () => {
  it('lists words, verbs, useful sentences (verified first) and questions with their answer', async () => {
    await loadSampleData();
    const cafe = (await categoriesRepo.situations()).find((c) => c.name === 'Au café')!;
    const v = await itemsRepo.situation(cafe.id);
    expect(v.words.map((w) => w.darijaLatin)).toContain('atay');
    expect(v.verbs.map((w) => w.darijaLatin)).toEqual(expect.arrayContaining(['bgha', 'jab']));
    expect(v.questions.map((q) => [q.question.darijaLatin, q.answer?.darijaLatin])).toEqual(
      expect.arrayContaining([['Shnou bghiti ?', 'Bghit atay b n-na3na3.']]),
    );
    expect(v.sentences.every((s) => !(s.type === 'sentence' && s.replyToId))).toBe(true);
    const firstUnverified = v.sentences.findIndex((s) => !(s.type === 'sentence' && s.verified));
    if (firstUnverified >= 0)
      expect(v.sentences.slice(firstUnverified).every((s) => !(s.type === 'sentence' && s.verified))).toBe(
        true,
      );
  });

  it('finds saved examples for a sentence-builder template', async () => {
    await loadSampleData();
    const atay = (await itemsRepo.search('atay', { type: 'word' }))[0];
    const ex = await itemsRepo.templateExamples('want', atay.id);
    expect(ex.length).toBeGreaterThanOrEqual(2);
    expect(ex[0].usesItem).toBe(true);
    expect(ex.every(({ sentence }) => /^je (veux|voudrais)/i.test(sentence.french))).toBe(true);
  });
});

describe('backup', () => {
  async function fixture() {
    const l = await lesson();
    const w = await itemsRepo.create(word("l'argent", 'l-flous', { darijaArabic: 'الفلوس' }), {
      lessonId: l.id,
    });
    await itemsRepo.addVariant(w.id, { darijaLatin: 'flouss', source: 'manuel' });
    const v = await itemsRepo.create({
      type: 'verb',
      french: 'vouloir',
      darijaLatin: 'bgha',
      verbForms: [{ tense: 'accompli', person: 'ana', darijaLatin: 'bghit' }],
    });
    await itemsRepo.linkRelated(w.id, v.id);
    for (const c of await cardsRepo.of(w.id)) await cardsRepo.rate(c.id, 'good');
    await toAskRepo.add('Comment dit-on « la monnaie » ?');
    await settingsRepo.set({ dailyNewLimit: 7 });
    return { l, w, v };
  }

  it('export → wipe → replace import restores content and review state', async () => {
    const { w } = await fixture();
    const before = {
      cards: await db.cards.orderBy('id').toArray(),
      items: await db.items.orderBy('id').toArray(),
      logs: await db.reviewLog.count(),
    };
    const backup = clone(await backupRepo.exportAll());
    // The export alone isn't a backup: the screen records it once the file was handed over.
    expect(await backupRepo.lastBackupAt()).toBeUndefined();
    await backupRepo.markBackedUp(backup.exportedAt);
    expect(await backupRepo.lastBackupAt()).toBe(backup.exportedAt);

    db.close();
    await db.delete();
    await db.open();
    expect(await db.items.count()).toBe(0);

    const report = validateBackup(backup);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);

    expect(await db.items.orderBy('id').toArray()).toEqual(before.items);
    expect(await db.cards.orderBy('id').toArray()).toEqual(before.cards);
    expect(await db.reviewLog.count()).toBe(before.logs);
    expect(await cardsRepo.statusOf(w.id)).toBe('learning');
    expect((await itemsRepo.detail(w.id))!.variants).toHaveLength(2);
    expect((await settingsRepo.get()).dailyNewLimit).toBe(7);
    expect(await toAskRepo.open()).toHaveLength(1);
    // Starter categories come from the backup, not duplicated.
    expect(await db.categories.count()).toBe(backup.data.categories.length);
  });

  it('merge adds what is missing and keeps the newest version of each row', async () => {
    const { w } = await fixture();
    const backup = clone(await backupRepo.exportAll());
    // After the export: one item edited here, another added here.
    await itemsRepo.update(w.id, { notes: 'note locale, plus récente' });
    const local = await itemsRepo.create(word('cher', 'ghali'));
    // In the backup: an item that doesn't exist here.
    const extra = clone(backup.data.items[0]);
    extra.id = 'from-backup';
    extra.french = 'depuis la sauvegarde';
    backup.data.items.push(extra);

    const report = validateBackup(backup);
    await backupRepo.importMerge(report.backup!);
    expect((await itemsRepo.get(w.id))!.notes).toBe('note locale, plus récente');
    expect(await itemsRepo.get(local.id)).toBeDefined();
    expect((await itemsRepo.get('from-backup'))!.french).toBe('depuis la sauvegarde');
  });

  it('review v2 fields (hinted, toAsk itemId / reason) round-trip; files without them still import', async () => {
    const { w } = await fixture();
    const [c] = await cardsRepo.of(w.id);
    await cardsRepo.rate(c.id, 'hard', { hinted: true });
    await toAskRepo.add('l-flous — argent : à revoir avec toi', undefined, { itemId: w.id, reason: 'rework' });
    const backup = clone(await backupRepo.exportAll());
    db.close();
    await db.delete();
    await db.open();
    const report = validateBackup(backup);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect((await db.reviewLog.toArray()).some((l) => l.hinted)).toBe(true);
    expect([...(await toAskRepo.openItemIds())]).toEqual([w.id]);
    expect((await toAskRepo.openForItem(w.id))!.reason).toBe('rework');

    // An older file: none of these fields.
    for (const l of backup.data.reviewLog) delete l.hinted;
    for (const t of backup.data.toAsk) {
      delete t.itemId;
      delete t.reason;
    }
    expect(validateBackup(backup).ok).toBe(true);
    // A bad reason is refused.
    const bad = clone(backup);
    (bad.data.toAsk[0] as unknown as { reason: string }).reason = 'autre';
    expect(validateBackup(bad).ok).toBe(false);
  });

  it('merge maps categories with the same name onto the existing ones', async () => {
    await fixture();
    const backup = clone(await backupRepo.exportAll());
    const cafeHere = (await categoriesRepo.situations()).find((c) => c.name === 'Au café')!;
    const cafeThere = backup.data.categories.find((c) => c.name === 'Au café')!;
    cafeThere.id = 'other-device-cafe';
    const item = clone(backup.data.items[0]);
    item.id = 'tagged';
    backup.data.items.push(item);
    backup.data.itemCategories.push({ itemId: 'tagged', categoryId: 'other-device-cafe' });

    await backupRepo.importMerge(validateBackup(backup).backup!);
    expect(await db.categories.where('name').equals('Au café').count()).toBe(1);
    expect((await itemsRepo.detail('tagged'))!.categories.map((c) => c.id)).toEqual([cafeHere.id]);
  });

  it('merge applies newer variant edits, answered questions and theme renames; older ones never win', async () => {
    const { w } = await fixture();
    const backup = clone(await backupRepo.exportAll());
    const later = Date.now() + 60_000;
    // Changed on the other device after this one's data: the file is newer.
    const variant = backup.data.variants.find((v) => v.itemId === w.id && v.source === 'manuel')!;
    Object.assign(variant, { darijaArabic: 'فلوس', notes: 'à Fès', updatedAt: later });
    Object.assign(backup.data.toAsk[0], { doneAt: later, updatedAt: later });
    const topic = backup.data.categories.find((c) => c.name === 'Courses et argent')!;
    Object.assign(topic, { name: 'Argent', updatedAt: later });
    // Changed here after the export: this device is newer. (Starter rows are dated a few ms
    // ahead for a stable order: date the file's copy back, as if exported a while ago.)
    const cafe = (await categoriesRepo.situations()).find((c) => c.name === 'Au café')!;
    backup.data.categories.find((c) => c.id === cafe.id)!.updatedAt = cafe.createdAt - 60_000;
    await categoriesRepo.rename(cafe.id, 'Au café du coin');

    await backupRepo.importMerge(validateBackup(backup).backup!);
    expect(await db.variants.get(variant.id)).toMatchObject({ darijaArabic: 'فلوس', notes: 'à Fès' });
    expect(await toAskRepo.open()).toHaveLength(0);
    expect((await categoriesRepo.get(topic.id))!.name).toBe('Argent');
    expect((await categoriesRepo.get(cafe.id))!.name).toBe('Au café du coin');
  });

  it('every write to variants, themes and questions moves their updatedAt', async () => {
    const { w } = await fixture();
    const t0 = Date.now() - 1;
    const back = async () => {
      // Make every row look old, then check the write below moves it forward.
      await db.variants.toCollection().modify({ updatedAt: 0 });
      await db.categories.toCollection().modify({ updatedAt: 0 });
      await db.toAsk.toCollection().modify({ updatedAt: 0 });
    };
    const manuel = (await db.variants.where('itemId').equals(w.id).toArray()).find((v) => v.source === 'manuel')!;
    await back();
    await itemsRepo.updateVariant(manuel.id, { notes: 'oral' });
    expect((await db.variants.get(manuel.id))!.updatedAt).toBeGreaterThan(t0);
    await back();
    await itemsRepo.setPreferredVariant(manuel.id); // the prof form loses the flag, this one gets it
    expect((await db.variants.where('itemId').equals(w.id).toArray()).every((v) => v.updatedAt > t0)).toBe(true);
    const [q] = await toAskRepo.open();
    await back();
    await toAskRepo.markDone(q.id);
    expect((await db.toAsk.get(q.id))!.updatedAt).toBeGreaterThan(t0);
    await back();
    await toAskRepo.reopen(q.id);
    expect((await db.toAsk.get(q.id))!.updatedAt).toBeGreaterThan(t0);
    const [topic] = await categoriesRepo.topics();
    await back();
    await categoriesRepo.rename(topic.id, 'Nouveau nom');
    expect((await categoriesRepo.get(topic.id))!.updatedAt).toBeGreaterThan(t0);
    await expect(categoriesRepo.rename(topic.id, '  ')).rejects.toThrow();
  });

  it('a format 2 file (no updatedAt on variants, themes, questions) still imports', async () => {
    await fixture();
    await toAskRepo.markDone((await toAskRepo.open())[0].id);
    const backup = clone(await backupRepo.exportAll());
    const old = clone(backup) as unknown as {
      schemaVersion: number;
      data: Record<'variants' | 'categories' | 'toAsk', Array<Record<string, unknown>>>;
    };
    old.schemaVersion = 2;
    for (const table of ['variants', 'categories', 'toAsk'] as const)
      for (const row of old.data[table]) delete row.updatedAt;
    const report = validateBackup(old);
    expect(report.ok).toBe(true);
    const d = report.backup!.data;
    expect(d.variants.every((v) => v.updatedAt === v.createdAt)).toBe(true);
    expect(d.categories.every((c) => c.updatedAt === c.createdAt)).toBe(true);
    expect(d.toAsk[0].updatedAt).toBe(d.toAsk[0].doneAt);
    await backupRepo.importReplace(report.backup!);
    expect(await db.variants.count()).toBe(backup.data.variants.length);
  });

  it('rejects files that are not valid backups, with a readable report', () => {
    expect(validateBackup({ hello: 'world' }).ok).toBe(false);
    expect(validateBackup(null).errors[0].message).toMatch(/racine|attendu|Expected|Required/i);
    const bad: Backup = {
      app: 'darija-companion',
      schemaVersion: 1,
      exportedAt: 1,
      data: { items: [{ id: 'x', type: 'word', french: '', darijaLatin: 'a' }] } as never,
    };
    const r = validateBackup(bad);
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatchObject({ table: 'items', index: 0 });
    expect(validateBackup({ ...bad, schemaVersion: 99 }).errors[0].message).toMatch(/plus récente/);
  });

  it('drops dangling links with a warning instead of importing them', async () => {
    await fixture();
    const backup = clone(await backupRepo.exportAll());
    backup.data.lessonItems.push({ lessonId: backup.data.lessons[0].id, itemId: 'ghost', addedAt: 1 });
    const r = validateBackup(backup);
    expect(r.ok).toBe(true);
    expect(r.warnings).toHaveLength(1);
    expect(r.backup!.data.lessonItems.some((l) => l.itemId === 'ghost')).toBe(false);
  });

  it('reminds after 14 days without a backup', async () => {
    await fixture();
    const few = { minItems: 1 };
    expect((await backupRepo.needsReminder(Date.now(), few)).due).toBe(false);
    expect((await backupRepo.needsReminder(Date.now() + 15 * 86_400_000, few)).due).toBe(true);
    await backupRepo.markBackedUp(Date.now() + 15 * 86_400_000);
    expect((await backupRepo.needsReminder(Date.now() + 16 * 86_400_000, few)).due).toBe(false);
  });
});

describe('backup v2 — audio recordings and shared carnet', () => {
  const clip = (size: number, fill: number) => ({
    data: Uint8Array.from({ length: size }, (_, i) => (i * fill) % 256).buffer,
    mime: 'audio/webm;codecs=opus',
    durationMs: 1200,
  });
  const later = () => new Promise((r) => setTimeout(r, 5));

  async function withAudio() {
    const w = await itemsRepo.create(word('cher', 'ghali'), { audio: clip(4000, 7) });
    const s = await itemsRepo.create({ type: 'sentence', french: 'Un thé', darijaLatin: 'Wa7d atay' });
    for (const c of await cardsRepo.of(w.id)) await cardsRepo.rate(c.id, 'good');
    return { w, s };
  }

  it('round-trips recordings through the file (identical bytes after base64)', async () => {
    const { w } = await withAudio();
    const before = (await audioRepo.forItem(w.id))!;
    const file = clone(await backupRepo.exportAll());
    expect(file.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(file.kind).toBe('backup');
    expect(typeof file.data.audioClips[0].data).toBe('string');

    db.close();
    await db.delete();
    await db.open();
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    const after = (await audioRepo.forItem(w.id))!;
    expect(new Uint8Array(after.data)).toEqual(new Uint8Array(before.data));
    expect(after).toMatchObject({ id: before.id, bytes: 4000, durationMs: 1200 });
  });

  it('still imports a v1 file (no recordings, no kind)', async () => {
    await withAudio();
    const file = clone(await backupRepo.exportAll()) as unknown as Record<string, unknown> & {
      data: Record<string, unknown>;
    };
    file.schemaVersion = 1;
    delete file.kind;
    delete file.data.audioClips;
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    expect(report.kind).toBe('backup');
    expect(report.backup!.data.audioClips).toEqual([]);
    await backupRepo.importReplace(report.backup!);
    expect(await db.audioClips.count()).toBe(0);
  });

  it('drops a recording whose item is missing, with a warning', async () => {
    await withAudio();
    const file = clone(await backupRepo.exportAll());
    file.data.audioClips[0].ownerId = 'ghost';
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    expect(report.warnings.map((w) => w.table)).toEqual(['audioClips']);
    expect(report.backup!.data.audioClips).toEqual([]);
  });

  it('rejects a recording whose size does not match its bytes', async () => {
    await withAudio();
    const file = clone(await backupRepo.exportAll());
    file.data.audioClips[0].bytes = 3999;
    const report = validateBackup(file);
    expect(report.ok).toBe(false);
    expect(report.errors[0]).toMatchObject({ table: 'audioClips', index: 0 });
  });

  it('merge keeps the newest recording of each item', async () => {
    const { w, s } = await withAudio();
    const file = clone(await backupRepo.exportAll());
    await later();
    await audioRepo.save(w.id, clip(3000, 3)); // newer here
    await audioRepo.save(s.id, clip(2000, 5));
    // In the file: an older one for w, and a newer one for s.
    file.data.audioClips.push({
      ...file.data.audioClips[0],
      id: 'file-s',
      ownerId: s.id,
      updatedAt: Date.now() + 60_000,
    });
    await backupRepo.importMerge(validateBackup(file).backup!);
    expect((await audioRepo.forItem(w.id))!.bytes).toBe(3000);
    expect(await audioRepo.forItem(s.id)).toMatchObject({ id: 'file-s', bytes: 4000 });
    expect(await db.audioClips.count()).toBe(2);
  });

  it('can export without the recordings', async () => {
    await withAudio();
    const file = await backupRepo.exportAll(Date.now(), { includeAudio: false });
    expect(file.data.audioClips).toEqual([]);
    expect(file.data.items.length).toBe(2);
  });

  it('a carnet carries content and recordings, never review state, doubts or settings', async () => {
    const { w } = await withAudio();
    const archived = await itemsRepo.create(word('vieux', 'qdim'));
    await itemsRepo.archive(archived.id);
    await toAskRepo.add('Une question perso');
    await settingsRepo.set({ dailyNewLimit: 9 });
    const carnet = clone(await backupRepo.exportCarnet());
    expect(carnet.kind).toBe('carnet');
    for (const k of ['cards', 'reviewLog', 'toAsk', 'meta']) expect(carnet.data).not.toHaveProperty(k);
    expect(carnet.data.items.map((i) => i.id)).not.toContain(archived.id);
    expect(carnet.data.audioClips.map((c) => c.ownerId)).toEqual([w.id]);
    expect(carnet.data.lessons).toEqual([]);
    expect(await backupRepo.lastBackupAt()).toBeUndefined();
  });

  it('a carnet import adds new cards and never touches existing review state', async () => {
    const { w, s } = await withAudio();
    const l = await lesson();
    await itemsRepo.linkToLesson(s.id, l.id);
    const carnet = clone(await backupRepo.exportCarnet({ includeLessons: true }));
    // Smuggled progress in the file is ignored.
    (carnet.data as Record<string, unknown>).cards = [{ id: 'x' }];
    // The receiver: has `w` (with its own progress), not `s`.
    await itemsRepo.deletePermanently(s.id);
    const wCards = await db.cards.where('itemId').equals(w.id).sortBy('id');
    const logs = await db.reviewLog.count();

    const report = validateBackup(carnet);
    expect(report.ok).toBe(true);
    expect(report.kind).toBe('carnet');
    await expect(backupRepo.importReplace(report.backup!)).rejects.toThrow(/fusionne/);
    const result = await backupRepo.importMerge(report.backup!);
    expect(result).toMatchObject({ kind: 'carnet', mode: 'merge', newCards: 2 });

    expect(await db.cards.where('itemId').equals(w.id).sortBy('id')).toEqual(wCards);
    expect(await db.reviewLog.count()).toBe(logs);
    const sCards = await cardsRepo.of(s.id);
    expect(sCards.map((c) => c.state)).toEqual(['new', 'new']);
    expect(await cardsRepo.statusOf(s.id)).toBe('new');
    expect((await lessonsRepo.itemsOf(l.id)).map((i) => i.id)).toEqual([s.id]);
    expect(await audioRepo.forItem(w.id)).toBeDefined();
  });
});
