import { describe, expect, it } from 'vitest';
import { prepareTake } from '../../src/domain/audio/analysis';
import { concat, noise, silence, vowel } from './synth';

describe('prepareTake', () => {
  it('trims the silence around a word', () => {
    const take = concat(silence(600), vowel(400), silence(800));
    const kept = prepareTake(take)!;
    expect(kept.length).toBeLessThan(take.length * 0.6);
  });

  it('keeps speech that fills the whole take (no silence to measure the noise from)', () => {
    // Automatic gain or a tight take: the quietest frames are speech too.
    const take = concat(vowel(500, 150), noise(120, 0.3), vowel(600, 140));
    expect(prepareTake(take)?.length).toBe(take.length);
  });

  it('is null when nothing was said', () => {
    expect(prepareTake(silence(1200))).toBeNull();
    expect(prepareTake(new Float32Array(16000))).toBeNull();
  });

  it('is null for a steady background noise', () => {
    expect(prepareTake(noise(1200, 0.01))).toBeNull();
  });
});
