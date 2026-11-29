import { describe, expect, it } from 'vitest';
import { analyseTake, compareTakes, type CompareResult } from '../../src/domain/audio/analysis';
import { spellingHints } from '../../src/domain/pronunciation/spelling';
import { concat, noise, padded, silence, vowel } from './synth';

const run = (
  teacher: Float32Array,
  learner: Float32Array,
  latin: string,
  kind: 'word' | 'sentence' = 'word',
) => compareTakes(analyseTake(teacher)!, analyseTake(learner), spellingHints(latin), { kind });

const kinds = (r: CompareResult) => (r.ok ? r.findings.map((f) => f.kind) : [`!${r.reason}`]);

describe('compareTakes', () => {
  it('a medial geminate held too short → shortGeminate', () => {
    const t = padded(noise(60), vowel(150), silence(180), noise(30), vowel(200));
    const l = padded(noise(60), vowel(150, 200), silence(60), noise(30), vowel(200, 200));
    const r = run(t, l, 'matta');
    expect(kinds(r)).toContain('shortGeminate');
    expect(r.ok && r.findings.find((f) => f.kind === 'shortGeminate')?.geminate).toBe('tt');
  });

  it('a geminate held as long as the teacher → nothing', () => {
    const t = padded(noise(60), vowel(150), silence(180), noise(30), vowel(200));
    const l = padded(noise(60), vowel(150, 200), silence(170), noise(30), vowel(200, 200));
    expect(kinds(run(t, l, 'matta'))).toEqual([]);
  });

  it('an initial stop geminate is not checked', () => {
    const t = padded(silence(180), noise(30), vowel(300));
    const l = padded(silence(60), noise(30), vowel(300, 200));
    expect(kinds(run(t, l, 'tta'))).not.toContain('shortGeminate');
  });

  it('an extra vowel in a spelled cluster → extraSyllable tagged cluster, at the start', () => {
    const t = padded(noise(60), noise(40, 0.08, 9), vowel(200), noise(60, 0.05, 4));
    const l = padded(noise(40), vowel(50, 200), noise(40, 0.08, 9), vowel(200, 200), noise(60, 0.05, 4));
    const r = run(t, l, 'kteb');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f = r.findings.find((x) => x.kind === 'extraSyllable')!;
    expect(f).toBeDefined();
    expect(f.cluster).toBe('kt');
    expect(f.position).toBe('debut');
    expect(f.level).toBe('erreur');
    expect([f.teacherCount, f.learnerCount]).toEqual([1, 2]);
    expect(r.strips.learner.nuclei.filter((n) => n.extra)).toHaveLength(1);
  });

  it('same, spelled with a vowel count ≠ the teacher nuclei → untagged', () => {
    const t = padded(noise(60), noise(40, 0.08, 9), vowel(200), noise(60, 0.05, 4));
    const l = padded(noise(40), vowel(50, 200), noise(40, 0.08, 9), vowel(200, 200), noise(60, 0.05, 4));
    const r = run(t, l, 'keteb');
    expect(r.ok && r.findings.find((x) => x.kind === 'extraSyllable')?.cluster).toBeUndefined();
    expect(kinds(r)).toContain('extraSyllable');
  });

  it('a missing vowel → missingSyllable', () => {
    const t = padded(vowel(150), noise(80), vowel(150), noise(80), vowel(200));
    const l = padded(vowel(150, 200), noise(160), vowel(200, 200));
    expect(kinds(run(t, l, 'mabaka'))).toContain('missingSyllable');
  });

  it('equal nucleus counts, skewed timing → no syllable finding', () => {
    const t = padded(vowel(150), noise(80), vowel(250));
    const l = padded(vowel(300, 200), noise(80), vowel(80, 200));
    const k = kinds(run(t, l, 'mama'));
    expect(k).not.toContain('extraSyllable');
    expect(k).not.toContain('missingSyllable');
  });

  it('uniformly × 1.3 slower → nothing', () => {
    const take = (k: number, f0: number) =>
      padded(vowel(150 * k, f0), noise(80 * k), vowel(150 * k, f0), noise(80 * k), vowel(200 * k, f0));
    expect(kinds(run(take(1, 150), take(1.3, 200), 'mabaka', 'sentence'))).toEqual([]);
  });

  it('a 250 ms pause the teacher does not make → extraPause', () => {
    const t = padded(vowel(150), noise(80), vowel(150), noise(80), vowel(200));
    const l = padded(vowel(150, 200), noise(80), vowel(150, 200), silence(250), noise(80), vowel(200, 200));
    expect(kinds(run(t, l, 'ma ba ka', 'sentence'))).toContain('extraPause');
  });

  it('one vowel stretched × 3 → stretched (conseil)', () => {
    const take = (mid: number, f0: number) =>
      padded(vowel(150, f0), noise(80), vowel(150 * mid, f0 * 1.2), noise(80), vowel(200, f0));
    const r = run(take(1, 150), take(3, 200), 'ma ba ka', 'sentence');
    const f = r.ok ? r.findings.find((x) => x.kind === 'stretched') : undefined;
    expect(f?.level).toBe('conseil');
    expect(f?.position).toBe('milieu');
  });

  it('tempo uses the speech span, not the padding → tooFast', () => {
    const r = run(padded(vowel(250)), padded(vowel(150, 200)), 'la');
    expect(kinds(r)).toEqual(['tooFast']);
    expect(r.ok && r.findings[0].level).toBe('conseil');
  });

  it('nothing heard → silent; a fragment → partial', () => {
    const t = padded(vowel(200), noise(80), vowel(300));
    expect(kinds(run(t, concat(silence(600)), 'mama'))).toEqual(['!silent']);
    expect(kinds(run(t, padded(vowel(100, 200)), 'mama'))).toEqual(['!partial']);
  });
});
