/**
 * Native speakers saying words of the Moroccan set, for the words the learner has no recording of
 * (rules: darija-pedagogy skill, "Pronunciation and audio"). From Lingua Libre (Wikimedia Commons),
 * CC BY-SA 4.0 or CC0, each one listened to and kept by hand, then trimmed, levelled and encoded by
 * the app's own `processRecording`. Keyed by `starterDupKey` without its type. Lazily imported: its
 * own chunk. Speakers are credited on the fiche and in Réglages › À propos.
 */
import { base64ToBytes } from '../../domain/base64';
import voices from './voices.json';
import { starterDupKey } from './key';

interface VoiceRow {
  by: string;
  license: string;
  /** The original file's page. */
  source: string;
  durationMs: number;
  /** WebM / Opus, base64. */
  data: string;
}

const ROWS = voices as Record<string, VoiceRow>;

export type StarterVoice = Omit<VoiceRow, 'data'> & { data: ArrayBuffer; mime: string };

const rowOf = (darijaLatin: string): VoiceRow | undefined => {
  const key = starterDupKey('word', darijaLatin).slice('word:'.length);
  return Object.hasOwn(ROWS, key) ? ROWS[key] : undefined;
};

/** Who says this word, or undefined. */
export const voiceBy = (darijaLatin: string): string | undefined => rowOf(darijaLatin)?.by;

export function voiceOf(darijaLatin: string): StarterVoice | undefined {
  const row = rowOf(darijaLatin);
  return row && { ...row, data: base64ToBytes(row.data), mime: 'audio/webm;codecs=opus' };
}
