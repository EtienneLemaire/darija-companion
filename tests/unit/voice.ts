/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { decodeWav } from '../../src/domain/audio/wav';
import { createEmbed } from '../../src/platform/voiceModel';

const read = (path: string) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

/** The model the app ships, run by the same WebAssembly runtime. */
export const loadVoiceModel = () =>
  createEmbed(
    new Uint8Array(read('src/assets/voice/voice.onnx')),
    read('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
  );

export const readWav = (path: string) => decodeWav(read(path)).samples;
