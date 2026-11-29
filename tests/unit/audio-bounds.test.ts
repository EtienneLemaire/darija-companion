import { describe, expect, it } from 'vitest';
import { findSpeechBounds } from '../../src/domain/audio/bounds';

const SR = 48000;
const n = (ms: number) => Math.round((ms / 1000) * SR);
const toMs = (samples: number) => (samples / SR) * 1000;

/** A take of `totalMs` with segments of 440 Hz tone or deterministic white noise. */
function take(
  totalMs: number,
  segments: Array<{ from: number; to: number; amp: number; kind?: 'tone' | 'noise' }>,
): Float32Array {
  const out = new Float32Array(n(totalMs));
  let seed = 12345;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };
  for (const seg of segments) {
    for (let i = n(seg.from); i < Math.min(out.length, n(seg.to)); i++) {
      out[i] +=
        seg.kind === 'noise'
          ? (rand() * 2 - 1) * seg.amp * Math.sqrt(3) // uniform noise with RMS = amp
          : seg.amp * Math.SQRT2 * Math.sin((2 * Math.PI * 440 * i) / SR); // RMS = amp
    }
  }
  return out;
}

/** Amplitude (RMS) for a level in dBFS. */
const dbfs = (db: number) => 10 ** (db / 20);

describe('findSpeechBounds', () => {
  it('finds a burst in silence, with 120 ms before and 250 ms after', () => {
    const b = findSpeechBounds(take(1500, [{ from: 500, to: 900, amp: dbfs(-10) }]), SR)!;
    expect(toMs(b.start)).toBeGreaterThanOrEqual(380 - 10);
    expect(toMs(b.start)).toBeLessThanOrEqual(380 + 10);
    expect(toMs(b.end)).toBeGreaterThanOrEqual(1150 - 10);
    expect(toMs(b.end)).toBeLessThanOrEqual(1150 + 10);
  });

  it('works over a −50 dB white-noise floor', () => {
    const b = findSpeechBounds(
      take(1500, [
        { from: 0, to: 1500, amp: dbfs(-50), kind: 'noise' },
        { from: 500, to: 900, amp: dbfs(-10) },
      ]),
      SR,
    )!;
    expect(Math.abs(toMs(b.start) - 380)).toBeLessThanOrEqual(10);
    expect(Math.abs(toMs(b.end) - 1150)).toBeLessThanOrEqual(10);
  });

  it('keeps a quiet ending (−30 dB under the peak)', () => {
    const b = findSpeechBounds(
      take(1600, [
        { from: 0, to: 1600, amp: dbfs(-60), kind: 'noise' },
        { from: 400, to: 700, amp: dbfs(-8) },
        { from: 700, to: 900, amp: dbfs(-38), kind: 'noise' },
      ]),
      SR,
    )!;
    expect(Math.abs(toMs(b.end) - 1150)).toBeLessThanOrEqual(10);
  });

  it('ignores a click in the last 150 ms (the stop tap) and in the first 50 ms', () => {
    const b = findSpeechBounds(
      take(2000, [
        { from: 10, to: 30, amp: dbfs(-3) },
        { from: 500, to: 800, amp: dbfs(-10) },
        { from: 1900, to: 1920, amp: dbfs(-3) },
      ]),
      SR,
    )!;
    expect(Math.abs(toMs(b.start) - 380)).toBeLessThanOrEqual(10);
    expect(Math.abs(toMs(b.end) - 1050)).toBeLessThanOrEqual(10);
  });

  it('returns null when nothing is above the threshold', () => {
    expect(findSpeechBounds(new Float32Array(n(1000)), SR)).toBeNull();
    expect(findSpeechBounds(take(1000, [{ from: 0, to: 1000, amp: dbfs(-50), kind: 'noise' }]), SR)).toBeNull();
    expect(findSpeechBounds(new Float32Array(n(100)), SR)).toBeNull();
  });

  it('clamps to the take when the speech touches its start or end', () => {
    const atStart = findSpeechBounds(take(1500, [{ from: 0, to: 400, amp: dbfs(-10) }]), SR)!;
    expect(atStart.start).toBe(0);
    const len = n(1500);
    const atEnd = findSpeechBounds(take(1500, [{ from: 1100, to: 1500, amp: dbfs(-10) }]), SR)!;
    expect(atEnd.end).toBe(len);
  });
});
