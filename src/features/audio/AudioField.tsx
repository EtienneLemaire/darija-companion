import { useCallback, useEffect, useRef, useState } from 'react';
import { createAutoStop, type AutoStop } from '../../domain/audio/autostop';
import type { AudioInput, ItemType } from '../../domain/types';
import { createRecorder, isRecordingSupported, RecorderError, type Recorder } from '../../platform/recorder';
import { AudioRecorderField, useToast, type RecorderViewState } from '../../ui';
import { useClipPlayback } from './useClipPlayback';

/** A take ready to be saved with the item, plus what the field shows about it. */
export interface AudioTake extends AudioInput {
  bytes: number;
  wave?: number[];
  kept?: [number, number];
}

export const DENIED_MESSAGE =
  'Micro refusé. Autorise-le dans Paramètres › Applications › Darija Companion › Autorisations.';
const SILENT_MESSAGE = 'Aucun son détecté, réessaie plus près du micro.';

/** 15 s for words and verbs, 30 s for sentences (AUDIO_PLAN.md §3.1). */
const maxMsFor = (type: ItemType) => (type === 'sentence' ? 30_000 : 15_000);

type Phase =
  | { kind: 'idle' }
  | { kind: 'recording'; startedAt: number; elapsedMs: number; level: number }
  | { kind: 'processing' };

/**
 * Pronunciation recording in the item forms. Controlled: `value` is the take (or the saved clip)
 * shown, `onChange` gets a new take, or null when deleted. Nothing is written to the database
 * here: the form saves the take with the item.
 */
export function AudioField({
  value,
  onChange,
  itemType,
}: {
  value: AudioTake | null;
  onChange: (take: AudioTake | null) => void;
  itemType: ItemType;
}) {
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const [error, setError] = useState<string>();
  const recorder = useRef<Recorder | null>(null);
  const autoStop = useRef<AutoStop | null>(null);
  const stopping = useRef(false);
  const { playing, play, toggle, stop: stopPlayback } = useClipPlayback(value);
  const pendingAutoPlay = useRef(false);
  const maxMs = maxMsFor(itemType);

  const stop = useCallback(async () => {
    const rec = recorder.current;
    if (!rec || stopping.current) return;
    stopping.current = true;
    setPhase({ kind: 'processing' });
    try {
      const recording = await rec.stop();
      const { processRecording } = await import('../../platform/audioCodec');
      const result = await processRecording(recording);
      if (!result.ok) {
        setError(SILENT_MESSAGE);
      } else {
        const { clip, bytes, wave, kept } = result.take;
        pendingAutoPlay.current = true;
        onChange({ ...clip, bytes, wave, kept });
      }
    } catch (e) {
      setError(e instanceof Error ? `Enregistrement impossible : ${e.message}` : 'Enregistrement impossible');
    } finally {
      recorder.current = null;
      stopping.current = false;
      setPhase({ kind: 'idle' });
    }
  }, [onChange]);

  const stopRef = useRef(stop);
  stopRef.current = stop;

  const record = async () => {
    setError(undefined);
    stopPlayback();
    const rec = createRecorder();
    recorder.current = rec;
    autoStop.current = createAutoStop();
    try {
      const openedAt = performance.now();
      await rec.start({
        onLevel: (rms) => {
          const t = performance.now() - openedAt;
          if (autoStop.current?.push(rms, t)) void stopRef.current();
          // Speech sits around −30…−10 dBFS: map −60…0 dB onto the bar.
          const level = Math.min(1, Math.max(0, (20 * Math.log10(rms + 1e-9) + 60) / 60));
          setPhase((p) => (p.kind === 'recording' ? { ...p, level } : p));
        },
      });
      setPhase({ kind: 'recording', startedAt: performance.now(), elapsedMs: 0, level: 0 });
    } catch (e) {
      recorder.current = null;
      const message =
        e instanceof RecorderError && e.kind === 'denied'
          ? DENIED_MESSAGE
          : e instanceof Error
            ? e.message
            : 'Micro indisponible.';
      setError(message);
      if (e instanceof RecorderError && e.kind === 'denied') toast(DENIED_MESSAGE);
    }
  };

  // Timer and length cap.
  const startedAt = phase.kind === 'recording' ? phase.startedAt : null;
  useEffect(() => {
    if (startedAt === null) return;
    const id = window.setInterval(() => {
      const elapsedMs = Math.min(performance.now() - startedAt, maxMs);
      setPhase((p) => (p.kind === 'recording' ? { ...p, elapsedMs } : p));
      if (elapsedMs >= maxMs) void stopRef.current();
    }, 100);
    return () => window.clearInterval(id);
  }, [startedAt, maxMs]);

  // A fresh take plays once by itself.
  useEffect(() => {
    if (value && pendingAutoPlay.current) {
      pendingAutoPlay.current = false;
      void play();
    }
  }, [value, play]);

  // Leaving the form discards a take in progress and frees the mic.
  useEffect(() => () => recorder.current?.cancel(), []);

  const state: RecorderViewState =
    phase.kind === 'recording'
      ? { kind: 'recording', elapsedMs: phase.elapsedMs, maxMs, level: phase.level }
      : phase.kind === 'processing'
        ? { kind: 'processing' }
        : value
          ? {
              kind: 'take',
              durationMs: value.durationMs,
              bytes: value.bytes,
              wave: value.wave,
              kept: value.kept,
              playing,
            }
          : { kind: 'empty' };

  return (
    <AudioRecorderField
      state={state}
      error={error}
      unsupported={!isRecordingSupported()}
      onRecord={() => void record()}
      onStop={() => void stop()}
      onPlay={toggle}
      onRedo={() => void record()}
      onDelete={() => {
        stopPlayback();
        setError(undefined);
        onChange(null);
      }}
    />
  );
}
