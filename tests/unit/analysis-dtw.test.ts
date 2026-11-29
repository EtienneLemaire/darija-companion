import { describe, expect, it } from 'vitest';
import { align, localSlope, toLearnerSpan } from '../../src/domain/audio/analysis/dtw';
import { frameFeatures } from '../../src/domain/audio/analysis/features';
import { T } from '../../src/domain/audio/analysis/thresholds';
import { noise, padded, vowel } from './synth';

/** v n v n v, every duration × k (and the middle vowel × `mid`). */
const take = (k = 1, mid = 1, f0 = 150) =>
  padded(
    vowel(150 * k, f0),
    noise(80 * k),
    vowel(150 * k * mid, f0 * 1.2),
    noise(80 * k),
    vowel(200 * k, f0),
  );
const mfcc = (x: Float32Array) => frameFeatures(x).mfcc;

describe('dtw', () => {
  it('identical sequences → diagonal path, zero cost', () => {
    const a = mfcc(take());
    const al = align(a, a)!;
    expect(al.cost).toBe(0);
    expect(al.path.every(([i, j]) => i === j)).toBe(true);
  });

  it('a copy stretched × 1.5 → slope ≈ 1.5 over the speech', () => {
    const al = align(mfcc(take()), mfcc(take(1.5)))!;
    // Teacher speech: 120 ms → 700 ms.
    const span = toLearnerSpan(al, 12, 70);
    const slope = (span.end - span.start) / (70 - 12);
    expect(slope).toBeGreaterThan(1.35);
    expect(slope).toBeLessThan(1.65);
  });

  it('one segment stretched × 3 → found by the local ratio', () => {
    const t = take();
    const al = align(mfcc(t), mfcc(take(1, 3)))!;
    const slope = localSlope(al, 5);
    // Middle vowel of the teacher: 120 + 150 + 80 = 350 ms → frames 35–50.
    const inside = Math.max(...slope.subarray(37, 48));
    const before = Math.max(...slope.subarray(14, 25));
    expect(inside).toBeGreaterThan(T.stretchRatio);
    expect(before).toBeLessThan(2);
  });

  it('noise vs signal → cost above the guard', () => {
    const al = align(mfcc(take()), mfcc(padded(noise(700, 0.2, 42))))!;
    expect(al.cost).toBeGreaterThan(T.maxAlignCost);
  });
});
