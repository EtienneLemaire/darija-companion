/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { decodeWav } from '../../src/domain/audio/wav';

/** Real voices (tests/fixtures/voices) for the unit and e2e tests. No model here: Playwright loads this. */
export const readBuffer = (path: string) => {
  const b = readFileSync(path);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};

export const readWav = (path: string) => decodeWav(readBuffer(path)).samples;

/** « seven » by speaker b with 150 ms of another word in it: « presque », one wrong sound. */
export function oneWrongSound() {
  const samples = readWav('tests/fixtures/voices/seven-b.wav').slice();
  const other = readWav('tests/fixtures/voices/open-b.wav');
  const length = 2400;
  const at = Math.round(samples.length * 0.35);
  const from = Math.round(other.length * 0.2);
  samples.set(other.subarray(from, from + length), at);
  return { samples, wrongMs: ((at + length / 2) / 16000) * 1000 };
}
