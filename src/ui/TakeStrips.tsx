import s from './TakeStrips.module.css';
import { cx } from './cx';

/**
 * Listening strips (designed "Écoute et répète"): the teacher's clip and the learner's take on one
 * time axis, bursts of sound as bars. Positions are fractions (0–1) of the teacher's speech.
 * Presentational only.
 */

export type StripTone =
  /** Teacher sound (already heard, or all of it). */
  | 'teacher'
  /** Teacher sound still ahead of the playhead. */
  | 'teacherAhead'
  | 'learner'
  /** Learner sound while recording. */
  | 'learnerLive';

export interface StripBar {
  from: number;
  to: number;
  tone: StripTone;
}

const pct = (x: number) => `${Math.max(0, Math.min(1, x)) * 100}%`;

function Track({ bars, playhead }: { bars: StripBar[]; playhead?: number }) {
  return (
    <div className={s.track}>
      <span className={s.base} />
      {bars.map((b, i) => (
        <span
          key={i}
          className={cx(s.bar, s[b.tone])}
          style={{ left: pct(b.from), width: `max(6px, ${pct(b.to - b.from)})` }}
        />
      ))}
      {playhead !== undefined && <span className={s.playhead} style={{ left: pct(playhead) }} />}
    </div>
  );
}

export function TakeStrips({
  teacher,
  learner,
  playhead,
}: {
  teacher: StripBar[];
  /** null: the learner hasn't spoken yet (dashed placeholder). */
  learner: StripBar[] | null;
  playhead?: { row: 'teacher' | 'learner'; at: number };
}) {
  return (
    <section className={s.card} aria-label="Comparaison avec le prof">
      <div className={s.rows}>
        <div className={s.row}>
          <span className={s.who}>Prof</span>
          <Track bars={teacher} playhead={playhead?.row === 'teacher' ? playhead.at : undefined} />
        </div>
        <div className={s.row}>
          <span className={cx(s.who, learner && s.whoActive)}>Toi</span>
          {learner ? (
            <Track bars={learner} playhead={playhead?.row === 'learner' ? playhead.at : undefined} />
          ) : (
            <div className={s.placeholder}>à toi juste après</div>
          )}
        </div>
      </div>
      <div aria-hidden="true" className={s.positions}>
        <span>début</span>
        <span>milieu</span>
        <span>fin</span>
      </div>
    </section>
  );
}

export type AttemptDot = 'current' | 'empty' | 'used' | 'passed' | 'missed';

/** The 4 attempts of a round. */
export function AttemptDots({ dots, small }: { dots: AttemptDot[]; small?: boolean }) {
  return (
    <span className={cx(s.dots, small && s.dotsSmall)} aria-hidden="true">
      {dots.map((d, i) => (
        <span key={i} className={cx(s.dot, s[`dot_${d}`])} />
      ))}
    </span>
  );
}

/** One segment per item of the series. */
export function SeriesProgress({ total, done, label }: { total: number; done: number; label: string }) {
  return (
    <>
      <div
        className={s.series}
        style={{ gridTemplateColumns: `repeat(${Math.max(1, total)}, minmax(0, 1fr))` }}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        aria-label="Progression de la série"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={cx(s.segment, i < done ? s.segmentDone : i === done && s.segmentCurrent)}
          />
        ))}
      </div>
      <span className={s.seriesCount}>{label}</span>
    </>
  );
}
