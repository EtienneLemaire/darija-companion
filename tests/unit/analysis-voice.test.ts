// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { closenessOf, compareTakes, PASS, PASS_MARK, type Take } from '../../src/domain/audio/analysis';
import { toVoiceprint, voiceDistance, type Voiceprint } from '../../src/domain/audio/analysis/voice';

const DIM = 4;
/** "Sounds" as directions; a word is a list of [sound, frames]. */
const word = (...sounds: Array<[number, number]>): Voiceprint => {
  const data = sounds.flatMap(([sound, frames]) =>
    Array.from({ length: frames }, () => Array.from({ length: DIM }, (_, d) => (d === sound ? 1 : 0))).flat(),
  );
  return { n: data.length / DIM, dim: DIM, data: Float32Array.from(data) };
};
const take = (voice: Voiceprint, speechMs = voice.n * 20): Take => ({
  voice,
  speechMs,
  speechStartMs: 0,
  voiceStartMs: 0,
});

describe('voiceDistance', () => {
  const abc = word([0, 10], [1, 10], [2, 10]);

  it('is 0 for the same sounds, whatever the speed', () => {
    expect(voiceDistance(abc, abc)).toBeCloseTo(0);
    expect(voiceDistance(abc, word([0, 25], [1, 8], [2, 30]))).toBeCloseTo(0);
  });

  it('hears one wrong sound that a plain average would hide', () => {
    // 5 frames of 35 differ: 14 % on average, much more in the worst quarter.
    const d = voiceDistance(word([0, 15], [1, 5], [2, 15]), word([0, 15], [3, 5], [2, 15]))!;
    expect(d).toBeGreaterThan(PASS);
  });

  it('is 1 for unrelated sounds, null for an empty take', () => {
    expect(voiceDistance(word([0, 10]), word([1, 10]))).toBeCloseTo(1);
    expect(voiceDistance(abc, word())).toBeNull();
  });
});

describe('toVoiceprint', () => {
  it('ignores a constant offset (voice, microphone) and the level', () => {
    const raw = Float32Array.from([1, 0, 0, 1, -1, -1]);
    const moved = raw.map((v, i) => 3 * v + (i % 2 ? 5 : -2));
    const [a, b] = [toVoiceprint(raw, 2), toVoiceprint(moved, 2)];
    expect(a.n).toBe(3);
    a.data.forEach((v, i) => expect(b.data[i]).toBeCloseTo(v, 5));
  });
});

describe('compareTakes', () => {
  const t = take(word([0, 20], [1, 20]));

  it('a take much shorter than the clip is a piece of it, not a mistake', () => {
    expect(compareTakes(t, take(word([0, 8])), 'word')).toEqual({ ok: false, reason: 'partial' });
  });

  it('speed is a tip, never a reason to fail', () => {
    const fast = compareTakes(t, take(word([0, 10], [1, 10])), 'word');
    expect(fast).toMatchObject({ ok: true, verdict: 'same', tempo: 'tooFast' });
    const slow = take(word([0, 50], [1, 50]));
    expect(compareTakes(t, slow, 'sentence')).toMatchObject({ verdict: 'same', tempo: 'tooSlow' });
    expect(compareTakes(t, slow, 'word')).not.toHaveProperty('tempo');
  });

  it('closeness falls as the distance grows, the pass being at the mark', () => {
    const values = [0, 0.3, PASS, 0.52, 0.8, 1.2].map(closenessOf);
    expect(values).toEqual([...values].sort((a, b) => b - a));
    expect(closenessOf(PASS)).toBeCloseTo(PASS_MARK);
    expect([values[0], values[5]]).toEqual([1, 0]);
  });
});
