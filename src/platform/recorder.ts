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

export interface Recorder {
  /** Resolves once the mic is open. Rejects with RecorderError('denied' | 'unavailable'). */
  start(opts?: { onLevel?: (rms: number) => void }): Promise<void>;
  stop(): Promise<Recording>;
  cancel(): void;
}

const PREFERRED_MIME = 'audio/webm;codecs=opus';

export function isRecordingSupported(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder !== 'undefined'
  );
}

export function createRecorder(): Recorder {
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let chunks: Blob[] = [];
  let startedAt = 0;
  let ctx: AudioContext | null = null;
  let raf = 0;

  const release = () => {
    cancelAnimationFrame(raf);
    raf = 0;
    // Stop the tracks, otherwise Android keeps showing the mic-in-use indicator.
    stream?.getTracks().forEach((t) => t.stop());
    stream = null;
    void ctx?.close().catch(() => undefined);
    ctx = null;
  };

  return {
    async start(opts = {}) {
      if (!isRecordingSupported())
        throw new RecorderError('unavailable', 'Enregistrement non disponible sur cet appareil.');
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: { channelCount: 1, echoCancellation: false, noiseSuppression: true, autoGainControl: true },
        });
      } catch (e) {
        const name = e instanceof DOMException ? e.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError')
          throw new RecorderError('denied', 'Micro refusé.');
        throw new RecorderError('unavailable', 'Micro indisponible.');
      }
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
