// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { compareTakes, type Take } from '../../src/domain/audio/analysis';

const DIM = 6;
/** "Sounds" as directions: [sound, frames of 20 ms], with `margin` frames of room noise around. */
const take = (sounds: Array<[number, number]>, { margin = 0, startMs = 0 } = {}): Take => {
  const all: Array<[number, number]> = [[5, margin], ...sounds, [5, margin]];
  const data = all.flatMap(([sound, frames]) =>
    Array.from({ length: frames }, () => Array.from({ length: DIM }, (_, d) => (d === sound ? 1 : 0))).flat(),
  );
  const speech = sounds.reduce((n, [, frames]) => n + frames, 0);
  return {
    voice: { n: data.length / DIM, dim: DIM, data: Float32Array.from(data) },
    speechMs: speech * 20,
    voiceStartMs: startMs,
    speechStartMs: startMs + margin * 20,
  };
};
const spotOf = (a: Take, b: Take, kind: 'word' | 'sentence' = 'word') => {
  const r = compareTakes(a, b, kind);
  return r.ok ? r.spot : undefined;
};
const teacher = take([
  [0, 10],
  [1, 10],
  [2, 10],
]);

describe('where a take differs', () => {
  it.each([
    [
      'start',
      [
        [3, 10],
        [1, 10],
        [2, 10],
      ],
      100,
    ],
    [
      'middle',
      [
        [0, 10],
        [3, 10],
        [2, 10],
      ],
      300,
    ],
    [
      'end',
      [
        [0, 10],
        [1, 10],
        [3, 10],
      ],
      500,
    ],
  ] as Array<[string, Array<[number, number]>, number]>)('%s', (place, sounds, wrongAt) => {
    const spot = spotOf(teacher, take(sounds))!;
    expect(spot.place).toBe(place);
    for (const p of [spot.teacher, spot.learner]) {
      expect(p.toMs - p.fromMs).toBeCloseTo(300);
      expect(p.fromMs).toBeLessThanOrEqual(wrongAt);
      expect(p.toMs).toBeGreaterThanOrEqual(wrongAt);
      expect(p.fromMs).toBeGreaterThanOrEqual(0);
      expect(p.toMs).toBeLessThanOrEqual(600);
    }
  });

  it('gives times in each recording: silence before the speech and speed included', () => {
    const slow = take(
      [
        [0, 20],
        [3, 20],
        [2, 20],
      ],
      { margin: 6, startMs: 1000 },
    );
    const spot = spotOf(teacher, slow)!;
    expect(spot.place).toBe('middle');
    // The wrong sound: 200–400 ms for the teacher, 1520–1920 ms for the learner.
    const overlap = (p: { fromMs: number; toMs: number }, from: number, to: number) =>
      Math.min(p.toMs, to) - Math.max(p.fromMs, from);
    expect(overlap(spot.teacher, 200, 400)).toBeGreaterThanOrEqual(100);
    expect(overlap(spot.learner, 1520, 1920)).toBeGreaterThanOrEqual(100);
  });

  it('says nothing when it passes, or when the whole word differs', () => {
    expect(spotOf(teacher, teacher)).toBeUndefined();
    expect(
      spotOf(
        teacher,
        take([
          [3, 10],
          [4, 20],
        ]),
      ),
    ).toBeUndefined();
  });

  it('plays a wider passage in a sentence', () => {
    const long = (x: number) =>
      take([
        [0, 30],
        [x, 12],
        [2, 30],
        [1, 12],
        [0, 12],
      ]);
    const spot = spotOf(long(1), long(3), 'sentence')!;
    expect(spot.learner.toMs - spot.learner.fromMs).toBeCloseTo(600);
  });
});
