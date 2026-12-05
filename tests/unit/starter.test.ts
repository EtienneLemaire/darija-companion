import { describe, expect, it } from 'vitest';
import { db } from '../../src/data/db';
import { cardsRepo, itemsRepo, lessonsRepo, starterRepo } from '../../src/data';
import { buildPack, starterDupKey } from '../../src/data/starter/pack';
import type { Dialect } from '../../src/data/starter/content';
import { conjugationParts, referenceStem } from '../../src/domain/conjugation';
import { PERSONS, TENSES } from '../../src/domain/schemas';

const DIALECTS: Dialect[] = ['ma', 'dz'];

describe('Vocabulaire de départ: content', () => {
  for (const d of DIALECTS) {
    describe(d, () => {
      const pack = buildPack(d);
      const of = (t: string) => pack.filter((e) => e.type === t);

      it('has enough words, verbs and sentences for a beginner', () => {
        expect(of('word').length).toBeGreaterThanOrEqual(200);
        expect(of('verb').length).toBeGreaterThanOrEqual(20);
        expect(of('verb').length).toBeLessThanOrEqual(30);
        expect(of('sentence').length).toBeGreaterThanOrEqual(100);
      });

      it('writes the schwa as « a »: no « e » in the Darija', () => {
        const darija = pack.flatMap((e) => [
          e.darijaLatin,
          ...(e.conjugation ? TENSES.flatMap((t) => Object.values(e.conjugation![t])) : []),
        ]);
        expect(darija.filter((t) => /e/i.test(t))).toEqual([]);
      });

      it('keeps words bare: no article on either side', () => {
        const words = of('word');
        const withArticle = words.filter((w) => /^(le|la|les|un|une|des)\s|^l['’]/i.test(w.french));
        expect(withArticle.map((w) => w.french)).toEqual(['un peu']);
        expect(words.filter((w) => /^a?l-/.test(w.darijaLatin)).map((w) => w.darijaLatin)).toEqual([]);
      });

      it('has no duplicate (same type, same Darija)', () => {
        const keys = pack.map((e) => starterDupKey(e.type, e.darijaLatin));
        expect(keys.filter((k, i) => keys.indexOf(k) !== i)).toEqual([]);
        const ids = pack.map((e) => e.key);
        expect(ids.filter((k, i) => ids.indexOf(k) !== i)).toEqual([]);
      });

      it('links every sentence to words or verbs of the set', () => {
        const keys = new Set(pack.map((e) => e.key));
        for (const s of of('sentence')) {
          for (const u of s.uses) expect(keys, `${s.french} → ${u}`).toContain(u);
          if (s.replyTo) expect(keys, `${s.french} → ${s.replyTo}`).toContain(s.replyTo);
        }
        expect(of('sentence').filter((s) => !s.uses.length).map((s) => s.french)).toEqual([]);
      });

      it('conjugates every verb at every person, in forms the coloured table can split', () => {
        const unsplit: string[] = [];
        for (const v of of('verb')) {
          expect(v.conjugation, v.french).toBeDefined();
          for (const t of TENSES) {
            const forms = v.conjugation![t];
            const ref = referenceStem(forms.howa, t, 'latin');
            for (const p of PERSONS) {
              if (!ref || !conjugationParts(forms[p], p, t, 'latin', ref)) unsplit.push(`${v.french} ${t} ${p}=${forms[p]}`);
            }
          }
          expect(v.dictionaryForm).toEqual({ past: v.conjugation!.accompli.howa, present: v.conjugation!.inaccompli.howa });
        }
        expect(unsplit).toEqual([]);
      });

      it('uses every verb in at least one sentence', () => {
        const used = new Set(of('sentence').flatMap((s) => s.uses));
        expect(of('verb').filter((v) => !used.has(v.key)).map((v) => v.french)).toEqual([]);
      });
    });
  }

  it('differs between the two sets where the dialects do', () => {
    const ma = buildPack('ma');
    const dz = buildPack('dz');
    const darija = (p: typeof ma, key: string) => p.find((e) => e.key === key)?.darijaLatin;
    expect(darija(ma, 'word:quoi, que')).toBe('shnou');
    expect(darija(dz, 'word:quoi, que')).toBe('wash');
    expect(darija(dz, 'word:dirham')).toBe('dinar');
    expect(dz.find((e) => e.key === 'word:dirham')?.french).toBe('dinar');
  });
});

describe('starterRepo', () => {
  it('sees an empty notebook only before any item or set (the first-opening welcome)', async () => {
    expect(await starterRepo.notebookEmpty()).toBe(true);
    const mine = await itemsRepo.create({ type: 'word', french: 'thé', darijaLatin: 'atay' });
    expect(await starterRepo.notebookEmpty()).toBe(false);
    await itemsRepo.deletePermanently(mine.id);
    expect(await starterRepo.notebookEmpty()).toBe(true);
    await starterRepo.add('dz');
    expect(await starterRepo.notebookEmpty()).toBe(false);
  });

  it('adds a set with its verbs, links, answers and categories', async () => {
    const r = await starterRepo.add('ma');
    const pack = buildPack('ma');
    expect(r).toEqual({ added: pack.length, skipped: 0 });

    const items = await db.items.toArray();
    expect(items).toHaveLength(pack.length);

    const bgha = items.find((i) => i.type === 'verb' && i.darijaLatin === 'bgha')!;
    const forms = await db.verbForms.where('verbId').equals(bgha.id).toArray();
    expect(forms).toHaveLength(16);
    const form = (tense: string, person: string) => forms.find((f) => f.tense === tense && f.person === person)?.darijaLatin;
    expect(form('accompli', 'howa')).toBe('bgha');
    expect(form('accompli', 'ana')).toBe('bghit');
    expect(form('inaccompli', 'howa')).toBe('ybghi');
    expect(form('inaccompli', 'homa')).toBe('ybghiw');

    const atay = items.find((i) => i.darijaLatin === 'atay')!;
    const tea = items.find((i) => i.darijaLatin === 'Bghit wa7ad atay, 3afak.')!;
    const links = await db.links.where('fromId').equals(tea.id).toArray();
    expect(links.map((l) => l.toId)).toEqual(expect.arrayContaining([bgha.id, atay.id]));

    const question = items.find((i) => i.darijaLatin === 'Shnou bghiti tshrab ?');
    expect(question?.type === 'sentence' && question.replyToId).toBe(tea.id);

    const cafe = await db.categories.where('name').equals('Au café').first();
    expect(cafe?.isSituation).toBe(true);
    expect(await db.itemCategories.where('[itemId+categoryId]').equals([tea.id, cafe!.id]).count()).toBe(1);
    expect(await db.categories.where('name').equals('Mots de base').count()).toBe(1);

    const status = await starterRepo.status();
    expect(status).toMatchObject({ dialect: 'ma', count: pack.length, reviewed: 0 });
    await expect(starterRepo.add('dz')).rejects.toThrow(/déjà/);
  });

  it('skips words already in the notebook and links its sentences to them', async () => {
    const mine = await itemsRepo.create({ type: 'word', french: "l'argent", darijaLatin: 'al-flous' });
    const r = await starterRepo.add('ma');
    expect(r.skipped).toBe(1);
    expect(await db.items.filter((i) => i.darijaLatin === 'flous').count()).toBe(0);
    const sentence = await db.items.filter((i) => i.darijaLatin === 'Ma 3andish al-flous.').first();
    const links = await db.links.where('fromId').equals(sentence!.id).toArray();
    expect(links.map((l) => l.toId)).toContain(mine.id);
    expect((await starterRepo.status())?.count).toBe(r.added);
  });

  it('a word saved with the helping vowel (ad-dar, ed-dar) counts as the bare word', async () => {
    await itemsRepo.create({ type: 'word', french: 'maison', darijaLatin: 'ed-dar' });
    expect((await starterRepo.add('ma')).skipped).toBe(1);
    expect(await db.items.filter((i) => i.type === 'word' && i.darijaLatin === 'dar').count()).toBe(0);
  });

  it("introduces the learner's lesson words first, then the set in its order", async () => {
    const lesson = await lessonsRepo.create({ number: 1, title: 'Leçon 1', date: '2020-01-06' });
    const own = await itemsRepo.create({ type: 'word', french: 'maintenant', darijaLatin: 'daba' }, { lessonId: lesson.id });
    await starterRepo.add('ma');
    const cards = await cardsRepo.newCards();
    const itemIds = [...new Set(cards.map((c) => c.itemId))];
    expect(itemIds[0]).toBe(own.id);
    const next = await db.items.get(itemIds[1]);
    expect(next?.darijaLatin).toBe('salam');
  });

  it('takes back only the items never reviewed nor edited, then allows the other set', async () => {
    await starterRepo.add('ma');
    const salam = (await db.items.filter((i) => i.darijaLatin === 'salam').first())!;
    await db.cards
      .where('itemId')
      .equals(salam.id)
      .modify((c) => {
        c.reps = 1;
        c.state = 'review';
      });
    const r = await starterRepo.removeUntouched();
    expect(r.kept).toBe(1);
    expect(await db.items.count()).toBe(1);
    expect(await starterRepo.status()).toBeNull();

    const again = await starterRepo.add('dz');
    expect(again.skipped).toBe(1); // salam, same in both sets
    expect((await starterRepo.status())?.dialect).toBe('dz');
  });
});
