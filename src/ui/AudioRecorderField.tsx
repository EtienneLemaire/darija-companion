import { formatBytes, formatDuration } from '../domain/audio/format';
import { AudioButton } from './Cards';
import { Icon } from './Icon';
import { Button } from './Button';
import s from './AudioRecorderField.module.css';
import { cx } from './cx';

export type RecorderViewState =
  | { kind: 'empty' }
  | { kind: 'recording'; elapsedMs: number; maxMs: number; /** 0..1 */ level: number }
  | { kind: 'processing' }
  | {
      kind: 'take';
      durationMs: number;
      bytes?: number;
      /** Waveform of the whole take (fresh take only). */
      wave?: number[];
      /** Kept part, as fractions of the take. */
      kept?: [number, number];
      playing: boolean;
    };

/**
 * The pronunciation field of the item forms (AUDIO_PLAN.md §3.1): record → stop → listen to the
 * take, redo or delete it. Presentational: the recorder and the player are driven by the caller.
 */
export function AudioRecorderField({
  state,
  error,
  unsupported,
  onRecord,
  onStop,
  onPlay,
  onRedo,
  onDelete,
}: {
  state: RecorderViewState;
  error?: string;
  /** No microphone API here (e.g. plain http on the LAN). */
  unsupported?: boolean;
  onRecord: () => void;
  onStop: () => void;
  onPlay: () => void;
  onRedo: () => void;
  onDelete: () => void;
}) {
  return (
    <div className={s.field} role="group" aria-label="Prononciation">
      <span className={s.label}>Prononciation</span>
      {state.kind === 'empty' && (
        <>
          <Button variant="secondary" onClick={onRecord} disabled={unsupported}>
            <Icon name="mic" size={18} />
            Enregistrer la prononciation
          </Button>
          <span className={s.hint}>
            {unsupported
              ? 'Micro indisponible ici (il faut l’application ou une adresse localhost).'
              : 'Idéalement, fais-la enregistrer par ton prof ou un natif.'}
          </span>
        </>
      )}

      {state.kind === 'recording' && (
        <div className={s.recording}>
          <button type="button" className={s.stop} onClick={onStop} aria-label="Arrêter l'enregistrement">
            <Icon name="stop" size={26} strokeWidth={0} fill="currentColor" />
          </button>
          <div className={s.recMain}>
            <div className={s.recTop}>
              <span className={s.recDot} aria-hidden="true" />
              <span role="timer" aria-live="off">
                {formatDuration(state.elapsedMs)}
              </span>
              <span className={s.recMax}>/ {Math.round(state.maxMs / 1000)} s</span>
            </div>
            <div className={s.meter} aria-hidden="true">
              <div className={s.meterFill} style={{ width: `${Math.round(state.level * 100)}%` }} />
            </div>
            <span className={s.hint}>S’arrête tout seul après un silence.</span>
          </div>
        </div>
      )}

      {state.kind === 'processing' && (
        <div className={s.processing} role="status">
          <span className={s.spinner} aria-hidden="true" />
          Préparation…
        </div>
      )}

      {state.kind === 'take' && (
        <div className={s.take}>
          {state.wave && state.wave.length > 0 && <Waveform wave={state.wave} kept={state.kept} />}
          <div className={s.takeRow}>
            <AudioButton playing={state.playing} onClick={onPlay} />
            <Button variant="ghost" size="sm" onClick={onRedo}>
              <Icon name="redo" size={16} />
              Refaire
            </Button>
            <Button variant="ghost" size="sm" onClick={onDelete}>
              <Icon name="trash" size={16} />
              Supprimer
            </Button>
          </div>
          <span className={s.meta}>
            {formatDuration(state.durationMs)}
            {state.bytes !== undefined && ` · ${formatBytes(state.bytes)}`}
          </span>
        </div>
      )}

      {error && (
        <span className={s.error} role="alert">
          {error}
        </span>
      )}
    </div>
  );
}

function Waveform({ wave, kept = [0, 1] }: { wave: number[]; kept?: [number, number] }) {
  const w = wave.length;
  return (
    <svg
      className={s.wave}
      viewBox={`0 0 ${w} 20`}
      preserveAspectRatio="none"
      role="img"
      aria-label="Forme d'onde : la partie gardée est en couleur"
    >
      {wave.map((v, i) => {
        const h = Math.max(1, v * 18);
        const x = (i + 0.5) / w;
        const inside = x >= kept[0] && x <= kept[1];
        return (
          <rect
            key={i}
            x={i + 0.15}
            y={10 - h / 2}
            width={0.7}
            height={h}
            className={cx(inside ? s.barKept : s.barCut)}
          />
        );
      })}
    </svg>
  );
}
