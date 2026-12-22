import { createEmbed } from '../../src/platform/voiceModel';
import { readBuffer } from './takes';

/** The model the app ships, run by the same WebAssembly runtime. */
export const loadVoiceModel = () =>
  createEmbed(
    new Uint8Array(readBuffer('src/assets/voice/voice.onnx')),
    readBuffer('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
  );
