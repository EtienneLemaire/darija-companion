import modelUrl from '../assets/voice/voice.onnx?url';
import { toVoiceprint, type Voiceprint } from '../domain/audio/analysis/voice';

/**
 * The bundled speech model (PRONUNCIATION_PLAN.md §12): the first layers of OpenAI's Whisper tiny
 * encoder (MIT), rebuilt by `scripts/voice-model/`. Mono 16 kHz in, one vector per 20 ms
 * out. It turns sound into features, it does not transcribe. Runs on the device, in the analysis
 * worker; loaded the first time the game needs it.
 */

/** Silence added on both sides so the model sees the edges of the word, then dropped again. */
const PAD_SAMPLES = 3200;
const PAD_FRAMES = PAD_SAMPLES / 320;

export type Embed = (samples: Float32Array) => Promise<Voiceprint>;

/** Session from the model's bytes. Tests also give the runtime's, which a browser fetches itself. */
export async function createEmbed(model: Uint8Array, wasmBinary?: ArrayBuffer): Promise<Embed> {
  const ort = await import('onnxruntime-web/wasm');
  // Several threads need cross-origin isolation, which neither the APK nor the web app has.
  ort.env.wasm.numThreads = 1;
  if (wasmBinary) ort.env.wasm.wasmBinary = wasmBinary;
  const session = await ort.InferenceSession.create(model);
  return async (samples) => {
    const wave = new Float32Array(samples.length + 2 * PAD_SAMPLES);
    wave.set(samples, PAD_SAMPLES);
    const { feat } = await session.run({ wave: new ort.Tensor('float32', wave, [1, wave.length]) });
    const [, frames, dim] = feat.dims;
    const raw = (feat.data as Float32Array).subarray(PAD_FRAMES * dim, (frames - PAD_FRAMES) * dim);
    return toVoiceprint(raw, dim);
  };
}

let loading: Promise<Embed> | null = null;

async function load(): Promise<Embed> {
  const res = await fetch(modelUrl);
  if (!res.ok) throw new Error(`Modèle vocal introuvable (${res.status})`);
  return createEmbed(new Uint8Array(await res.arrayBuffer()));
}

/** One model per worker. A failed load is forgotten, so the next call tries again. */
export function voiceModel(): Promise<Embed> {
  loading ??= load().catch((e: unknown) => {
    loading = null;
    throw e;
  });
  return loading;
}
