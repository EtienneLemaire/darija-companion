import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { backupRepo, itemsRepo, lessonsRepo, noteMatches, notesRepo, validateBackup } from '../../src/data';
import {
  darijaTerms,
  parseNote,
  plainText,
  readingMinutes,
  toggleList,
  toggleWrap,
} from '../../src/domain/noteText';
import type { PhotoInput } from '../../src/domain/types';

const lesson = (n = 8, title = 'Au marché', date = '2026-11-24') =>
  lessonsRepo.create({ number: n, title, date });
const photo = (size = 1000, fill = 3): PhotoInput => ({
  data: new Uint8Array(size).fill(fill).buffer,
  mime: 'image/jpeg',
  width: 400,
  height: 300,
});
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

describe('note text markup', () => {
  it('parses paragraphs, lists, bold and Darija terms', () => {
    const blocks = parseNote('[ghali] = **cher**\nsuite\n\n- un\n- [ghali bzzaf]\nfin');
    expect(blocks.map((b) => b.t)).toEqual(['p', 'list', 'p']);
    expect(blocks[0]).toEqual({
      t: 'p',
      lines: [
        [
          { t: 'darija', v: 'ghali' },
          { t: 'text', v: ' = ' },
          { t: 'bold', children: [{ t: 'text', v: 'cher' }] },
        ],
        [{ t: 'text', v: 'suite' }],
      ],
    });
    expect(darijaTerms('[ghali] et [ghla], **[ghali]**\n- [Bshhal hadi ?]')).toEqual([
      'ghali',
      'ghla',
      'Bshhal hadi ?',
    ]);
  });

  it('leaves text without markup alone, and strips it for search', () => {
    expect(parseNote('3 [ ] crochets vides')).toEqual([
      { t: 'p', lines: [[{ t: 'text', v: '3 ' }, { t: 'text', v: '[ ]' }, { t: 'text', v: ' crochets vides' }]] },
    ]);
    expect(plainText('**B** [ghali]\n- item')).toBe('B ghali\nitem');
    expect(readingMinutes('court')).toBe(1);
    expect(readingMinutes('mot '.repeat(600))).toBe(3);
  });

  it('toolbar: wraps and unwraps the selection, keeping surrounding spaces outside', () => {
    const v = 'on dit ghali ici';
    const wrapped = toggleWrap(v, 6, 13, '[', ']'); // " ghali " selected with its spaces
    expect(wrapped.value).toBe('on dit [ghali] ici');
    expect(wrapped.value.slice(wrapped.start, wrapped.end)).toBe('ghali');
    const back = toggleWrap(wrapped.value, wrapped.start, wrapped.end, '[', ']');
    expect(back.value).toBe(v);
    expect(toggleWrap('ab', 1, 1, '**', '**')).toEqual({ value: 'a****b', start: 3, end: 3 });
    expect(toggleWrap('x **gras** y', 2, 10, '**', '**').value).toBe('x gras y');
  });

  it('toolbar: toggles list markers on the selected lines', () => {
    const v = 'titre\nun\ndeux\nfin';
    const on = toggleList(v, 7, 11);
    expect(on.value).toBe('titre\n- un\n- deux\nfin');
    expect(toggleList(on.value, on.start, on.end).value).toBe(v);
  });
});

describe('notesRepo', () => {
  it('creates, lists in writing order, updates and deletes notes with their photo', async () => {
    const l = await lesson();
    const a = await notesRepo.create(l.id, { kind: 'grammar', title: ' Prix ', body: '[bshhal]' }, { now: 10 });
    const b = await notesRepo.create(l.id, { kind: 'board' }, { photo: photo(), now: 5 });
    expect((await notesRepo.forLesson(l.id)).map((n) => n.id)).toEqual([b.id, a.id]);
    expect(a).toMatchObject({ title: 'Prix', examples: [] });

    const edited = await notesRepo.update(a.id, {
      kind: 'trap',
      title: '',
      body: 'x',
      examples: [{ darija: 'Bshhal hadi ?', french: '' }, { darija: '  ' }],
    });
    expect(edited.kind).toBe('trap');
    expect(edited).not.toHaveProperty('title');
    expect(edited.examples).toEqual([{ darija: 'Bshhal hadi ?' }]);
    expect(edited.updatedAt).toBeGreaterThanOrEqual(a.updatedAt);

    await notesRepo.update(b.id, { kind: 'board', title: 'Tableau' }, { photo: photo(2000, 9) });
    const p = (await notesRepo.photo(b.id))!;
    expect(p.bytes).toBe(2000);
    expect(await db.notePhotos.count()).toBe(1);
    await notesRepo.update(b.id, { kind: 'board' });
    expect(await notesRepo.photo(b.id)).toBeDefined(); // omitted: kept
    await notesRepo.update(b.id, { kind: 'board' }, { photo: null });
    expect(await notesRepo.photo(b.id)).toBeUndefined();

    await notesRepo.create(l.id, { kind: 'tip', body: 'y' }, { photo: photo() });
    await notesRepo.delete(a.id);
    expect(await notesRepo.count(l.id)).toBe(2);
  });

  it('refuses a note for a lesson that does not exist', async () => {
    await expect(notesRepo.create('nope', { kind: 'tip', body: 'x' })).rejects.toThrow();
  });

  it('deleting a lesson deletes its notes and photos, never another lesson’s', async () => {
    const l1 = await lesson(7);
    const l2 = await lesson(8);
    await notesRepo.create(l1.id, { kind: 'board' }, { photo: photo() });
    const keep = await notesRepo.create(l2.id, { kind: 'board' }, { photo: photo() });
    await lessonsRepo.delete(l1.id);
    expect((await db.lessonNotes.toArray()).map((n) => n.id)).toEqual([keep.id]);
    expect((await db.notePhotos.toArray()).map((p) => p.noteId)).toEqual([keep.id]);
  });

  it('matches Darija written in notes with the notebook (spelling variants too)', async () => {
    const ghali = await itemsRepo.create({ type: 'word', french: 'cher', darijaLatin: 'ghali' });
    const m = await notesRepo.matchTerms(['ghali', 'Ghaali', 'ghla', 'ghali']);
    expect(m.get('ghali')?.id).toBe(ghali.id);
    expect(m.has('ghla')).toBe(false);
  });

  it('lists the Mémo newest lesson first, and searches title, text and examples', async () => {
    const old = await lesson(5, 'Courses', '2026-11-03');
    const recent = await lesson(8, 'Au marché', '2026-11-24');
    await notesRepo.create(old.id, { kind: 'grammar', title: 'Le présent : ka-', body: 'ka + muḍāriʿ' });
    const n = await notesRepo.create(recent.id, {
      kind: 'trap',
      title: 'ghali, pas ghla',
      body: '',
      examples: [{ darija: 'Ghali bzzaf', french: 'C’est trop cher' }],
    });
    const memo = await notesRepo.memo();
    expect(memo.map((e) => e.lesson.number)).toEqual([8, 5]);
    expect(noteMatches(n, 'TROP')).toBe(true);
    expect(noteMatches(n, 'bzzaf ghali')).toBe(true);
    expect(noteMatches(memo[1].note, 'present')).toBe(true); // accents ignored
    expect(noteMatches(n, 'futur')).toBe(false);
  });

  it('search: title, body, Darija in […], accents and case ignored, capped but counted', async () => {
    const l = await lesson();
    await notesRepo.create(l.id, { kind: 'grammar', title: 'Le Présent', body: 'ka + verbe' });
    await notesRepo.create(l.id, { kind: 'trap', body: 'On dit [ghali] pour « cher ».' });
    await notesRepo.create(l.id, { kind: 'tip', body: 'Le présent encore' });
    await notesRepo.create(l.id, { kind: 'tip', body: 'PRESENT, toujours' });
    await notesRepo.create(l.id, { kind: 'tip', body: 'présent : dernier' });

    expect((await notesRepo.search('present')).total).toBe(4);
    const capped = await notesRepo.search('PRÉSENT', 3);
    expect(capped.entries).toHaveLength(3);
    expect(capped.total).toBe(4);
    expect((await notesRepo.search('Ghali')).entries.map((e) => e.note.kind)).toEqual(['trap']);
    expect((await notesRepo.search('ka')).total).toBe(1);
    expect(await notesRepo.search('  ')).toEqual({ entries: [], total: 0 });
    expect((await notesRepo.search('futur')).total).toBe(0);
  });
});

describe('backup v4 — lesson notes', () => {
  async function withNotes() {
    const l = await lesson();
    const text = await notesRepo.create(l.id, {
      kind: 'grammar',
      title: 'Prix',
      body: '[bshhal] veut dire « combien »',
      examples: [{ darija: 'Bshhal hadi ?', french: "C'est combien ?" }],
    });
    const board = await notesRepo.create(l.id, { kind: 'board', title: 'Chiffres' }, { photo: photo(1500, 4) });
    return { l, text, board };
  }

  it('round-trips notes and photos through the file (photo bytes in base64)', async () => {
    const { text, board } = await withNotes();
    const file = clone(await backupRepo.exportAll());
    expect(file.schemaVersion).toBe(4);
    expect(file.data.lessonNotes).toHaveLength(2);
    expect(typeof file.data.notePhotos[0].data).toBe('string');

    db.close();
    await db.delete();
    await db.open();
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    await backupRepo.importReplace(report.backup!);
    expect(await notesRepo.get(text.id)).toEqual(text);
    const p = (await notesRepo.photo(board.id))!;
    expect(new Uint8Array(p.data)).toEqual(new Uint8Array(1500).fill(4));
  });

  it('a format 3 file (no notes) still imports', async () => {
    await withNotes();
    const file = clone(await backupRepo.exportAll()) as unknown as { schemaVersion: number; data: Record<string, unknown> };
    file.schemaVersion = 3;
    delete file.data.lessonNotes;
    delete file.data.notePhotos;
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    expect(report.backup!.data.lessonNotes).toEqual([]);
  });

  it('drops notes of a missing lesson and photos of a missing note, with a warning', async () => {
    await withNotes();
    const file = clone(await backupRepo.exportAll());
    file.data.lessons = [];
    const report = validateBackup(file);
    expect(report.ok).toBe(true);
    expect(report.backup!.data.lessonNotes).toEqual([]);
    expect(report.backup!.data.notePhotos).toEqual([]);
    expect(report.warnings.map((w) => w.table)).toEqual(expect.arrayContaining(['lessonNotes', 'notePhotos']));
  });

  it('rejects a photo whose size does not match its bytes, and two photos for one note', async () => {
    await withNotes();
    const file = clone(await backupRepo.exportAll());
    file.data.notePhotos[0].bytes = 12;
    expect(validateBackup(file).ok).toBe(false);
    const twice = clone(await backupRepo.exportAll());
    twice.data.notePhotos.push({ ...twice.data.notePhotos[0], id: 'other' });
    expect(validateBackup(twice).errors[0].message).toContain('Deux photos');
  });

  it('merge keeps the newest version of a note and of its photo', async () => {
    const { text, board } = await withNotes();
    const file = clone(await backupRepo.exportAll());
    // Edited here after the export: the file is older and must not win.
    await notesRepo.update(text.id, { kind: 'grammar', title: 'Prix (corrigé)', body: text.body });
    const older = validateBackup(file).backup!;
    await backupRepo.importMerge(older);
    expect((await notesRepo.get(text.id))!.title).toBe('Prix (corrigé)');
    // A newer photo in a file wins.
    const newer = clone(await backupRepo.exportAll());
    newer.data.notePhotos[0].updatedAt = Date.now() + 10_000;
    await db.notePhotos.clear();
    await notesRepo.update(board.id, { kind: 'board' }, { photo: photo(10, 1) });
    const result = await backupRepo.importMerge(validateBackup(newer).backup!);
    expect(result.written.notePhotos).toBe(1);
    expect((await notesRepo.photo(board.id))!.bytes).toBe(1500);
  });

  it('a carnet carries the notes only with the lessons', async () => {
    await withNotes();
    const without = await backupRepo.exportCarnet();
    expect(without.data.lessonNotes).toEqual([]);
    expect(without.data.notePhotos).toEqual([]);
    const withLessons = await backupRepo.exportCarnet({ includeLessons: true });
    expect(withLessons.data.lessonNotes).toHaveLength(2);
    expect(withLessons.data.notePhotos).toHaveLength(1);
  });
});
