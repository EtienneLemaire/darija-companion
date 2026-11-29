import { describe, expect, it } from 'vitest';
import { yin } from '../../src/domain/audio/analysis/yin';
import { noise, RATE, vowel } from './synth';

const frame = (x: Float32Array) => x.subarray(1600, 1600 + 640); // 40 ms, away from the ramps

describe('yin', () => {
  it('finds 150 Hz in a harmonic tone, voiced', () => {
    const r = yin(frame(vowel(300, 150)), RATE);
    expect(r.f0).toBeGreaterThan(148);
    expect(r.f0).toBeLessThan(152);
    expect(r.aperiodicity).toBeLessThan(0.15);
  });

  it('finds 75 Hz with a 40 ms frame', () => {
    const r = yin(frame(vowel(300, 75)), RATE);
    expect(Math.abs(r.f0 - 75)).toBeLessThan(2);
  });

  it('white noise is unvoiced', () => {
    const r = yin(frame(noise(300, 0.3)), RATE);
    expect(r.aperiodicity).toBeGreaterThan(0.15);
    expect(r.f0).toBe(0);
  });
});
