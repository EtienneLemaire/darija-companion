import { findSpeechBounds } from '../domain/audio/bounds';
import { finalise, peaks, toMono } from '../domain/audio/process';
import { muxWebmOpus, type OpusFrame } from '../domain/audio/webm';
import type { AudioInput } from '../domain/types';
import type { Recording } from './recorder';

/**
 * Decode → trim → normalise → re-encode (AUDIO_PLAN.md §4.1). Lazily imported by the recording
 * field. Opus 24 kbps through WebCodecs, muxed to WebM; without `AudioEncoder` the original take is
 * kept with its trim offsets (§4.4).
 */

const RATE = 48000;
const BITRATE = 24000;
const OPUS_MIME = 'audio/webm;codecs=opus';
const WAVE_BARS = 64;

export interface ProcessedTake {
  /** What gets saved with the item. */
  clip: AudioInput;
  bytes: number;
  /** Waveform of the whole take, values in [0, 1]. */
  wave: number[];
  /** Kept part of the take, as fractions of its length. */
  kept: [number, number];
}

export type ProcessResult = { ok: true; take: ProcessedTake } | { ok: false; reason: 'silent' };

/** Decode to mono at `rate` (decodeAudioData resamples to the context's rate). */
async function decode(data: ArrayBuffer, rate = RATE): Promise<Float32Array> {
  const Ctx =
    window.OfflineAudioContext ??
    (window as unknown as { webkitOfflineAudioContext?: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  const ctx = new Ctx(1, 1, rate);
  // decodeAudioData detaches its input: give it a copy.
  const buffer = await ctx.decodeAudioData(data.slice(0));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i));
  return toMono(channels);
}

const ANALYSIS_RATE = 16000;

/** 48 kHz → 16 kHz: 7-tap low-pass, keep every third sample. */
function decimateBy3(x: Float32Array): Float32Array {
  const taps = [0.03, 0.12, 0.2, 0.3, 0.2, 0.12, 0.03];
  const out = new Float32Array(Math.floor(x.length / 3));
  for (let o = 0; o < out.length; o++) {
    let s = 0;
    for (let k = 0; k < taps.length; k++) s += taps[k] * (x[o * 3 + k - 3] ?? 0);
    out[o] = s;
  }
  return out;
}

/**
 * A clip or a take as mono 16 kHz samples for the pronunciation analysis (PRONUNCIATION_PLAN.md
 * §4.1). Fallback clips play their kept part only, so the trim offsets are honoured here too.
 */
export async function decodeForAnalysis(clip: {
  data: ArrayBuffer;
  trimStartMs?: number;
  trimEndMs?: number;
}): Promise<Float32Array> {
  let samples: Float32Array;
  try {
    samples = await decode(clip.data, ANALYSIS_RATE);
  } catch {
    // Some WebViews refuse a 16 kHz context: decode at 48 kHz and downsample (§11).
    samples = decimateBy3(await decode(clip.data, RATE));
  }
  if (clip.trimStartMs === undefined) return samples;
  const at = (ms: number) => Math.max(0, Math.min(samples.length, Math.round((ms / 1000) * ANALYSIS_RATE)));
  return samples.slice(at(clip.trimStartMs), clip.trimEndMs !== undefined ? at(clip.trimEndMs) : samples.length);
}

async function canEncode(): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  try {
    const { supported } = await AudioEncoder.isConfigSupported({
      codec: 'opus',
      sampleRate: RATE,
      numberOfChannels: 1,
      bitrate: BITRATE,
    });
    return !!supported;
  } catch {
    return false;
  }
}

async function encodeOpusWebm(samples: Float32Array<ArrayBuffer>): Promise<ArrayBuffer> {
  const frames: OpusFrame[] = [];
  let description: Uint8Array | undefined;
  let failure: unknown;
  const encoder = new AudioEncoder({
    output: (chunk, meta) => {
      const data = new Uint8Array(chunk.byteLength);
      chunk.copyTo(data);
      frames.push({ timestampUs: chunk.timestamp, data });
      const desc = meta?.decoderConfig?.description;
      if (desc && !description)
        description = (
          ArrayBuffer.isView(desc)
            ? new Uint8Array(desc.buffer, desc.byteOffset, desc.byteLength)
            : new Uint8Array(desc)
        ).slice();
    },
    error: (e) => {
      failure = e;
    },
  });
  encoder.configure({ codec: 'opus', sampleRate: RATE, numberOfChannels: 1, bitrate: BITRATE });
  encoder.encode(
    new AudioData({
      format: 'f32-planar',
      sampleRate: RATE,
      numberOfFrames: samples.length,
      numberOfChannels: 1,
      timestamp: 0,
      data: samples,
    }),
  );
  await encoder.flush();
  encoder.close();
  if (failure) throw failure;
  if (!frames.length) throw new Error('Encodage vide');
  const bytes = muxWebmOpus({
    frames,
    sampleRate: RATE,
    channels: 1,
    durationMs: (samples.length / RATE) * 1000,
    opusHead: description,
  });
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export async function processRecording(rec: Recording): Promise<ProcessResult> {
  let samples: Float32Array;
  try {
    samples = await decode(rec.data);
  } catch {
    // Can't decode here: keep the take as recorded (still playable by the WebView).
    return {
      ok: true,
      take: {
        clip: { data: rec.data, mime: rec.mime, durationMs: Math.max(1, rec.durationMs) },
        bytes: rec.data.byteLength,
        wave: [],
        kept: [0, 1],
      },
    };
  }
  const bounds = findSpeechBounds(samples, RATE);
  if (!bounds) return { ok: false, reason: 'silent' };
  const wave = peaks(samples, WAVE_BARS);
  const kept: [number, number] = [bounds.start / samples.length, bounds.end / samples.length];
  const ms = (n: number) => Math.round((n / RATE) * 1000);
  const durationMs = Math.max(1, ms(bounds.end - bounds.start));

  if (await canEncode()) {
    try {
      const data = await encodeOpusWebm(finalise(samples, bounds, RATE));
      return { ok: true, take: { clip: { data, mime: OPUS_MIME, durationMs }, bytes: data.byteLength, wave, kept } };
    } catch {
      /* fall through to the fallback */
    }
  }
  // Fallback: original take + trim offsets; the player plays only the kept part.
  return {
    ok: true,
    take: {
      clip: {
        data: rec.data,
        mime: rec.mime,
        durationMs,
        trimStartMs: ms(bounds.start),
        trimEndMs: Math.max(1, ms(bounds.end)),
      },
      bytes: rec.data.byteLength,
      wave,
      kept,
    },
  };
}
