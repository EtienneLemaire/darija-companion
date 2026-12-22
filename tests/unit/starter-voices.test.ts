import { renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { audioRepo, itemsRepo, starterRepo, VOICE_SPEAKERS } from '../../src/data';
import { db } from '../../src/data/db';
import { starterDupKey } from '../../src/data/starter/key';
import { buildPack } from '../../src/data/starter/pack';
import voices from '../../src/data/starter/voices.json';
import { usePronunciationPool } from '../../src/hooks/data';

const N = Object.keys(voices).length;
const mine = { data: new Uint8Array(2000).fill(1).buffer, mime: 'audio/webm;codecs=opus', durationMs: 900 };
const word = async (darija: string) =>
  (await db.items.filter((i) => i.type === 'word' && i.darijaLatin === darija).first())!;

describe('voices of the Moroccan starter set', () => {
  it('every voice is a word of the Moroccan set, licensed, and its speaker is credited in the app', () => {
    const words = new Set(
      buildPack('ma')
        .filter((e) => e.type === 'word')
        .map((e) => starterDupKey('word', e.darijaLatin)),
    );
    expect(Object.keys(voices).filter((k) => !words.has(`word:${k}`))).toEqual([]);
    const rows = Object.values(voices);
    expect(new Set(rows.map((v) => v.by))).toEqual(new Set(VOICE_SPEAKERS));
    expect(rows.filter((v) => !['CC BY-SA 4.0', 'CC0'].includes(v.license))).toEqual([]);
    expect(rows.filter((v) => !v.source.startsWith('https://commons.wikimedia.org/wiki/File:'))).toEqual([]);
  });

  it('plays for the words of the Moroccan set, without storing anything', async () => {
    await starterRepo.add('ma');
    const khobz = await word('khobz');
    const clip = (await audioRepo.toPlay(khobz.id))!;
    expect(new Uint8Array(clip.data, 0, 4)).toEqual(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3])); // WebM
    expect(clip.voice?.by).toBe('Fenakhay');
    expect((await audioRepo.itemIdsWithAudio()).size).toBe(N);
    expect(await audioRepo.count()).toBe(0);
    expect(await audioRepo.totalBytes()).toBe(0);
    expect(await audioRepo.forItem(khobz.id)).toBeUndefined();
    // Rejected when listening: no voice.
    expect(await audioRepo.toPlay((await word('m3a')).id)).toBeUndefined();
  });

  it("the learner's recording wins; deleting it brings the voice back", async () => {
    await starterRepo.add('ma');
    const { id } = await word('khobz');
    const voiceIn = async () => (await audioRepo.practicePool()).items.find((i) => i.id === id)?.voice;
    expect(await voiceIn()).toBe('Fenakhay');
    await audioRepo.save(id, mine);
    expect(await audioRepo.toPlay(id)).toMatchObject({ durationMs: 900 });
    expect((await audioRepo.toPlay(id))?.voice).toBeUndefined();
    expect(await voiceIn()).toBeUndefined();
    expect((await audioRepo.itemIdsWithAudio()).size).toBe(N);
    await audioRepo.remove(id);
    expect((await audioRepo.toPlay(id))?.voice?.by).toBe('Fenakhay');
  });

  it('a word whose Darija was changed no longer has the voice', async () => {
    await starterRepo.add('ma');
    const { id } = await word('khobz');
    await itemsRepo.update(id, { darijaLatin: 'kasra' });
    expect(await audioRepo.toPlay(id)).toBeUndefined();
  });

  it("never plays for the Algerian set, nor for the learner's own words", async () => {
    const own = await itemsRepo.create({ type: 'word', french: 'pain', darijaLatin: 'khobz' });
    expect(await audioRepo.toPlay(own.id)).toBeUndefined();
    await starterRepo.add('dz');
    expect((await audioRepo.itemIdsWithAudio()).size).toBe(0);
    expect((await audioRepo.practicePool()).items).toEqual([]);
  });

  it('the pool stays live after the voices are loaded', async () => {
    const { result } = renderHook(() => usePronunciationPool());
    await waitFor(() => expect(result.current?.items).toHaveLength(0));
    await starterRepo.add('ma');
    await waitFor(() => expect(result.current?.items).toHaveLength(N), { timeout: 5000 });
    await itemsRepo.archive((await word('khobz')).id);
    await waitFor(() => expect(result.current?.items).toHaveLength(N - 1), { timeout: 5000 });
  });
});
