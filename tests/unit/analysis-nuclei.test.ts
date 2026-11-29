import { describe, expect, it } from 'vitest';
import { analyseTake } from '../../src/domain/audio/analysis';
import { concat, noise, padded, silence, vowel } from './synth';

const ms = (frames: number) => frames * 10;

describe('nuclei', () => {
  it('3 tone bursts → 3 nuclei with extents on the bursts', () => {
    const x = padded(vowel(150), noise(80), vowel(150), noise(80), vowel(150));
    const a = analyseTake(x)!;
    expect(a.nuclei).toHaveLength(3);
    // Bursts start at 120, 350, 580 ms (padding 120 ms).
    [120, 350, 580].forEach((start, i) => {
      const nu = a.nuclei[i];
      expect(Math.abs(ms(nu.start) - start)).toBeLessThan(40);
      expect(Math.abs(ms(nu.end) - (start + 150))).toBeLessThan(40);
    });
    expect(a.intervals).toHaveLength(4);
  });

  it('a short 50 ms burst between noise is one more nucleus', () => {
    const x = padded(noise(60), vowel(50, 150), noise(60), vowel(200), noise(80), vowel(150));
    expect(analyseTake(x)!.nuclei).toHaveLength(3);
  });

  it('two bursts with no dip between them → 1', () => {
    // 160 ms at 150 Hz = 24 whole periods: the second burst continues the first, 1 dB quieter.
    const x = padded(vowel(160, 150, 0.5, false), vowel(160, 150, 0.45, false));
    expect(analyseTake(x)!.nuclei).toHaveLength(1);
  });

  it('bursts below peak − 25 dB are ignored', () => {
    const x = padded(vowel(200, 150, 0.5), noise(80), vowel(150, 150, 0.01));
    expect(analyseTake(x)!.nuclei).toHaveLength(1);
  });

  it('the speech span excludes the padding', () => {
    const a = analyseTake(padded(vowel(200)))!;
    expect(Math.abs(ms(a.span.start) - 120)).toBeLessThan(30);
    expect(Math.abs(ms(a.span.end - a.span.start) - 200)).toBeLessThan(40);
  });

  it('silence only → no span', () => {
    expect(analyseTake(concat(silence(500)))).toBeNull();
  });
});
