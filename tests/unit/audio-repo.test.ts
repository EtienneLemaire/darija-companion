import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { audioRepo, itemsRepo, lessonsRepo } from '../../src/data';

const clipOf = (size: number, fill = 1) => ({
  data: new Uint8Array(size).fill(fill).buffer,
  mime: 'audio/webm;codecs=opus',
  durationMs: 1100,
});
const word = (french: string, darijaLatin: string) => ({ type: 'word' as const, french, darijaLatin });
const later = () => new Promise((r) => setTimeout(r, 5));

describe('audioRepo', () => {
  it('saves, replaces and removes the item recording, moving the item updatedAt each time', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    await later();
    const first = await audioRepo.save(item.id, clipOf(4000));
    expect(first).toMatchObject({ ownerType: 'item', ownerId: item.id, bytes: 4000, durationMs: 1100 });
    const afterSave = (await itemsRepo.get(item.id))!.updatedAt;
    expect(afterSave).toBeGreaterThan(item.updatedAt);

    await later();
    const second = await audioRepo.save(item.id, clipOf(3000, 2));
    expect(second.id).toBe(first.id); // replaced, not added
    expect(second.createdAt).toBe(first.createdAt);
    expect(await db.audioClips.count()).toBe(1);
    const stored = (await audioRepo.forItem(item.id))!;
    expect(stored.bytes).toBe(3000);
    expect(new Uint8Array(stored.data)[0]).toBe(2);
    expect((await itemsRepo.get(item.id))!.updatedAt).toBeGreaterThan(afterSave);

    await later();
    await audioRepo.remove(item.id);
    expect(await audioRepo.forItem(item.id)).toBeUndefined();
  });

  it('refuses an empty, oversized or non-audio recording', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'));
    await expect(audioRepo.save(item.id, clipOf(0))).rejects.toThrow();
    await expect(audioRepo.save(item.id, clipOf(600 * 1024))).rejects.toThrow(/lourd/);
    await expect(audioRepo.save(item.id, { ...clipOf(10), mime: 'text/plain' })).rejects.toThrow();
    await expect(audioRepo.save('ghost', clipOf(10))).rejects.toThrow(/introuvable/);
  });

  it('is saved with the item by create / update (null removes it)', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'), { audio: clipOf(500) });
    expect((await audioRepo.forItem(item.id))!.bytes).toBe(500);
    await itemsRepo.update(item.id, { notes: 'x' }, { audio: clipOf(700) });
    expect((await audioRepo.forItem(item.id))!.bytes).toBe(700);
    await itemsRepo.update(item.id, { notes: 'y' });
    expect((await audioRepo.forItem(item.id))!.bytes).toBe(700);
    await itemsRepo.update(item.id, { notes: 'z' }, { audio: null });
    expect(await audioRepo.forItem(item.id)).toBeUndefined();
  });

  it('is kept on archive and deleted with the item', async () => {
    const item = await itemsRepo.create(word('cher', 'ghali'), { audio: clipOf(500) });
    await itemsRepo.archive(item.id);
    expect(await audioRepo.forItem(item.id)).toBeDefined();
    await itemsRepo.deletePermanently(item.id);
    expect(await db.audioClips.count()).toBe(0);
  });

  it('lists the items with a recording and the total size without reading the recordings', async () => {
    const a = await itemsRepo.create(word('cher', 'ghali'), { audio: clipOf(1000) });
    const b = await itemsRepo.create(word('thé', 'atay'), { audio: clipOf(2500) });
    await itemsRepo.create(word('eau', 'lma'));
    const reads: unknown[] = [];
    const spy = (obj: unknown) => {
      reads.push(obj);
      return obj;
    };
    db.audioClips.hook('reading', spy);
    try {
      expect(await audioRepo.itemIdsWithAudio()).toEqual(new Set([a.id, b.id]));
      expect(await audioRepo.totalBytes()).toBe(3500);
    } finally {
      db.audioClips.hook('reading').unsubscribe(spy);
    }
    expect(reads).toHaveLength(0);
  });

  it('practicePool: non-archived items with a clip, their lessons, the verb muḍāriʿ, the latest lesson', async () => {
    const lesson = await lessonsRepo.create({ number: 1, title: 'Verbes', date: '2026-11-20', status: 'completed' });
    const verb = await itemsRepo.create({ type: 'verb', french: 'écrire', darijaLatin: 'kteb' }, { lessonId: lesson.id });
    await itemsRepo.setVerbForm(verb.id, { tense: 'inaccompli', person: 'howa', darijaLatin: 'ykteb' });
    const archived = await itemsRepo.create(word('mère', 'mmi'));
    await itemsRepo.create(word('cher', 'ghali')); // no clip
    await audioRepo.save(verb.id, clipOf(1000));
    await audioRepo.save(archived.id, clipOf(1000));
    await itemsRepo.archive(archived.id);

    const pool = await audioRepo.practicePool();
    expect(pool.latestLessonId).toBe(lesson.id);
    expect(pool.items).toEqual([
      expect.objectContaining({ id: verb.id, type: 'verb', darijaLatin: 'kteb', mudari: 'ykteb', lessonIds: [lesson.id] }),
    ]);
    expect(pool.items[0]).not.toHaveProperty('data');
  });
});
