import { describe, expect, it } from 'vitest';
import { frameFeatures } from '../../src/domain/audio/analysis/features';
import { fft } from '../../src/domain/audio/analysis/fft';
import { concat, noise, scale, vowel } from './synth';

describe('fft', () => {
  it('matches a direct DFT', () => {
    const n = 16;
    const x = Array.from(
      { length: n },
      (_, i) => Math.sin(i * 0.7) + 0.3 * Math.cos(i * 2.1) + (i % 3) * 0.1,
    );
    const re = Float64Array.from(x);
    const im = new Float64Array(n);
    fft(re, im);
    for (let k = 0; k < n; k++) {
      let r = 0;
      let j = 0;
      for (let t = 0; t < n; t++) {
        r += x[t] * Math.cos((-2 * Math.PI * k * t) / n);
        j += x[t] * Math.sin((-2 * Math.PI * k * t) / n);
      }
      expect(re[k]).toBeCloseTo(r, 9);
      expect(im[k]).toBeCloseTo(j, 9);
    }
  });
});

describe('mfcc', () => {
  it('the same signal at two gains gives the same MFCCs after CMN', () => {
    const x = concat(noise(80, 0.05), vowel(200, 140), noise(60, 0.05), vowel(150, 180));
    const a = frameFeatures(x).mfcc;
    const b = frameFeatures(scale(x, 0.2)).mfcc;
    expect(a.length).toBe(b.length);
    let maxDiff = 0;
    for (let t = 0; t < a.length; t++)
      for (let d = 0; d < 12; d++) maxDiff = Math.max(maxDiff, Math.abs(a[t][d] - b[t][d]));
    expect(maxDiff).toBeLessThan(1e-3);
  });
});
