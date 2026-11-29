/**
 * Minimal WebM (Matroska) writer for one mono Opus track (AUDIO_PLAN.md §4.4). Written by hand
 * rather than pulling a muxer library: a clip is a few seconds of audio built in memory, so it
 * only needs the header, the track description and SimpleBlocks. Pure: no Web APIs.
 */

export interface OpusFrame {
  /** Presentation time in microseconds (EncodedAudioChunk.timestamp). */
  timestampUs: number;
  data: Uint8Array;
}

export interface WebmOpusInput {
  frames: OpusFrame[];
  sampleRate: number;
  channels: number;
  /** Clip duration in ms (written in Info so the player knows it without scanning). */
  durationMs: number;
  /** OpusHead (decoderConfig.description). Built from `preSkip` when absent. */
  opusHead?: Uint8Array;
  preSkip?: number;
}

type Bytes = Uint8Array;

function concat(parts: Bytes[]): Bytes {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** EBML variable-length size, shortest form. */
function vint(n: number): Bytes {
  for (let len = 1; len <= 8; len++) {
    if (n < 2 ** (7 * len) - 1) {
      const out = new Uint8Array(len);
      let v = n;
      for (let i = len - 1; i >= 0; i--) {
        out[i] = v % 256;
        v = Math.floor(v / 256);
      }
      out[0] |= 1 << (8 - len);
      return out;
    }
  }
  throw new Error('EBML size too large');
}

function idBytes(id: number): Bytes {
  const out: number[] = [];
  let v = id;
  while (v > 0) {
    out.unshift(v & 0xff);
    v = Math.floor(v / 256);
  }
  return new Uint8Array(out);
}

const el = (id: number, body: Bytes): Bytes => concat([idBytes(id), vint(body.length), body]);

function uint(n: number): Bytes {
  const out: number[] = [];
  let v = n;
  do {
    out.unshift(v % 256);
    v = Math.floor(v / 256);
  } while (v > 0);
  return new Uint8Array(out);
}

function float64(n: number): Bytes {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setFloat64(0, n);
  return b;
}

const ascii = (s: string): Bytes => new Uint8Array([...s].map((c) => c.charCodeAt(0) & 0x7f));

/** OpusHead identification header (RFC 7845 §5.1), channel mapping family 0. */
export function opusHead(channels: number, sampleRate: number, preSkip: number): Bytes {
  const b = new Uint8Array(19);
  b.set(ascii('OpusHead'), 0);
  const v = new DataView(b.buffer);
  v.setUint8(8, 1);
  v.setUint8(9, channels);
  v.setUint16(10, preSkip, true);
  v.setUint32(12, sampleRate, true);
  v.setInt16(16, 0, true);
  v.setUint8(18, 0);
  return b;
}

/** Read the pre-skip back from an OpusHead (for CodecDelay). */
function preSkipOf(head: Bytes): number | undefined {
  if (head.length < 12 || String.fromCharCode(...head.subarray(0, 8)) !== 'OpusHead') return undefined;
  return new DataView(head.buffer, head.byteOffset, head.byteLength).getUint16(10, true);
}

const ID = {
  EBML: 0x1a45dfa3,
  EBMLVersion: 0x4286,
  EBMLReadVersion: 0x42f7,
  EBMLMaxIDLength: 0x42f2,
  EBMLMaxSizeLength: 0x42f3,
  DocType: 0x4282,
  DocTypeVersion: 0x4287,
  DocTypeReadVersion: 0x4285,
  Segment: 0x18538067,
  Info: 0x1549a966,
  TimecodeScale: 0x2ad7b1,
  Duration: 0x4489,
  MuxingApp: 0x4d80,
  WritingApp: 0x5741,
  Tracks: 0x1654ae6b,
  TrackEntry: 0xae,
  TrackNumber: 0xd7,
  TrackUID: 0x73c5,
  TrackType: 0x83,
  CodecID: 0x86,
  CodecPrivate: 0x63a2,
  CodecDelay: 0x56aa,
  SeekPreRoll: 0x56bb,
  Audio: 0xe1,
  SamplingFrequency: 0xb5,
  Channels: 0x9f,
  Cluster: 0x1f43b675,
  Timecode: 0xe7,
  SimpleBlock: 0xa3,
} as const;

/** New cluster at least every 5 s (block timecodes are int16 milliseconds relative to it). */
const CLUSTER_MS = 5000;

export function muxWebmOpus(input: WebmOpusInput): Uint8Array {
  const preSkip = input.preSkip ?? (input.opusHead && preSkipOf(input.opusHead)) ?? 312;
  const head = input.opusHead?.length ? input.opusHead : opusHead(input.channels, input.sampleRate, preSkip);

  const ebml = el(
    ID.EBML,
    concat([
      el(ID.EBMLVersion, uint(1)),
      el(ID.EBMLReadVersion, uint(1)),
      el(ID.EBMLMaxIDLength, uint(4)),
      el(ID.EBMLMaxSizeLength, uint(8)),
      el(ID.DocType, ascii('webm')),
      el(ID.DocTypeVersion, uint(4)),
      el(ID.DocTypeReadVersion, uint(2)),
    ]),
  );

  const info = el(
    ID.Info,
    concat([
      el(ID.TimecodeScale, uint(1_000_000)), // 1 ms
      el(ID.MuxingApp, ascii('darija-companion')),
      el(ID.WritingApp, ascii('darija-companion')),
      el(ID.Duration, float64(input.durationMs)),
    ]),
  );

  const tracks = el(
    ID.Tracks,
    el(
      ID.TrackEntry,
      concat([
        el(ID.TrackNumber, uint(1)),
        el(ID.TrackUID, uint(1)),
        el(ID.TrackType, uint(2)), // audio
        el(ID.CodecID, ascii('A_OPUS')),
        el(ID.CodecPrivate, head),
        el(ID.CodecDelay, uint(Math.round((preSkip / 48000) * 1e9))),
        el(ID.SeekPreRoll, uint(80_000_000)),
        el(
          ID.Audio,
          concat([el(ID.SamplingFrequency, float64(input.sampleRate)), el(ID.Channels, uint(input.channels))]),
        ),
      ]),
    ),
  );

  const clusters: Bytes[] = [];
  let blocks: Bytes[] = [];
  let clusterStart = 0;
  const flush = () => {
    if (blocks.length) clusters.push(el(ID.Cluster, concat([el(ID.Timecode, uint(clusterStart)), ...blocks])));
    blocks = [];
  };
  const t0 = input.frames[0]?.timestampUs ?? 0;
  for (const f of input.frames) {
    const ms = Math.max(0, Math.round((f.timestampUs - t0) / 1000));
    if (!blocks.length || ms - clusterStart >= CLUSTER_MS) {
      flush();
      clusterStart = ms;
    }
    const rel = ms - clusterStart;
    const header = new Uint8Array(4);
    header[0] = 0x81; // track 1
    new DataView(header.buffer).setInt16(1, rel);
    header[3] = 0x80; // keyframe
    blocks.push(el(ID.SimpleBlock, concat([header, f.data])));
  }
  flush();

  return concat([ebml, el(ID.Segment, concat([info, tracks, ...clusters]))]);
}
