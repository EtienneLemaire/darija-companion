import { describe, expect, it } from 'vitest';
import { finalise, MAX_GAIN, peaks, TARGET_PEAK } from '../../src/domain/audio/process';
import { createAutoStop } from '../../src/domain/audio/autostop';
import { muxWebmOpus } from '../../src/domain/audio/webm';
import { base64ToBytes, bytesToBase64 } from '../../src/domain/base64';
import { formatBytes, formatDuration } from '../../src/domain/audio/format';

const SR = 48000;
const tone = (amp: number, samples = SR / 2) =>
  Float32Array.from({ length: samples }, (_, i) => amp * Math.sin((2 * Math.PI * 440 * i) / SR));
const maxAbs = (a: Float32Array) => a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

describe('finalise', () => {
  it('normalises the peak to −1 dBFS', () => {
    const out = finalise(tone(0.25), { start: 0, end: SR / 2 }, SR);
    expect(maxAbs(out)).toBeCloseTo(TARGET_PEAK, 2);
  });

  it('never amplifies more than +20 dB', () => {
    const out = finalise(tone(0.001), { start: 0, end: SR / 2 }, SR);
    expect(maxAbs(out)).toBeCloseTo(0.001 * MAX_GAIN, 4);
  });

  it('slices to the bounds and fades in and out from 0', () => {
    const out = finalise(tone(0.5), { start: 1000, end: 11000 }, SR);
    expect(out.length).toBe(10000);
    expect(out[0]).toBe(0);
    expect(out[out.length - 1]).toBeCloseTo(0, 6);
    // Inside the 10 ms fade, the level grows.
    expect(Math.abs(out[479])).toBeLessThanOrEqual(TARGET_PEAK);
  });

  it('peaks() gives n bars in [0, 1]', () => {
    const p = peaks(tone(0.5), 32);
    expect(p).toHaveLength(32);
    expect(Math.max(...p)).toBeCloseTo(0.5, 1);
  });
});

describe('auto-stop', () => {
  it('never stops before any speech', () => {
    const a = createAutoStop();
    for (let t = 0; t < 5000; t += 20) expect(a.push(0.0005, t)).toBe(false);
  });

  it('stops after 1.5 s of silence that follows speech', () => {
    const a = createAutoStop();
    let t = 0;
    for (; t < 300; t += 20) a.push(0.0005, t);
    for (; t < 800; t += 20) expect(a.push(0.2, t)).toBe(false);
    expect(a.heardSpeech).toBe(true);
    const silenceStart = t;
    let stoppedAt = -1;
    for (; t < 4000; t += 20) {
      if (a.push(0.0005, t)) {
        stoppedAt = t;
        break;
      }
    }
    expect(stoppedAt - silenceStart).toBeGreaterThanOrEqual(1500);
    expect(stoppedAt - silenceStart).toBeLessThan(1600);
  });
});

/** Minimal EBML reader for the top-level elements. */
function readVint(b: Uint8Array, o: number, keepMarker: boolean): { value: number; len: number } {
  let len = 1;
  while (len <= 8 && !(b[o] & (0x80 >> (len - 1)))) len++;
  let value = keepMarker ? b[o] : b[o] & (0xff >> len);
  for (let i = 1; i < len; i++) value = value * 256 + b[o + i];
  return { value, len };
}

describe('WebM muxer', () => {
  it('writes an EBML header, then one Segment covering the rest of the file', () => {
    const frames = Array.from({ length: 300 }, (_, i) => ({
      timestampUs: i * 20_000,
      data: new Uint8Array(60).fill(i % 256),
    }));
    const out = muxWebmOpus({ frames, sampleRate: 48000, channels: 1, durationMs: 6000 });
    const ebmlId = readVint(out, 0, true);
    expect(ebmlId.value).toBe(0x1a45dfa3);
    const ebmlSize = readVint(out, ebmlId.len, false);
    const segAt = ebmlId.len + ebmlSize.len + ebmlSize.value;
    const segId = readVint(out, segAt, true);
    expect(segId.value).toBe(0x18538067);
    const segSize = readVint(out, segAt + segId.len, false);
    expect(segAt + segId.len + segSize.len + segSize.value).toBe(out.length);
    const text = String.fromCharCode(...out);
    expect(text).toContain('webm');
    expect(text).toContain('A_OPUS');
    expect(text).toContain('OpusHead');
    // 6 s of frames → 2 clusters (a new one every 5 s).
    expect(text.split('\x1f\x43\xb6\x75').length - 1).toBe(2);
    // ~60 bytes of payload per frame, small overhead.
    expect(out.length).toBeLessThan(300 * 60 * 1.15);
  });
});

describe('base64 and formats', () => {
  it('round-trips bytes', () => {
    const bytes = Uint8Array.from({ length: 70_000 }, (_, i) => (i * 7) % 256);
    expect(new Uint8Array(base64ToBytes(bytesToBase64(bytes)))).toEqual(bytes);
  });

  it('formats duration and size in French', () => {
    expect(formatDuration(1100)).toBe('1,1 s');
    expect(formatBytes(4100)).toBe('4 Ko');
    expect(formatBytes(3.2 * 1024 * 1024)).toBe('3,2 Mo');
  });
});
