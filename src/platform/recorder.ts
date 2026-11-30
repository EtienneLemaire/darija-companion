/**
 * Microphone recording (AUDIO_PLAN.md §2.3). The only place that touches
 * `navigator.mediaDevices` / `MediaRecorder`. In the Capacitor WebView the mic request becomes
 * the Android runtime permission prompt (RECORD_AUDIO in the manifest).
 */

export interface Recording {
  data: ArrayBuffer;
  mime: string;
  durationMs: number;
}

export type RecorderErrorKind = 'denied' | 'unavailable';

export class RecorderError extends Error {
  constructor(
    readonly kind: RecorderErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'RecorderError';
  }
}

export type MicProcessing = 'default' | 'raw';

export interface Recorder {
  /**
   * Session mode (PRONUNCIATION_PLAN.md §5): open the mic once for many takes. While open,
   * `start()` reuses the stream and `stop()` / `cancel()` don't release it; `close()` does.
   */
  open(opts?: { processing?: MicProcessing }): Promise<void>;
  close(): void;
  /** Resolves once the mic is open. Rejects with RecorderError('denied' | 'unavailable'). */
  start(opts?: { onLevel?: (rms: number) => void }): Promise<void>;
  stop(): Promise<Recording>;
  cancel(): void;
}

const PREFERRED_MIME = 'audio/webm;codecs=opus';

/** Dev-only scripted fake for e2e (§7): `window.__darijaFakeRecorder = { takes: [base64 WAV…] }`. */
interface FakeScript {
  takes: string[];
}

function fakeScript(): FakeScript | undefined {
  if (!import.meta.env.DEV || typeof window === 'undefined') return undefined;
  return (window as unknown as { __darijaFakeRecorder?: FakeScript }).__darijaFakeRecorder;
}

export function isRecordingSupported(): boolean {
  if (fakeScript()) return true;
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined'
  );
}

async function openStream(processing: MicProcessing): Promise<MediaStream> {
  if (!isRecordingSupported())
    throw new RecorderError('unavailable', 'Enregistrement non disponible sur cet appareil.');
  // 'raw': no auto gain and no noise suppression, which flatten the dips between syllables.
  const raw = processing === 'raw';
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { channelCount: 1, echoCancellation: false, noiseSuppression: !raw, autoGainControl: !raw },
    });
  } catch (e) {
    const name = e instanceof DOMException ? e.name : '';
    if (name === 'NotAllowedError' || name === 'SecurityError') throw new RecorderError('denied', 'Micro refusé.');
    throw new RecorderError('unavailable', 'Micro indisponible.');
  }
}

export function createRecorder(): Recorder {
  const fake = fakeScript();
  if (fake) return createFakeRecorder(fake);

  let stream: MediaStream | null = null;
  /** Session stream (open / close): kept across takes. */
  let session: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let ctx: AudioContext | null = null;
  let raf = 0;
  /** Bumped by open() and close(): an open() that resolves after a close() drops its stream. */
  let openings = 0;

  const stopTracks = (s: MediaStream | null) => s?.getTracks().forEach((t) => t.stop());

  const release = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    // Stop the tracks, otherwise Android keeps showing the mic-in-use indicator (not in session mode).
    if (stream !== session) stopTracks(stream);
    stream = null;
    void ctx?.close().catch(() => undefined);
    ctx = null;
  };

  return {
    async open(opts = {}) {
      if (session) return;
      const generation = ++openings;
      const opened = await openStream(opts.processing ?? 'default');
      // close() was called while the permission prompt was up (the learner left): don't keep the mic.
      if (generation !== openings) {
        stopTracks(opened);
        return;
      }
      session = opened;
    },

    close() {
      openings++;
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      recorder = null;
      chunks = [];
      release();
      stopTracks(session);
      session = null;
    },

    async start(opts = {}) {
      stream = session ?? (await openStream('default'));
      const mimeType = MediaRecorder.isTypeSupported(PREFERRED_MIME) ? PREFERRED_MIME : undefined;
      chunks = [];
      recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 });
      recorder.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      recorder.start();
      startedAt = performance.now();

      if (opts.onLevel) {
        try {
          ctx = new AudioContext();
          const source = ctx.createMediaStreamSource(stream);
          const analyser = ctx.createAnalyser();
          analyser.fftSize = 1024;
          source.connect(analyser);
          const buf = new Float32Array(analyser.fftSize);
          const onLevel = opts.onLevel;
          const tick = () => {
            analyser.getFloatTimeDomainData(buf);
            let sum = 0;
            for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
            onLevel(Math.sqrt(sum / buf.length));
            raf = requestAnimationFrame(tick);
          };
          raf = requestAnimationFrame(tick);
        } catch {
          /* no level meter: recording still works */
        }
      }
    },

    stop() {
      return new Promise<Recording>((resolve, reject) => {
        const r = recorder;
        if (!r || r.state === 'inactive') {
          release();
          reject(new RecorderError('unavailable', 'Aucun enregistrement en cours.'));
          return;
        }
        r.onstop = () => {
          const durationMs = Math.round(performance.now() - startedAt);
          const mime = r.mimeType || chunks[0]?.type || 'audio/webm';
          release();
          recorder = null;
          void new Blob(chunks, { type: mime })
            .arrayBuffer()
            .then((data) => resolve({ data, mime, durationMs }), reject);
        };
        r.stop();
      });
    },

    cancel() {
      if (recorder && recorder.state !== 'inactive') {
        recorder.onstop = null;
        recorder.stop();
      }
      recorder = null;
      chunks = [];
      release();
    },
  };
}

/** Each `stop()` returns the next scripted WAV (the last one repeats). Never in a production build. */
function createFakeRecorder(script: FakeScript): Recorder {
  let n = 0;
  let recording = false;
  let startedAt = 0;
  return {
    async open() {},
    close() {
      recording = false;
    },
    async start() {
      recording = true;
      startedAt = performance.now();
    },
    async stop() {
      if (!recording) throw new RecorderError('unavailable', 'Aucun enregistrement en cours.');
      recording = false;
      const b64 = script.takes[Math.min(n++, script.takes.length - 1)] ?? '';
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { data: bytes.buffer, mime: 'audio/wav', durationMs: Math.round(performance.now() - startedAt) };
    },
    cancel() {
      recording = false;
    },
  };
}
