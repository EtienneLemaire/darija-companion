/**
 * Auto-stop while recording (AUDIO_PLAN.md §3.1): stop after ~1.5 s of silence that *follows*
 * speech, never before any speech. Fed with the live RMS level of the mic.
 */
export interface AutoStop {
  /** Returns true when the recording should stop. */
  push(rms: number, tMs: number): boolean;
  readonly heardSpeech: boolean;
}

export function createAutoStop(silenceMs = 1500): AutoStop {
  let floor = Infinity; // dBFS, slowly rising minimum
  let heard = false;
  let quietSince: number | null = null;
  return {
    get heardSpeech() {
      return heard;
    },
    push(rms, tMs) {
      const db = 20 * Math.log10(rms + 1e-9);
      floor = Math.min(db, floor + 0.05); // drifts up slowly if the room gets louder
      const speech = db > -50 && db > floor + 15;
      if (speech) {
        heard = true;
        quietSince = null;
        return false;
      }
      if (!heard) return false;
      if (db < floor + 8) {
        quietSince ??= tMs;
        return tMs - quietSince >= silenceMs;
      }
      quietSince = null; // between silence and speech: still talking softly
      return false;
    },
  };
}
